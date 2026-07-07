# Schematic Explanation Report — Techcrus "Light Dome"

> End-to-end engineering report: project → client requirements → component selection (with *why this part*) → architecture & flow → power flow → every passive **with the selection mathematics**. Each block was captured by its own section-builder script (`usb.js`, `charger.js`, … — see §9). Source of truth: [`build_sheet.md`](build_sheet.md), [`net_connection.md`](net_connection.md).

---

## 1. The project
A controller PCB for a **BB-8-style illuminated, self-balancing robotic sphere** ("Light Dome"). The board lives inside a sphere, drives the motors that roll/steer it, reads motion sensors to keep it stable, lights an RGB dome, and is charged + programmed over a single USB-C port. It must run from one Li-ion cell, survive being handled (ESD, hard-OFF), and fit a tight sphere interior. Prototype board **70 × 35 mm, 2-layer**.

## 2. Client requirements (and how the schematic answers each)
| # | Client requirement | Schematic answer |
|---|---|---|
| 1 | Wireless brain (Wi-Fi/BLE), small | ESP32-C3-MINI-1U module (U1), external IPEX antenna |
| 2 | Sphere must self-stabilise & sense ground motion | IMU (U2) + optical-flow (U8) + ToF (U3) fusion |
| 3 | Drive several motors (up to ~8) in 4 groups | 4 low-side N-FET channels (Q1–Q4), ≤2 motors each |
| 4 | One USB-C port for **both** charge and program | USB-C → TP4056 charge path **and** D±→ESP32 native USB |
| 5 | 1S Li-ion, protected | TP4056 (U4) + DW01A/FS8205A (U5/Q7) |
| 6 | RGB "light dome" (2 outputs) | WS2812B chain (LED1/LED2) |
| 7 | **Fully OFF** without relying on firmware | HW latch (Q5/Q6) + long-press HW-kill (Q8) |
| 8 | Show battery % / low-batt | MAX17048 fuel gauge (U6) |
| 9 | ~10 A peak motor path | Solder-tab cell, parallel-FET option, 2 oz copper |
| 10 | Fit only 15 MCU GPIO | PCF8574 I²C expander (U9) offloads slow lines |

---

## 3. Component selection — *what* and **why this part** (not just any part)

| Ref | Part | Why **this** part (vs the alternatives) |
|---|---|---|
| **U1** | ESP32-C3-MINI-1U-N4X | RISC-V Wi-Fi/BLE in a **pre-certified module** (no RF layout/cert risk), **native USB** (program+CDC on the USB-C, no FTDI), 4 MB flash. **-1U** = external IPEX antenna → no PCB antenna keep-out inside a metal-ish sphere. Cheaper/smaller than ESP32-S3 and we don't need S3's extra I/O. |
| **U2** | ICM-42688-P | Best-in-class **noise density (70 µg/√Hz)** 6-axis IMU for the price — stability of a rolling sphere lives or dies on gyro/accel noise. SPI (fast, deterministic, off the shared I²C). |
| **U8** | PMW3901MB | Proven **optical-flow** (drone-grade) giving ground velocity the IMU can't (kills drift). SPI, shares the bus. Bare COB = smallest. (PAA5100 is the pin-drop-in if hover < 80 mm.) |
| **U3** | VL53L4CD | Tiny **ToF** for height/proximity; I²C; integrated VCSEL+optics → no analog front-end. |
| **U4** | TP4056 | The **standard, JLC-stocked, single-resistor-programmable** 1S linear charger. Linear (not switcher) is fine at ≤0.6 A and avoids switching noise near the sensors. |
| **U5+Q7** | DW01A + FS8205A | The **canonical, cheapest 1S protection** front-end (over-charge/discharge/current/short). Universally available. Parallel a 2nd FS8205A for the 10 A peak. |
| **U7** | ME6211C33M5G-N | **Low-dropout (~0.25 V)** 3.3 V LDO — critical on 1S where input sags to ~3.0 V; a normal-dropout LDO would brown out the MCU early. ≥600 mA option reserved for Wi-Fi TX bursts. |
| **U10** | ME6211C18M5G-N | **A dedicated 1.8 V LDO exists *only* because the PMW3901 VDD abs-max is 2.1 V** — it cannot sit on +3V3. This is the single most important "why" in the design. |
| **U6** | MAX17048 | **ModelGauge** fuel gauge needs **no sense resistor** and gives true SoC% (vs a naive ADC divider). Tiny TDFN, I²C. |
| **U9** | PCF8574 | Cheapest **I²C 8-bit expander**; the honest fix for the ESP32-C3's hard 15-GPIO limit — fast nets stay on the MCU, slow housekeeping moves here. |
| **Q1–Q4** | AO3400A | **30 V, ~5 A, logic-level (V_GS(th)~1.4 V)** N-FET — fully on from 3.3 V GPIO; low R_DS(on) (~30 mΩ). Low-side = cheapest 1-quadrant motor switch. |
| **Q5** | AO3401A | P-FET load switch, logic-level — the complement of AO3400 for the high-side master latch. |
| **D1–D4** | SS54 | **5 A Schottky** flyback — must clamp the motor inductive kick; up-sized from SS14 (1 A) which would fail at ~4–5 A/channel. Low Vf Schottky = low loss. |
| **D5** | USBLC6-2SC6 | 4-line **USB ESD/TVS** array — protects D±/VBUS on a user-touched port; low capacitance keeps USB signal integrity. |
| **LED1/2** | WS2812B | One-wire addressable RGB — 2 LEDs on a single GPIO, scales to N. (SK6812 3.3 V variant reserved for low-batt color.) |

---

## 4. Architecture & data flow
```
                    Wi-Fi/BLE (IPEX)
                          │
   USB-C ──D±──────────► ESP32-C3 (U1) ──SPI──► IMU (U2)  + optical-flow (U8)
     │                    │   │  │              (fast, interrupt-driven)
     │                    │   │  └──I²C──► ToF (U3) + fuel-gauge (U6) + expander (U9)
     │                    │   └──PWM×4──► motor FETs (Q1–Q4) ──► motors
     │                    └──WS_DIN──► dome LEDs (LED1→LED2)
     └─charge─► TP4056 ─► protection ─► cell
```
**Why this split:** the **fast/timing-critical** nets (SPI 24 MHz, the IMU interrupt, PWM) stay directly on the MCU; the **slow housekeeping** (charge status, fuel alert, ToF enable, button) moves to the PCF8574 over I²C. That is the only way 15 GPIO covers this feature set. The IMU is **hardware-interrupt-driven** (deterministic attitude loop); the optical-flow is read on that tick.

## 5. Power flow (the rail tree + the honest analysis)
```
USB 5V (VBUS) ─► TP4056 ─► BAT+ (cell 3.0–4.2 V, protected)
                                │
                       master latch (Q5 P-FET) ─► VSYS (3.0–4.2 V)
                                                    ├─► motors (Q1–Q4) + dome LEDs
                                                    ├─► ME6211 (U7) ─► +3V3 ─► MCU, IMU, ToF, gauge, expander, VDDIO of optical
                                                    └────────────────────────────► ME6211(U10) ─► +1V8 ─► PMW3901 VDD only
GNDA (sensor island) ──R37 0Ω star-tie──► GND
```
**Key power facts a reviewer must know:**
- **`+1V8` feeds ONLY the PMW3901 core.** Putting it anywhere else, or putting the PMW3901 on +3V3, destroys the sensor (abs-max 2.1 V). U10 exists for this single reason.
- **1S LDO headroom (honest):** `V_+3V3 = min(3.3 V, VSYS − V_dropout)`. With ME6211 V_dropout ≈ 0.25 V: at full charge (4.2 V) → solid 3.3 V; near empty (VSYS ≈ 3.0 V) → ~2.75 V. ESP32-C3 + sensors run to ~2.7–3.0 V, so this is acceptable — but it's *why* a **low-dropout** LDO was mandatory (a 0.5 V-dropout LDO would brown out the MCU at ~3.5 V cell). 
- **`VSYS` carries the ~10 A motor peak** → 2 oz copper / planes / via farms, 2×22 µF bulk at the FET cluster (di/dt).
- **Star ground:** the quiet analog island `GNDA` (IMU/ToF/optical) ties to noisy `GND` at exactly **one** point (R37) so motor-return current never flows under the MEMS sensors.

---

## 6 & 7. Passives — what they are **and the selection math**

### Capacitors (decoupling ladder)
**Principle:** at each IC power pin, a **100 nF** handles high-frequency transient current (its impedance `Z = 1/(2πfC)` ≈ 0.16 Ω at 10 MHz) while a **bulk (1–10 µF)** supplies the lower-frequency charge (`Q = C·ΔV`: a 10 µF holding 3.3 V within 0.1 V droop sources `Q = 10µF×0.1 V = 1 µC` before recharge — covers an MCU current step). Sized **up** where current is bursty:
- **C13 (10 µF) + C14 (100 nF)** at the ESP32 — Wi-Fi TX draws ~300 mA bursts.
- **C8 (10 µF) + C9 (1 µF) + C10 (100 nF)** on +3V3 out — a 3-stage ladder for the TX transient.
- **C26 + C27 (2×22 µF)** on VSYS at the FET cluster — the motor di/dt bulk; split for lower ESR/inductance.
- **C21 (10 µF)** at the ToF AVDD — the VCSEL fires in pulses.
- **C31 (4.7 µF) + C33 (100 nF)** on the PMW3901 VREG — datasheet-mandated internal-reg bypass (never loaded).

### Resistors — every one, with the math

| Ref | Value | Calculation / reason |
|---|---|---|
| **R1,R2** | 5.1 kΩ | **USB-C spec Rd.** Fixed by the standard (advertises "sink" so the host enables 5 V). No freedom. |
| **R3** | 2.0 kΩ | **TP4056 charge current:** `I_chg = 1200 V / R_PROG = 1200/2000 = 0.60 A`. Chosen ≈0.5C for a ~1 Ah cell (safe, fast). Scale R to the real cell. |
| **R4** | 10 kΩ | Holds TEMP in-window to **disable the NTC fault** (no thermistor fitted). |
| **R5** | 1 kΩ | **/CHRG open-drain pull-up.** `I_sink = 3.3 V/1 kΩ = 3.3 mA` — within the TP4056 output rating and enough for an optional status LED. |
| **R6** | 100 Ω | **DW01 supply RC filter** with C5: `f_c = 1/(2πRC) = 1/(2π·100·100 nF) = 15.9 kHz` — keeps cell-node noise out of the protection sense supply. |
| **R7** | 100 kΩ | P-FET (Q5) gate pull-up → **default OFF**. High value = low standby leakage (`I = 4.2 V/100 kΩ = 42 µA` only while a path exists). |
| **R8** | 10 kΩ | **Turn-ON divider** with R7: pressed, `V_P_GATE = BAT+·R8/(R7+R8) = 4.2·10/110 = 0.38 V` → `V_GS = 0.38−4.2 = −3.82 V` → AO3401A fully on (V_GS(th)≈−1.3 V). |
| **R9** | 100 kΩ | Button pull-up (idle high), µA standby. |
| **R10** | 100 kΩ | Defines `HOLD` default (released) when the expander pin is hi-Z. |
| **R11** | 10 kΩ | Latch N-FET (Q6) **gate series**; with R12 forms the divider below. |
| **R12** | 47 kΩ | **Latch gate divider + boot-pulldown:** `V_G = HOLD·R12/(R11+R12) = 3.3·47/57 = 2.72 V > V_GS(th)≈1.4 V` → Q6 on when held; pulldown keeps it off at boot. |
| **R13** | 10 kΩ | Button-sense pull-up (clean read at the expander). |
| **R14** | 100 kΩ | LDO EN → VSYS (auto-enable). EN is hi-Z; only needs > ~0.9 V. |
| **R15,R23** | 10 kΩ | Open-drain pull-ups (fuel-alert, ToF-INT). `I_sink = 3.3/10k = 330 µA` — well within the open-drain sink. |
| **R16** | DNP | Reserved VBAT→ADC divider (gauge is the default). |
| **R17,R18** | 4.7 kΩ | **I²C pull-up window:** `R_min = (V_cc−V_OL)/I_OL = (3.3−0.4)/3 mA ≈ 0.97 kΩ`; `R_max = t_r/(0.847·C_b) = 300 ns/(0.847·60 pF) ≈ 5.9 kΩ` at 400 kHz. **4.7 kΩ sits inside [1 k, 5.9 k]** with margin and also serves the IO2/IO8 boot straps. |
| **R19** | 10 kΩ | **Reset RC** with C15: `τ = R·C = 10 kΩ·100 nF = 1 ms` power-on reset delay for EN. |
| **R20** | 10 kΩ | IO9 **boot strap** (must be high at boot) + IMU CS idle-high. |
| **R21** | 10 kΩ | PMW3901 CS idle-high. |
| **R22** | 10 kΩ | ToF XSHUT default-enable (expander overrides). |
| **R24/26/28/30** | 47 Ω | **Motor-FET gate series.** Peak drive `I_pk = V_drive/(R_GPIO+R_g)`; the ESP32-C3 GPIO has ~50 Ω internal output R, so `≈ 3.3/(50+47) ≈ 34 mA` — inside the 40 mA pin limit. The 47 Ω also **damps gate ringing** with lead inductance. (Gate charge `Q_g≈5 nC`, so the transient is sub-µs; PWM-rate average `≈ Q_g·f·2 ≈ 0.2 mA` is negligible.) *Up-sized 33→47 Ω after this check.* |
| **R25/27/29/31** | 100 kΩ | Motor gate **pulldown → OFF at boot** (no spin-up while MCU floats). |
| **R32** | 330 Ω | **WS2812 data series** — forms an RC edge-slower with the LED input cap to damp reflections on the 800 kHz line + ESD/current limit. 220–470 Ω standard. |
| **R34** | 1 MΩ | **HW-kill long-press timer** (with C32 + R35 below). |
| **R35** | 1 MΩ | Bleed/reset of the timer cap. **Together** R34(→VSYS)/R35(→GND) form a divider: steady-state `V_OFF_TMR = VSYS/2 = 1.85 V`; `τ = (R34‖R35)·C32 = 500 kΩ·4.7 µF = 2.35 s`; trip when it crosses Q8's V_GS(th): `t_trip = τ·ln(V_eq/(V_eq−V_th)) = 2.35·ln(1.85/0.45) ≈ 3.3 s` long-press → board OFF. |
| **R36** | 100 kΩ | Q8 gate defined-off pulldown. |
| **R37** | 0 Ω | **Single-point star** tie GNDA↔GND. |

**The value-language, summarized:** `5.1k`=USB-C spec · `4.7k`=I²C/strap (rise-time math) · `10k`=generic pull-up/strap/sense (~330 µA) · `100k`=hi-Z gate/latch defaults (µA standby) · `47Ω`=gate drive (≤40 mA pin limit) · `100Ω`=RC filter (15.9 kHz) · `330Ω`=LED edge damping · `1M`=RC timing (seconds) · `2k`=charge-current set · `0Ω`=star tie.

---

## 8. Verdict
**PASS — CONDITIONAL.** Electrically complete, every value is *calculated to its function*, and it bakes in the senior-grade protections (HW-OFF, dedicated 1.8 V rail, GPIO expander, boot-safe gates, star ground). Open items are **application confirmations**, not errors: (1) 10 A transient vs continuous → single vs parallel FS8205A + R3 charge current; (2) low-side 2-motors/channel control topology; (3) optical hover height < 80 mm → PAA5100. Layout-ready (and was laid out — `docs/21`).

## 9. The section-builder scripts (how the schematic was actually captured)
Each block was generated by a standalone EasyEDA script that placed the parts and dropped the **net-name labels** per the build sheet (connectivity is by net name, not drawn wires — see `skills/easyeda-schematic-gen`):
`usb.js` (§1) · `charger.js` (§2) · `protection.js` (§3) · *(latch in protection/charger set)* · `ldo.js` (§5) · `fuelgauge.js` (§6) · `expander.js` (§7) · `mcu.js` (§8) · `imu.js` (§10) · `optflow.js` (§11) · `tof.js` (§12) · `motors.js` (§13) · `lightdome.js` (§14); `final.js` = whole-board consolidation. Every section was then verified **net-by-net vs the build sheet** (`skills/senior-hw-review`) → PASS before moving on.
