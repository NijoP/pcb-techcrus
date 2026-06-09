# 07 — Schematic Design Plan

**Project:** Techcrus "Light Dome" · 7 June 2026 · **Updated 9 June 2026 (client call)**
**Purpose:** Block-by-block schematic intent **before capture**. No schematic is drawn here (per project rules).

> **🔄 9 Jun 2026 update:** new **§5b Optical-Flow (PMW3901)** sensor section (SPI, shares IMU bus); motor driver (§6) now **2 motors per channel**; power latch (§9) is a **true whole-board master latch** [OQ-10 resolved]; LED (§7) is the **top light dome** (two outputs TBC); net names add `OF_CS`/`OF_INT`.
**Cross-refs:** [02 Architecture](02_System_Architecture.md) · [03 Components](03_Component_Research.md) · [05 Power](05_Power_Architecture.md) · [06 RF](06_RF_Design_Guide.md) · [10 Routing](10_Routing_Guide.md) · [12 Validation](12_Validation_Test_Plan.md)

> **Net naming convention:** `VBUS` (USB 5 V), `VBAT` (cell), `VSYS` (post-latch), `+3V3` (LDO), `GND`, `GNDA` (quiet analog/RF ref, joined at star), `M1..M4` (motor channel nodes, ≤2 motors each), `PWM1..4`, `SDA/SCL`, `SCLK/MOSI/MISO`, `IMU_CS/IMU_INT`, `OF_CS/OF_INT` (PMW3901), `TOF_*`, `WS_DIN`.

---

## Schematic sheet plan
1. Power & charging (VBUS→VBAT→VSYS→3.3 V, protection, whole-board master latch)
2. MCU + RF + USB
3. Sensors (IMU, **PMW3901 optical-flow**, ToF, fuel gauge)
4. Motor drivers (4 channels, ≤2 motors each)
5. LED (top light dome) + test/expansion headers

```mermaid
flowchart LR
    S1[Sheet1 Power/Charge] --> S2[Sheet2 MCU/RF/USB]
    S2 --> S3[Sheet3 Sensors]
    S2 --> S4[Sheet4 Motors]
    S2 --> S5[Sheet5 LED/Headers]
```

---

## 1. Power Section (LDO + rails)
- **Inputs:** VSYS (3.0–4.2 V), EN (from soft-latch).
- **Outputs:** +3V3 (≤500 mA), power-good (implicit).
- **Critical components:** ME6211C33M5G-N; Cin 1 µF + Cout **10 µF + 1 µF + 100 nF** (bulk for TX bursts, [05 §4](05_Power_Architecture.md)).
- **Protection:** input bulk for transient; EN pulled to latch.
- **Design notes:** keep LDO close to MCU; thermal copper (worst-case 0.32 W). Reserve footprint to swap to ≥600 mA LDO if bench shows droop (R-06).
- **Validation checklist:** [ ] 3.3 V in spec across VSYS 3.3–4.2 V [ ] no droop during Wi-Fi TX [ ] LDO temp rise OK.

## 2. Battery Section (charge + protection + gauge)
- **Inputs:** VBUS (charge), cell.
- **Outputs:** VBAT (protected), SoC/ALRT (I²C), STAT (GPIO).
- **Critical components:** TP4056 (Rprog ≈ 2–2.4 kΩ → ~0.5–0.6 A; **1800 mAh → ~3.5–4 h charge**), DW01A + 8205A, MAX17048, optional NTC, **VBAT→divider→ADC footprint (DNP)**.
- **Protection:** OV/UV/OC/short (DW01A+8205A); TP4056 thermal/CV; reverse-batt consideration; **per-LiPo-safety NTC recommended**.
- **Design notes:** bare TP4056 needs the discrete protection (modules embed it). MAX17048 senses VBAT directly (no sense-R) — **retained despite the client's "battery % without extra IC" preference; reserve the ADC divider footprint** so the gauge can be dropped if the client insists ([01 OQ-08](01_Project_Requirement_Analysis.md)). 8205A current rating marginal (R-02) — verify/upsize per [01 OQ-06](01_Project_Requirement_Analysis.md).
- **Validation:** [ ] CC/CV profile correct [ ] protection trips at OV/UV/OC [ ] SoC tracks within ±5 % idle [ ] 15 % ALRT fires (FR-13).

## 3. ESP32 Section (MCU + USB + RF)
- **Inputs:** +3V3, USB D+/D−, EN/reset, IO9 boot strap, button/HOLD.
- **Outputs:** PWM1..4, SDA/SCL, SPI (or I²C) to IMU, WS_DIN, HOLD, RF (module pad).
- **Critical components:** ESP32-C3-MINI-1U-N4X; EN RC reset; IO9 pull-up + boot pad; decoupling 100 nF×n + 10 µF.
- **Protection:** USB ESD TVS on D+/D−; series R option on boot strap.
- **Design notes:**
  - **GPIO budget (AF-1, [02 §2](02_System_Architecture.md)):** if pins tight, put **IMU on I²C** (shared bus) to free 2–3 GPIO.
  - USB: native USB-Serial-JTAG (no FTDI). CC1/CC2 → 5.1 kΩ to GND.
  - RF per [06](06_RF_Design_Guide.md) (U.FL or PCB antenna).
  - Strapping pins (IO2/IO8/IO9) must respect default levels at boot.
- **Validation:** [ ] enumerates as USB-Serial [ ] flashes from Arduino IDE [ ] BLE adv + Wi-Fi join [ ] no brownout on boot.

## 4. IMU Section (ICM-42688-P)
- **Inputs:** +3V3, SCLK/MOSI/CS (SPI) or SDA/SCL (I²C).
- **Outputs:** MISO/SDO, **INT1 (data-ready)**.
- **Critical components:** ICM-42688-P; 100 nF + 1 µF decoupling at VDD/VDDIO; address/CS strap.
- **Protection:** none beyond decoupling; keep away from motor noise.
- **Design notes:** **SPI preferred** for low-latency control; **shares the SPI bus with the PMW3901 optical-flow sensor (§5b) — separate CS lines** (`IMU_CS`, `OF_CS`). Mount **rigidly near board center of mass**, axes documented; avoid mechanical stress (no flex near mounting). VDDIO = 3.3 V.
- **Validation:** [ ] WHO_AM_I = 0x47 [ ] gyro/accel noise within datasheet [ ] INT data-ready toggles at ODR [ ] no SPI contention with PMW3901.

## 5. ToF Distance Sensor Section (VL53L4CD)
- **Inputs:** +3V3, SDA/SCL, **XSHUT** (GPIO), optional GPIO1/INT.
- **Outputs:** I²C ranging data, INT.
- **Critical components:** VL53L4CD; 100 nF decoupling; XSHUT pull + GPIO; (AVDD per datasheet).
- **Protection:** decoupling; ESD if exposed window.
- **Design notes:** facing **DOWN (bottom side)**, **immediately adjacent to board centre** (the **exact centre is taken by the PMW3901 optical-flow sensor §5b** per the client brief). Needs its **own optical aperture / no soldermask obstruction / shell window**; keep reflective copper/silk away from FoV; mount flat (tilt error). Two centre apertures — coordinate with [09 §3](09_Component_Placement.md).
- **Validation:** [ ] ranges 1 mm–1.3 m [ ] ground-distance/altitude calibration stores [ ] no crosstalk from cover or from the adjacent optical-flow illumination.

## 5b. Optical-Flow Sensor Section (PMW3901) — *NEW 9 Jun 2026*
- **Inputs:** +3V3, **SPI** (SCLK/MOSI/MISO shared with IMU + `OF_CS`), `OF_INT` (MOTION).
- **Outputs:** SPI motion-delta (ΔX/ΔY), MOTION interrupt.
- **Critical components:** PMW3901 (or breakout sub-assembly); **lens + aperture**; 100 nF/1 µF decoupling; reset/strap per datasheet.
- **Protection:** decoupling; ESD if window exposed; keep clear of motor-noise coupling.
- **Design notes:** **EXACT board centre, facing DOWN (bottom side)** per client brief ("optical flow at the exact centre of the bottom"). Requires a **clear downward optical cone, lens standoff/focus distance, and a shell window**; sits **next to the ToF** (two centre apertures — the hardest placement problem, [09 §3](09_Component_Placement.md)). **Optional-populate:** client said optical-flow is "optional but fit it" → **provide footprint + SPI + aperture even if DNP** on some builds.
- **Validation:** [ ] SPI product-ID reads correct [ ] reports motion over a textured surface [ ] no SPI contention with IMU [ ] aperture/lens unobstructed.

## 6. Motor Driver Section (4× AO3400A — 1 per channel, ≤2 motors each)
- **Inputs:** PWM1..4 (3.3 V), VSYS.
- **Outputs:** M1..M4 channel nodes (each to **1 or 2 paralleled motors**).
- **Critical components per channel:** AO3400A; **gate series R 22–47 Ω**; **gate pulldown 100 kΩ** (off at boot); **flyback Schottky** (SS14/B5819W) motor→VSYS, **sized for 2 motors**; **0.1 µF** at each motor terminal (EMI).
- **Protection:** flyback diode (mandatory), gate pulldown (boot-safe, PA §11), bulk cap on VSYS near FETs.
- **Design notes:**
  - **Low-side, unidirectional** (no reverse/brake) — confirm acceptable ([01 OQ-05](01_Project_Requirement_Analysis.md)); if reverse needed → H-bridge (more FETs, redo).
  - **1 FET per channel**, but **each channel may drive 2 paralleled motors** (client "potential 2 each splitting" → up to 8 motors). **Size FET, flyback and copper for two motors** (~4–5 A/channel); if a single AO3400A runs hot, **parallel two FETs per channel** ([05 §4](05_Power_Architecture.md)).
  - Verify **Rds(on) at Vgs = 3.3 V** (~50 mΩ), not 4.5 V.
  - Tight gate + motor current loops; wide VSYS/return copper ([10](10_Routing_Guide.md)).
- **Validation:** [ ] PWM 16–24 kHz drives each channel independently [ ] no gate ringing/shoot-through [ ] FET temp OK at 2-motor peak [ ] flyback clamps.

## 7. LED Section (WS2812B — top light dome)
- **Inputs:** VSYS (for headroom), WS_DIN (from RMT GPIO via 220–470 Ω series R).
- **Outputs:** DOUT (chain to additional LEDs / unused).
- **Note (9 Jun 2026):** this is the **illuminated light at the top dome**; client mentioned **two light outputs** → a 1-wire chain of **N WS2812B** (N TBC, [01 OQ-13](01_Project_Requirement_Analysis.md)) covers it on one GPIO.
- **Critical components:** WS2812B ×N; **0.1 µF** across VDD/GND at **each** LED.
- **Protection:** series R on data; supply decoupling.
- **Design notes:** **R-04** — WS2812B Vdd typ ≥3.5 V; powering from VSYS maximizes headroom but **low-battery color/data may degrade**. Recommend client approve **SK6812**/3.3 V variant ([01 OQ-09](01_Project_Requirement_Analysis.md)). Data VIH satisfied from 3.3 V GPIO when VSYS≈3.7 V.
- **Validation:** [ ] correct colors at 4.2 V and at 3.4 V [ ] no flicker/latch.

## 8. USB Section
- **Inputs:** VBUS, D+/D−, CC1/CC2.
- **Outputs:** to MCU USB, to TP4056 IN.
- **Critical components:** USB-C U262-161N; **5.1 kΩ ×2** (CC→GND, sink); **ESD TVS** on D±/VBUS; VBUS bulk 1–10 µF.
- **Protection:** ESD, VBUS bulk, shield to GND (or via R/C per EMC).
- **Design notes:** D+/D− length-matched, away from RF/motor; shell tied to GND with mounting strength ([09 §5](09_Component_Placement.md)).
- **Validation:** [ ] sink negotiation [ ] data enumerates [ ] ESD survives.

## 9. Power Switch / Soft-Latch Section
- **Inputs:** VBAT/VSYS, button (to GND), MCU HOLD GPIO, MCU button-sense GPIO.
- **Outputs:** VSYS enable, LDO EN.
- **Critical components:** tactile button; **AO3401A P-FET** load switch; small **AO3400A N-FET** + R divider; RC for ~2 s hold detect; pulldowns.
- **Operation:** press → P-FET conducts → VSYS up → MCU boots → MCU asserts **HOLD** (keeps N-FET→P-FET gate low). Button also sensed by MCU; **long-press** → MCU drops HOLD → VSYS off (≈µA). ([05 §11](05_Power_Architecture.md))
- **Protection:** gate resistors, defined-off pulldowns, debounce.
- **Design notes:** **whole-board master latch (client must-have, [OQ-10 resolved]):** the P-FET load switch sits **after the battery/USB OR-node and gates ALL board loads**, so OFF removes power from the **entire PCB even with the battery connected** — a **true latch, not MCU deep-sleep**. Ensure **true off** quiescent < 20 µA; button doubles as boot/user input.
- **Validation:** [ ] 2 s hold turns on [ ] long-press off [ ] **whole board dead with battery still connected** [ ] off current < 20 µA [ ] no auto-restart.

## 10. Test Point / Expansion Section
- **Inputs/Outputs:** all rails + all spare GPIO + buses.
- **Critical components:** perimeter **castellated pads** (weight-saving) and/or 1.27 mm header; named test points.
- **Design notes:** expose **VBUS, VSYS, +3V3, VBAT, GND, SDA/SCL, SPI (SCLK/MOSI/MISO + IMU_CS/OF_CS), INTs (IMU_INT/OF_INT/TOF), PWM1..4 + M1..4, TX/RX/EN/IO9, WS_DIN** (satisfies FR-17). Define scope with [01 OQ-12](01_Project_Requirement_Analysis.md). Add dedicated **TP** on each rail + RF GND for [12](12_Validation_Test_Plan.md).
- **Validation:** [ ] every functional net reachable for bring-up [ ] silkscreen labeled.

---

## Global schematic rules
- All passives **0603** (NFR-07).
- Every IC: local 100 nF + bulk; star ground for analog/RF (`GNDA` ↔ `GND` single point).
- Strapping pins: respect ESP32-C3 boot levels.
- ESD on all external-facing nets (USB).
- DNP options: U.FL (if -1-H4), NTC, extra LDO footprint, **ADC battery-sense divider (fuel-gauge fallback / client ESP32-ADC preference)**, **2nd paralleled motor FET per channel**, **PMW3901 optical-flow (optional-populate per client)**.
- ERC clean before layout; cross-check every Robu part's **actual pinout/package** from its datasheet at capture.

### Schematic gate
Capture-ready **once** AF-1 (IMU bus), [01 OQ-05](01_Project_Requirement_Analysis.md) (motor direction), and MCU variant are fixed. Tracked in [14](14_Design_Readiness_Review.md).
