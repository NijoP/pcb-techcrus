# Schematic Review Guide — Techcrus "Light Dome" (Schematic13 / consolidated)

> A human reviewer's walkthrough of the whole design: **what each part is, why it was chosen, and why every resistor value is what it is** — even the small pads. Authoritative source = [`build_sheet.md`](build_sheet.md) + [`net_connection.md`](net_connection.md); this guide explains the *intent*. Verdict at the end.

---

## 0. What this board is, and the client requirements it serves
A compact **BB-8-style illuminated robotic sphere controller**. The client brief (per `docs/01`, `16`) drove every choice:

| Client requirement | How the schematic meets it |
|---|---|
| Wi-Fi/BLE brain, small | **ESP32-C3-MINI-1U-N4X** (U1) — integrated module, **external IPEX antenna** (no board RF to route) |
| Self-stabilising / navigating sphere | **IMU** (ICM-42688-P) + **optical-flow** (PMW3901, bottom-centre, looks down) + **ToF** (VL53L4CD, ranging) sensor fusion |
| Drive up to ~8 motors in 4 groups | **4 low-side N-FET channels** (AO3400A), each driving **≤2 motors**, ~4–5 A/channel |
| 1S LiPo, USB-C charge **and** program | USB-C (J1) → **TP4056** charger → **DW01A+FS8205A** protection; D±→ESP32 native USB (charge **and** flash on one port) |
| RGB "light dome" | **WS2812B** addressable LED chain on the dome (VSYS-powered for headroom) |
| Must turn fully OFF (no firmware dependence) | **Hardware master latch (Q5/Q6) + guaranteed long-press kill (Q8 + RC)** — off in µA even if firmware hangs |
| Battery %, low-batt alert | **MAX17048** fuel gauge (I²C) |
| ~10 A peak current path | Solder-tab battery, **parallel-FET option**, 2 oz copper / planes |
| Only 15 usable GPIO on the MCU | **PCF8574 I²C expander** (U9) offloads all *slow* signals; fast nets stay on the MCU |

**Power tree:** `VBUS`(USB 5 V) → TP4056 → `BAT+`(cell, protected) → master latch → `VSYS`(motors + LEDs + LDO) → ME6211 → `+3V3`(logic + sensors) → ME6211(U10) → `+1V8`(optical-flow core only).
**Signal spine:** ESP32 ↔ sensors over **SPI** (IMU + optical, fast) and **I²C** (ToF + fuel-gauge + expander, slow); 4× **PWM** to motors; 1-wire **WS_DIN** to the dome.

---

## 1–16. Block-by-block (function · key IC & why · passives)

**§1 USB-C input + ESD** — `J1` USB-C 16P (charge + USB2.0 data + CC). `D5` **USBLC6-2SC6** TVS array clamps D+/D−/VBUS ESD *before* the MCU (mandatory for a user-handled port).
**§2 Charger — `U4` TP4056** (SOP-8 linear 1S charger): simplest robust JLC-stocked 1S charger; CE tied to VBUS = enabled.
**§3 Protection — `U5` DW01A + `Q7` FS8205A** (dual N-FET): standard 1S over-charge/over-discharge/over-current cell protection in the cell-negative path. (Parallel a 2nd FS8205A for the 10 A peak — `C-2`.)
**§4/§5b Master latch — `Q5` AO3401A P-FET (load switch) + `Q6`/`Q8` AO3400A N-FETs + `SW1` button**: button turns the board ON, MCU `HOLD` holds it ON, **long-press RC→Q8 forces OFF in hardware** regardless of firmware.
**§5 3.3 V LDO — `U7` ME6211C33M5G-N** (SOT-23-5): low-dropout 3V3 for all logic/sensors; ≥600 mA footprint reserved for TX-burst droop.
**§6 Fuel gauge — `U6` MAX17048** (TDFN-8): I²C ModelGauge, senses the cell directly (no sense resistor) → true battery %.
**§7 I²C pull-ups + `U9` PCF8574** expander: the GPIO-extender that makes the 15-pin MCU fit; carries HOLD, button, charge-status, fuel-alert, ToF-enable/int, optical-int.
**§8 MCU — `U1` ESP32-C3-MINI-1U-N4X**: the brain; native USB-Serial-JTAG (program over USB-C), Wi-Fi/BLE via module IPEX.
**§10 IMU — `U2` ICM-42688-P** (SPI, interrupt-driven): low-noise 6-axis on the **quiet `GNDA` island**, near CoM, for attitude.
**§11 Optical-flow — `U8` PMW3901MB + `U10` ME6211C18 (1.8 V LDO)**: ground-velocity sensor, exact board-bottom centre, looking down; **needs its own 1.8 V rail** (VDD abs-max 2.1 V — the reason U10 exists). PAA5100 near-field drop-in if hover < 80 mm (`C-5`).
**§12 ToF — `U3` VL53L4CD** (I²C): height/proximity ranging, adjacent to centre, faces down.
**§13 Motors ×4 — `Q1–Q4` AO3400A + `D1–D4` SS54 flyback**: low-side switching of each motor group; SS54 (5 A) freewheels the inductive kick (up-sized from SS14).
**§14 Light dome — `LED1/LED2` WS2812B**: addressable RGB on `VSYS` (needs ≥3.5 V).

**Capacitor philosophy (applies throughout):** every IC power pin gets **100 nF (HF decouple) + a bulk** (1 µF/10 µF); the motor rail gets **2×22 µF** split bulk for di/dt; the optical VREG gets **4.7 µF + 100 nF** (datasheet bypass); USB/charger inputs get **10 µF + 100 nF**. Values are the standard decoupling ladder, sized up where current is bursty (LDO out, MCU, motors).

---

## 17. ⭐ Resistor justification — EVERY resistor, value + why
*(This is the table reviewers ask for. Each row: why that exact value.)*

| Ref | Value | Net A → Net B | Why this resistor exists, why this value |
|---|---|---|---|
| **R1, R2** | **5.1 kΩ** | CC1/CC2 → GND | USB-C **Rd "sink" pull-downs**. 5.1 kΩ ±20 % is the **USB-C spec value** that advertises the board as a UFP/sink so the source enables 5 V on VBUS. Not optional, not adjustable. |
| **R3** (Rprog) | **2.0 kΩ** | CHG_PROG → GND | Sets TP4056 charge current: I≈1200/R(kΩ) → **≈0.58 A**, a safe ~0.5C for a ~1 Ah cell. Pick per the *actual* cell's C-rate. |
| **R4** | **10 kΩ** | CHG_TEMP → GND | **Disables the TP4056 temperature fault** when no NTC is fitted (holds TEMP in the valid window). Swap for a real NTC-divider if cell-temp safety is required. |
| **R5** | **1 kΩ** | CHG_STAT → +3V3 | **Pull-up for the open-drain /CHRG** status output so the expander reads "charging". 1 kΩ gives a crisp logic level + a few mA LED option. |
| **R6** | **100 Ω** | BAT+ → DW01A VDD | **Supply isolation / RC filter** for the DW01A (with C5) — limits inrush and noise into the protection IC's sense supply. Datasheet-recommended ~100 Ω. |
| **R7** | **100 kΩ** | P_GATE → BAT+ | **P-FET gate pull-up = default OFF.** High = MOSFET off. 100 kΩ is weak enough that the button (R8) can pull it down, low-leakage in standby. |
| **R8** | **10 kΩ** | PWR_BTN_N → P_GATE | **Turn-ON path**: pressing the button couples P_GATE toward GND through this → P-FET on. 10 kΩ balances turn-on strength vs the R7 pull-up. |
| **R9** | **100 kΩ** | PWR_BTN_N → BAT+ | **Button pull-up** — idles the button line high; press shorts it to GND. High value = µA standby. |
| **R10** | **100 kΩ** | HOLD → GND | **Defines the latch default** (HOLD low = released) when the expander pin is high-Z, so the board has a deterministic off state. |
| **R11** | **10 kΩ** | HOLD → Q6 gate | **Gate series** for the latch N-FET — limits gate-drive transient, slows the edge slightly. |
| **R12** | **47 kΩ** | Q6 gate → GND | **Gate pulldown = boot-safe.** Holds Q6 off until HOLD actively drives it, so the latch can't self-engage at power-up. |
| **R13** | **10 kΩ** | BTN_SENSE → BAT+ | **Button-sense pull-up** so the expander reads a clean press/release on P1. |
| **R14** | **100 kΩ** | LDO_EN → VSYS | **Auto-enables the 3V3 LDO whenever VSYS exists** (EN tracks VSYS). 100 kΩ = negligible leakage. |
| **R15** | **10 kΩ** | FG_ALRT → +3V3 | **Pull-up for the MAX17048 open-drain ALRT** (low-SoC interrupt) so the expander reads it. |
| **R16** | *DNP* | (VBAT→ADC divider) | **Not populated** — reserved divider footprint for the optional "battery-% via ESP32 ADC" path (`OQ-08`). MAX17048 is the default. |
| **R17, R18** | **4.7 kΩ** | I2C_SDA/SCL → +3V3 | **I²C bus pull-ups.** 4.7 kΩ suits ~400 kHz with the 3-device bus capacitance. **Double duty:** they also hold the ESP32 strap pins IO2/IO8 high at boot. |
| **R19** | **10 kΩ** | EN → +3V3 | **ESP32 reset pull-up** (with C15 = power-on-reset RC). 10 kΩ/100 nF gives the module a clean reset ramp. |
| **R20** | **10 kΩ** | IMU_CS (IO9) → +3V3 | **Boot strap** — IO9 must be **high at boot** for normal boot; also keeps the IMU SPI CS idle-high. |
| **R21** | **10 kΩ** | OF_CS → +3V3 | Holds the **PMW3901 SPI CS idle-high** (deselected) when the MCU isn't driving it. |
| **R22** | **10 kΩ** | TOF_XSHUT → +3V3 | **Default-enables the ToF** (XSHUT high) so it boots even before the expander drives it; expander can still reset it. |
| **R23** | **10 kΩ** | TOF_INT → +3V3 | **Pull-up for the ToF GPIO1 interrupt** (open-drain ranging-ready). |
| **R24/26/28/30** (Rg) | **47 Ω** | PWMn → Qn gate | **Motor-FET gate series.** Sized so the ESP32 GPIO peak gate-drive current ≤ **33 mA** (within the 40 mA pin limit) while still switching fast. *Up-sized 33→47 Ω* after the GPIO peak check. |
| **R25/27/29/31** (Rgs) | **100 kΩ** | Qn gate → GND | **Gate pulldown = motors OFF at boot.** Guarantees no spin-up while the MCU is in reset / GPIO floating. |
| **R32** | **330 Ω** | WS_DIN → LED1 DIN | **WS2812 data series resistor** — damps reflections/ringing on the fast 800 kHz edge into the first LED and adds ESD/current limiting. 220–470 Ω is the standard band. |
| **R34** | **1 MΩ** | OFF_TMR → VSYS | **Long-press timer charge** (with C32 4.7 µF → ~3–5 s). 1 MΩ keeps timer current in nA. |
| **R35** | **1 MΩ** | OFF_TMR → GND | **Bleed/reset** — drains the timer cap between presses so the hardware-kill timer restarts each press. |
| **R36** | **100 kΩ** | Q8 gate (OFF_TMR) → GND | **Defined-off pulldown** for the hardware-kill FET gate. |
| **R37** | **0 Ω** | GNDA ↔ GND | **Star-ground net-tie** — joins the quiet analog/sensor ground island to system ground at **exactly one point** (keeps motor-return noise out of the MEMS sensors). |

**Pattern, for the reviewer's mental model:** `5.1k` = USB-C Rd · `4.7k` = I²C/strap · `10k` = generic pull-up/strap/sense · `100k` = high-impedance gate/latch defaults (µA standby) · `47Ω` = FET gate drive · `100Ω` = supply isolation · `330Ω` = LED data · `1M` = timing · `0Ω` = star tie. Every value follows the *function*, not a guess.

---

## 18. Net list — what to verify (`Design ▸ Check Nets`)
The authoritative per-net membership is [`net_connection.md` §19](net_connection.md). The load-bearing checks:
- **Power rails distinct & correct:** `VBUS`→charger only; `BAT+`→charger/gauge/protection/latch-source; `VSYS`→motors+LEDs+LDO; `+3V3`→all logic; **`+1V8`→PMW3901 VDD *only*** (over-volt kills it); `OF_VREG`→bypass caps only (never loaded).
- **`GNDA` ties to `GND` at exactly one point (R37 0 Ω).** Multiple ties = ground loop = sensor noise.
- **SPI shared, two CS:** SCLK/MOSI/MISO common to IMU+optical; `IMU_CS` and `OF_CS` separate.
- **I²C three devices, distinct addresses:** ToF 0x29, gauge 0x36, expander 0x20.
- **Every motor channel boot-safe:** gate has Rg (47 Ω) + Rgs (100 k pulldown) + flyback (SS54) to VSYS + 100 nF snubber.
- **USB CC = 5.1 k each; EN/IO9 straps present.**

---

## 19. Senior-engineer verdict

**Verdict: PASS (CONDITIONAL) — a hardened, production-intent schematic, not a naïve one.** It is electrically complete, every pin is netted, every passive is justified, and it bakes in the doc-16 constraint resolutions (hardware-OFF, 10 A path, expander GPIO fit, optical 1.8 V rail, star ground). Standout senior moves: the **hardware-guaranteed long-press kill (Q8)**, the **separate 1.8 V rail for the over-volt-sensitive optical sensor**, the **GPIO expander to fit 15 pins**, and **boot-safe motor gates**.

**The CONDITIONAL items — human decisions before fab (from `net_connection.md` §21):**
1. **Cell + connector / current sizing** (`C-2/C-3`): confirm the 10 A is transient vs continuous → decide single vs **parallel FS8205A** and the cell's C-rate (sets R3). Battery is solder-tab (decided).
2. **Motor-control topology** (`C-7`): low-side = unidirectional, and the **2 motors on a channel aren't independently controllable** — confirm this matches the intended motion.
3. **Optical-flow hover height** (`C-5`): if the sphere tracks closer than ~80 mm, swap to **PAA5100** (drop-in).
4. **Options to populate-or-not:** ≥600 mA LDO, SK6812 (3.3 V LED) for low-batt color, per-channel parallel FET (thermal), ADC battery divider (R16).

**Bottom line:** ready to lay out (and it was — see `docs/21`). No electrical blockers; the open items are *application/sizing confirmations*, not schematic errors.
