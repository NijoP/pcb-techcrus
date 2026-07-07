# Power Management Redesign — LTC2954-2 Push-Button Controller (replaces H1 + H2)

**Date:** 2026-07-02 · **Purpose:** replace the broken discrete power-latch (dead Q8/OFF_TMR hardware-off + un-sensable button) with a single datasheet-proven controller that gives: latching push-button ON (no fragile keep-alive race), MCU button-event interrupt, MCU-commanded OFF, and a **hardware-guaranteed long-press force-OFF** independent of firmware (constraint **C-6**). Keeps the existing AO3401A P-FET as the ~10 A pass element.

## Part
**LTC2954ITS8-2** (Analog Devices) — TSOT-23-8, **LCSC C580655**, ~$1.85, ~6 µA off-drain. VIN 2.7–26.4 V (runs on BAT+). **The `-2` suffix is mandatory** — its low-true open-drain `EN̅` is designed to drive a P-FET gate; the `-1` has the wrong polarity, do not order it. Datasheet: https://www.analog.com/media/en/technical-documentation/data-sheets/2954fb.pdf

## Why it fits (vs the discrete attempt that failed)
The discrete §5b timer was non-functional (R20 100 k clamps OFF_TMR below Q8 threshold) and the button was un-sensable (R19 swamps any BTN_SENSE divider, over-voltaging the 3.3 V expander). The LTC2954-2 removes all of that: it **latches ON in hardware** (512 ms guaranteed-on window → MCU boots with no keep-alive obligation), and provides the interrupt / kill / hardware-off as dedicated, spec'd functions.

---

## Connection design (net-label style)

**New part `U13` = LTC2954-2**

| U13 pin | Net | Detail |
|---|---|---|
| V+ | `BAT+` | supply; decouple with C37 100 nF (+ share C11/C12 bulk on BAT+) |
| GND | `GND` | |
| PB | `PWR_BTN_N` | push-button, active-low to GND (internal 100 kΩ pull-up — no external pull-up) |
| EN̅ | `P_GATE` | **open-drain**, sinks the AO3401A (Q6) gate to GND = load-switch ON; gate pull-up to BAT+ holds OFF by default |
| INT | `PWR_INT` | **open-drain** button-event interrupt → IO-expander **U7.P1** (was `BTN_SENSE`); pull-up R34 100 kΩ → **+3V3** |
| KILL | `PWR_KILL` | MCU-commanded OFF ← IO-expander **U7.P0** (was `HOLD`); pull-up R35 100 kΩ → **+3V3** (default HIGH = stay ON) |
| PDT | `PDT_T` | timing cap C38 → GND sets the **hardware long-press hold** = 6.4 s/µF → **0.33 µF ≈ 2.1 s** (use 0.22 µF for ~1.4 s) |
| ONT | *(float)* | turn-on debounce = 32 ms default (no cap needed) |

**Keep (unchanged):** Q6 (AO3401A P-FET, S=BAT+, D=VSYS, G=P_GATE) — the pass element; its gate pull-up **R (100 kΩ) P_GATE→BAT+** (default OFF); soft-start **C6 (1 µF) P_GATE→BAT+**. SW1 (button) — one terminal to `PWR_BTN_N`, other to `GND`.

**Add:**
| Ref | Value | Net A | Net B |
|---|---|---|---|
| U13 | LTC2954-2 | — | — |
| C37 | 100 nF | `BAT+` (V+) | `GND` |
| C38 | 0.33 µF | `PDT_T` | `GND` |
| R34 | 100 kΩ | `PWR_INT` | `+3V3` |
| R35 | 100 kΩ | `PWR_KILL` | `+3V3` |

**Remove (now handled inside U13):**
- **Q7** (AO3400A latch N-FET) — EN̅ latch replaces it.
- **Q8** (AO3400A hardware-kill N-FET) — U13 does the hardware off.
- **C25 (4.7 µF), R20 (100 kΩ)** — the dead `OFF_TMR` network.
- **R8 (10 kΩ, PWR_BTN_N→P_GATE)** — button no longer drives the gate directly (EN̅ does).
- **R9 (100 kΩ, PWR_BTN_N→BAT+)** — PB has an internal pull-up; an external BAT+ pull-up would fight it.
- **R19 (10 kΩ, BTN_SENSE→BAT+)** — replaced by R34 pull-up to +3V3 on PWR_INT.
- The `Q6_G` latch-gate resistors + the `HOLD` series/pulldown resistors (whatever drove the old Q7 gate).

> **Net rename:** `HOLD` → `PWR_KILL` (expander P0, now an OUTPUT the MCU pulls low to power off); `BTN_SENSE` → `PWR_INT` (expander P1, now the button-press INPUT). No new MCU/expander pins are consumed — it reuses the exact two lines that were already there for power control. `OFF_TMR`, `Q6_G`, `LATCH_N` nets are deleted.

---

## Operating sequence

```
         BAT+ ──S  Q6 (AO3401A P-FET)  D── VSYS  (→ LDO, motors, LEDs)
                    G = P_GATE ──[R 100k]── BAT+   (default OFF)
                    P_GATE ──[C6 1µF]── BAT+       (soft-start)
                       ▲
                       │ EN̅ (open-drain, LOW = ON)
   SW1 ─PB─► ┌─────────┴──────────┐
   (to GND)  │      LTC2954-2      │  V+ = BAT+ , GND
             │  PB  EN̅  INT  KILL  │  PDT = C38 0.33µF→GND  (~2.1 s hold-off)
             └───────┬──────┬─────┘
              PWR_INT│      │PWR_KILL
              (R34↑3V3)     (R35↑3V3)
                 │            │
            U7.P1 (in)   U7.P0 (out)   ← PCF8574 I²C expander
```

1. **Turn ON:** press SW1 → after ~32 ms, EN̅ pulls `P_GATE` LOW → Q6 ON → VSYS up → 3V3 up → **MCU boots**. U13's internal 512 ms timer guarantees the rail stays up regardless of button/KILL → **no keep-alive race**. After 512 ms, KILL is high (R35 pull-up + expander P0 defaults weak-high) → **latched ON**.
2. **Button event:** any later press pulses `PWR_INT` (INT) LOW → the MCU (polling expander P1) sees it → runs a **graceful shutdown** (stop motors, save state).
3. **MCU-commanded OFF:** MCU drives expander **P0 (`PWR_KILL`) LOW** → EN̅ releases → gate pull-up turns Q6 OFF → whole board off (~6 µA).
4. **HARDWARE force-OFF (C-6, firmware-independent):** if firmware hangs, holding SW1 for **~2.1 s** (set by C38) → U13 releases EN̅ regardless of the MCU → guaranteed OFF. ✅

**Result:** true whole-board OFF (even with the battery connected, USB unplugged), a real user power-off, and an MCU-independent safety kill — all three previously-failing requirements, in one IC.

---

## Notes / gotchas (from the datasheet)
- **KILL and INT pull-ups go to +3V3, not BAT+** — the PCF8574 is a 3.3 V part; a BAT+ (4.2 V) pull-up would over-volt its pins. The 512 ms startup blank covers the brief window before +3V3 rises. (PCF8574 pins are open-drain/quasi-bidirectional → fine to drive KILL and read INT.)
- **Default = ON is the fail-safe direction** — nothing must be *held* by the MCU to stay powered; the MCU only ever *commands off*. Correct for a device that must not drop power mid-flight on a firmware glitch.
- **Button-INT latency:** since the expander is polled (its own /INT isn't wired to a GPIO — none free), poll expander P1 every ≤50–100 ms so button presses feel responsive. The hardware long-press is the backstop if the MCU is unresponsive.
- **USB-present note (unchanged):** D5 still ORs VBUS→VSYS, so the board still powers up on USB regardless of the latch (charge/programming). If "off while charging" is required, that's the separate M3 power-path item.
- Keep the AO3401A gate pull-up modest (100 kΩ) so EN̅ (open-drain) switches it cleanly; C6 soft-start unchanged.

## BOM delta
**+5** parts (U13, C37, C38, R34, R35) · **−~7** parts (Q7, Q8, C25, R20, R8, R9, R19 + old Q6_G/HOLD resistors) → **net roughly flat / slightly fewer parts**, and far more robust. TSOT-23-8 fits the 40×55 board near SW1/Q6.

## Firmware summary
- Poll expander **P1 (PWR_INT)**: falling edge = button pressed → begin graceful shutdown, then set expander **P0 (PWR_KILL) = 0** to power down.
- No keep-alive to service. Long-press is handled entirely in hardware.
