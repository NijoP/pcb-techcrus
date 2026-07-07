# Light Dome — Rev-B Schematic Fix Work-Order

**Date:** 2026-07-01 · **Prereq:** driven by `00_ENGINEERING_VERDICT.md`. Apply all electrical changes as **one batched revision** (each adds a refdes/net → one re-annotate → netlist → PCB). Only silk/fiducials/DNP are parity-safe to defer.

**Live-schematic designator context (next free):** parts run `R1–R33`, `C1–C35`, `D1–D6`, `Q1–Q8`, `LDO1`, `U2–U12`, `CN1–CN8`, `SW1`, `USBC1`. Next free: **R34+, C36+, D7+, BT1, TP1+, H1**. All nets below use existing live net names (net-label style — a part joins a net purely by matching net name).

## APPLIED to the live schematic — 2026-07-01 (verified in netlist)

| Item | Status | What was done |
|---|---|---|
| **C1** ToF VSS | ✅ APPLIED | `U12.2` re-netted +3V3 → **GNDA** (wire `804ac39c…`). |
| **C2** battery terminals | ✅ APPLIED | Added **`BT1`→`BAT+`** and **`BT2`→`B-`** (reused the `5017` wire-terminal used for motors). *Footprint = high-current solder tab to be set at layout; BT1/BT2 currently placed in a spare column off the right frame edge — drag onto the sheet (cosmetic only, nets are correct).* |
| **M2** VSYS bulk | ✅ APPLIED | Added **`C36` 220 µF** (`CA45-B-6.3V-220UF-M` tantalum) on `VSYS`/`GND`. ⚠ *Placeholder: 6.3 V tantalum on a ~4.5 V rail is only 1.4× derated — **change to a polymer or ≥10 V part, or 2×100 µF MLCC**, and confirm polarity (pin1=+→VSYS) before fab.* |
| **M5** IMU RESV | ✅ APPLIED | `U8` pins 2/3/7/10/11 (RESV) grounded to **GNDA**. |
| **H1 + H2** power mgmt | ✅ **APPLIED (2026-07-02) via LTC2954-2** | Installed **U13 = LTC2954-2** (LCSC C580655) push-button controller per `07_PowerController_LTC2954_Design.md`: U13.EN→P_GATE (drives existing Q6 P-FET), PB←SW1, INT→PWR_INT (expander P1, R34↑+3V3), KILL←PWR_KILL (expander P0, R35↑+3V3), PDT=C38 (**1 µF ≈ 6.4 s** long-press — library lacked 0.33 µF 0603; change to 0.33 µF at BOM for a ~2 s hold), V+=BAT+ (C37 100 nF). **Deleted** the broken discrete latch/timer: Q7, Q8, C25, R20, R18, R24, R25, R22, R23, R19. Verified in netlist. Gives latching ON (no keep-alive race), MCU button-IRQ + commanded-off, and MCU-independent hardware long-press OFF (C-6). |
| **H3** header | ⏸ DEFERRED | 34-net castellation/header — add as a header symbol in the EasyEDA UI (large, layout-oriented). |
| M8 PWR_FLAG | ⏸ DEFERRED | EasyEDA DRC doesn't require it; only needed if migrating to KiCad ERC. |

**Remaining before PCB:** **H1 + H2 → now designed in [`07_PowerController_LTC2954_Design.md`](07_PowerController_LTC2954_Design.md)** (LTC2954-2 push-button controller replaces the discrete latch/timer + fixes button-sense; ready to apply). H3 (header), and decisions M1 (ToF part), M3 (back-charge), M4 (SW1 poles), M7 (protection FET). Details below.

---

---

## 🔴 C2 — Add the battery terminal (BLOCKING)

**Why:** `BAT+` and `B-` have no landing pad; the 1S cell cannot be attached, and `B-` must return through the protection FETs (not GND). **Decision needed: connector type** (recommended default in bold).

Add **`BT1`** — a 2-terminal battery interface:

| Pin | Net | Note |
|---|---|---|
| BT1.1 (+) | `BAT+` | cell positive |
| BT1.2 (−) | `B-` | **raw cell negative — NOT GND** (must pass through FS8205A protection) |

**Connector choice (pick one):**
- **① Solder-tab pads (recommended)** — two exposed high-current SMD pads, each ≥2.5–3 mm on **2 oz** copper, wide neck into the BAT+/B- pour, via-farm. Matches the C-2 "solder tab, not JST" decision, lightest for the sphere, rated ≫12 A. Symbol: a 2-pad "battery/solder-tab" or 2× 1-pin terminal (like the `5017` used for motors, but sized up). Silk `+ / −`, `1S LiPo 3.0–4.2 V`.
- ② XT30 (through-hole, keyed, 15 A / 30 A burst) — if a *detachable* pack is wanted; heavier.
- ✗ JST-PH 2.0 — **do not use** (~2–3 A, inadequate for the ~10–12 A peak).

**Also (optional, LOW):** add `TP_BAT` (BAT+) and `TP_Bneg` (B-) test pads for bring-up.

---

## 🟠 H1 — Restore the hardware-OFF long-press kill (constraint C-6)

**Why:** `OFF_TMR` = {Q8.gate, R20 100k→GND, C25 4.7µF→GND} has **no charge source** → Q8 never fires → no MCU-independent OFF.

**Decision needed: discrete timer vs power-controller IC.**

**Option A — discrete (matches `net_connection §5b`, minimal parts):** add
| Ref | Value | From | To | Purpose |
|---|---|---|---|---|
| R34 | 1 MΩ | `OFF_TMR` | `VSYS` | long-press charge source |
| D7 | small-signal (1N4148W / BAV70) | `OFF_TMR` (cathode) | `PWR_BTN_N` (anode) | gate the timer to button-held |
| R35 | 1 MΩ | `OFF_TMR` | `GND` | bleed / reset between presses |

Keep existing C25 (4.7 µF) + R20 (100 k) to GND. **Simulate the RC + Q8 Vgs(th) to set the ~3–5 s long-press threshold before fab** (the docs flag this topology as "finalise in simulation"). Verify Q8 stays OFF in steady state (divider R34/R20 must hold OFF_TMR well below Vgs(th)).

**Option B — recommended for production:** replace the Q8/OFF_TMR discrete network with a **dedicated push-button power-controller** (e.g. TPS3705 / MAX16150 class) — gives debounced on/off latch + guaranteed long-press auto-off + supervisor in one IC, removing the fragile discrete timer. Larger schematic change but far more robust.

---

## 🟠 H2 — Let the MCU sense the button (enables user power-OFF)

**Why:** `BTN_SENSE` = {R19 10k→BAT+, U7.5 (expander P1)} — never taps `PWR_BTN_N`, so firmware can't detect a press → cannot do graceful shutdown (release HOLD). With H1 dead too, the board can currently only be turned off by removing the battery.

Add a level-safe tap from the button node to the expander input (PCF8574 runs on +3V3; `PWR_BTN_N` idles at BAT+ ≈4.2 V > VDD → must be divided/clamped):

| Ref | Value | From | To | Purpose |
|---|---|---|---|---|
| R36 | 100 kΩ | `PWR_BTN_N` | `BTN_SENSE` | series/top of divider |
| R37 | 200 kΩ | `BTN_SENSE` | `GND` | bottom of divider → BTN_SENSE ≈ 0.67·BAT+ ≈ 2.8 V idle (valid logic-high, ≤VDD), 0 V pressed |

(Keep/replace the existing R19 pull-up accordingly; net: idle = high, press = low.) *Alternative:* a BAT-series resistor + Schottky clamp to +3V3. Confirm the PCF8574 VIH/VIL against the chosen divider.

> After H1+H2: press = MCU graceful shutdown → release HOLD → latch opens (normal OFF); long-press = Q8/controller hardware backstop (guaranteed OFF).

---

## 🟠 H3 — Capture the FR-17 break-out header / castellations

**Why:** no header exists; there is **no programming/EN/IO9 recovery access**, and `EXP_INT` / `WS_DOUT` dangle. On the 40×55 board use a **1.27 mm castellated edge strip** or a 1.0 mm SMT pad field.

Add **`H1`** (multi-pad), one pad per functional net (net-label only, no components):
`VBUS, VSYS, +3V3, +1V8, BAT+, B-, GND(×2), USB_DP, USB_DM, EN, IO9, I2C_SDA, I2C_SCL, SPI_SCLK, SPI_MOSI, SPI_MISO, IMU_CS, OF_CS, IMU_INT, WS_DIN, PWM1..4, M1..4, CHG_STAT, FG_ALRT, TOF_XSHUT, TOF_INT, OF_INT, EXP_INT`.
This simultaneously delivers H2's programming/recovery access and most of the §18 test points, and resolves the two dangling single-pin nets.

---

## 🟡 MEDIUM (resolve before fab where noted)

| ID | Fix | Detail |
|---|---|---|
| M1 | **ToF part decision** | Live = VL53L3CX (U12); docs spec VL53L4CD. Pin-compatible, different range/firmware. Get client + BOM sign-off; update docs/04 + build_sheet to match whichever is chosen; confirm firmware driver (L3CX ULD vs L4CD). |
| M2 | **220 µF VSYS reservoir** | Add `C36` = 220 µF / 6.3 V low-ESR polymer (or 2×100 µF MLCC), `VSYS`–`GND`, at the motor-FET / CN5–8 cluster, shortest loop. Prevents motor-di/dt brown-out of the 3V3 LDO. |
| M3 | **USB→batt back-charge** | P-FET (Q6) body diode conducts VSYS→BAT+ when USB present (VSYS≈4.5 V > BAT+). Mitigate: reverse-block FET / power-path load-switch on BAT+↔VSYS, or move the USB OR ahead of the latch, or accept + document (self-limits ~3.85 V; TP4056 dominates). If retained, upsize D5 (SS14, 1 A) to SS54-class. |
| M4 | **SW1 pole-pairing** | Verify the `TS-1187A` symbol maps pin A(1)/B(2) to **opposite** poles; if internally common, `PWR_BTN_N` is shorted to GND (permanent-on). Safe fix: also tie the second pole (C/D) — A+D→PWR_BTN_N, B+C→GND (per the real footprint). |
| M5 | **IMU RESV pins** | Tie `U8` pins 2,3,7,10,11 (RESV) to `GNDA` per ICM-42688-P datasheet best practice (currently floating; low functional risk, recommended). Leave pin 9 (INT2/FSYNC) NC. |
| M6 | **Test points** | If not folded into H3: add `TP` pads for GND×2, VSYS, +3V3, BAT+, EN, **IO9 (boot)**, USB_DP/DM. 1.0–1.5 mm circular SMT. |
| M7 | **Protection current** | Confirm ~10 A is transient vs continuous; if sustained, populate the parallel `FS8205A` (C-2 option) sharing Q7_ODG/Q7_OCG/B-/GND. |
| M8 | **PWR_FLAGs** | Add PWR_FLAG symbols on `VBUS, VSYS, BAT+, B-, GND` so a KiCad ERC (migration path) doesn't false-flag "input power net not driven." No electrical effect. |
| M9 | **EXP_INT** | Route PCF8574 /INT (`U7.13`) to a spare GPIO (needs pull-up) or mark NC — currently a dangling single-pin net (polled-only design). Resolves once H3 header exists. |

## 🔵 LOW / improvements (optional)

Status LEDs (0-GPIO-cost): **D_PWR** (+3V3→R→LED→GND, DNP jumper), **D_HB** (heartbeat via expander P7 — also proves I²C+firmware alive), **D_CHG** (VBUS→R→LED→TP4056 /STDBY, free open-drain). · SK6812 instead of WS2812B for low-batt color. · TP4056 NTC divider for charge-temp safety. · Keyed battery connector for reverse-polarity (covered by C2 option ②). · VSYS TVS (SMAJ5.0A). · **Parity-safe, do anytime:** fiducials ×3, polarity silk (LiPo/USB/LEDs/diodes), DNP marks.

---

## Suggested apply order (one revision)
1. C2 battery terminal · 2. H1 OFF timer (or controller IC) · 3. H2 button sense · 4. H3 header · 5. M2 bulk cap · 6. M5 IMU RESV · 7. M8 PWR_FLAGs · 8. M4/M1/M3/M7 decisions · 9. LEDs/TPs.
Then: **Design ▸ Annotate → Check Nets/DRC → re-extract & re-validate** (`verification/README.md` regen steps) → only then start PCB at 40×55 mm.
