# 03 — Component Research

**Project:** Techcrus "Light Dome" · 7 June 2026
**Sourcing rule:** Robu.in only. RoHS + active + production-suitable mandatory.
**Cross-refs:** [01](01_Project_Requirement_Analysis.md) · [02](02_System_Architecture.md) · [04 BOM](04_BOM_Selection.md) · [05 Power](05_Power_Architecture.md) · [06 RF](06_RF_Design_Guide.md)

> **Sourcing-data honesty note.** Robu.in URLs and availability below were verified by live web search on 7 June 2026. **Stock levels and prices fluctuate**; INR prices are marked **"est."** and **MUST be re-confirmed on the live Robu.in page before PO**. Where a *bare reflowable* part vs a *breakout board* matters, it is called out — this is the single biggest sourcing risk for a 25×25 mm SMT board (see [13](13_Project_Risk_Report.md)).

Legend: ✅ confirmed on Robu · ⚠ partial / needs confirmation · ❌ gap.

---

## 1. ESP32 (Compute + RF)

**Required:** ESP32-C3-MINI-1U-N4X (RISC-V single-core, Wi-Fi 4 + BLE 5, 4 MB flash, **U.FL/IPEX** external-antenna variant).

| Candidate | Robu | RoHS | Package | Dims | Notes |
|-----------|------|------|---------|------|-------|
| **ESP32-C3-MINI-1U-N4X** (U.FL) | ⚠ not directly listed | Yes | Module, U.FL | ~13.2×16.6×2.4 mm | *Required* variant; not found in search |
| **ESP32-C3-MINI-1-H4** (PCB ant.) | ✅ [link](https://robu.in/product/espressif-esp32-c3-mini-1-h4-module/) | Yes | Module, PCB antenna | ~13.2×16.6×2.4 mm | Same silicon, integrated antenna |
| ESP32-C3-DevKitM-1 / SuperMini | ✅ | Yes | Dev board | large | Rejected — not a reflow module |

- **Power:** 3.0–3.6 V; RX ~80 mA, **TX peak ~0.35 A** (drives LDO sizing, [05](05_Power_Architecture.md)).
- **Advantages:** native USB-Serial-JTAG (no FTDI), tiny, certified module, Arduino-IDE supported (FR-03), 4 MB flash for OTA.
- **Disadvantages:** single 2.4 GHz radio → Wi-Fi/BLE are **time-shared** ([06](06_RF_Design_Guide.md)); single-core RISC-V (adequate for this control loop).
- **Selection decision:** **ESP32-C3-MINI-1U-N4X if procurable on Robu; otherwise -1-H4** (PCB antenna) as approved fallback. Layout will support both (U.FL DNP option).
- **Risk:** **HIGH** procurement — the exact U.FL part was not found; this is blocking ([01 OQ-04](01_Project_Requirement_Analysis.md), [14](14_Design_Readiness_Review.md)).
- *Alternatives rejected:* ESP32-S3-MINI (bigger, more power, dual-core overkill for <3 g), nRF52832 (no Wi-Fi).

## 2. IMU

**Required:** ICM-42688-P (BOM). *Prose says MPU6050 — stale; rejected.*

| Candidate | Robu | RoHS | Package | Notes |
|-----------|------|------|---------|-------|
| **ICM-42688-P** (bare) | ✅ [link](https://robu.in/product/icm-42688-p-tdk-invensense/) | Yes | **LGA-14, 2.5×3×0.91 mm** | High-perf 6-axis, low noise |
| ICM-42688 module (601N1) | ✅ | Yes | breakout | rejected — board, not reflow |
| MPU6050 | ✅ (common) | Yes | QFN-24 4×4 | **NRND/legacy**, higher noise |

- **Power:** ~0.6–0.88 mA running; <5 µA sleep.
- **Interface:** SPI ≤24 MHz **or** I²C ≤1 MHz. Noise density 70 µg/√Hz, gyro 2.8 mdps/√Hz — excellent for flight control.
- **Advantages:** best-in-class noise/stability, SPI low latency, RoHS, **bare LGA on Robu**.
- **Disadvantages:** LGA-14 needs **reflow + stencil** (no hand-solder), tiny — placement/yield risk.
- **Selection decision:** **ICM-42688-P (LGA-14)**. Resolves [01 OQ-02](01_Project_Requirement_Analysis.md).
- **Risk:** Medium (assembly/QFN-LGA yield). *MPU6050 rejected:* legacy, inferior, contradicts BOM.

## 3. Optical / ToF Sensor

**Required:** "Optical sensor", named **VL53L4CD** in prose — short-range (≤1.3 m) high-accuracy ToF; mount **center, facing down**.

| Candidate | Robu | RoHS | Package | Notes |
|-----------|------|------|---------|-------|
| **VL53L4CD** (bare module) | ⚠ as **breakout** [link](https://robu.in/product/smartelex-distance-sensor-1-3-meter-vl53l4cd/) | Yes | optical LGA-12, ~2.5×4.4×1.0 mm | Reflowable bare part to confirm |
| VL53L1X | ✅ (breakouts) | Yes | optical LGA | 4 m range, larger min dist |
| VL53L0X | ✅ | Yes | optical LGA | older, noisier |

- **Power:** avg ~20 mA ranging, VCSEL peak higher; standby µA.
- **Advantages:** 1 mm–1.3 m, ±~7 mm, I²C, integrated VCSEL — ideal low-altitude ground reference.
- **Disadvantages:** **optical aperture** demands a clear window / PCB cutout area at center; **Robu mainly stocks breakouts**, not bare reflow modules — sourcing risk for a custom SMT board.
- **Selection decision:** **VL53L4CD bare module** (preferred) — *if bare part unprocurable on Robu, mount the VL53L4CD **breakout** on the bottom-center as a sub-assembly* (heavier, taller; weight/▼ impact). Confirm [01 OQ-03](01_Project_Requirement_Analysis.md).
- **Risk:** HIGH (bare-part availability + central placement conflict, [09 §3](09_Component_Placement.md)).

## 4. Battery Charger

**Required:** "Battery Charging IC (as required)" for 1S LiPo from USB-C.

| Candidate | Robu | RoHS | Package | Imax | Notes |
|-----------|------|------|---------|------|-------|
| **TP4056** (bare IC) | ✅ [link](https://robu.in/product/tp4056-smd-ic/) | Yes | **SOP-8 (exposed pad)** | 1 A | linear CC/CV 4.2 V, Rprog-set |
| MCP73831 (via module) | ⚠ on SmartElex module | Yes | SOT-23-5 | 500 mA | smaller, no thermal pad, lower I |
| TP4056 charge modules | ✅ many | Yes | board | rejected — module, not IC |

- **Advantages (TP4056):** 1 A, exposed thermal pad (good for 25×25 mm dissipation), Rprog programmable, ubiquitous on Robu, cheap.
- **Disadvantages:** **linear** (heat at 1 A), and **bare IC has NO cell protection** → must add DW01A+8205A (§ below). Soft-start/thermal-reg present.
- **Selection decision:** **TP4056** at **~0.5–0.8 A** charge (thermal-limited) + external protection.
- *MCP73831 rejected:* 500 mA → slow charge (≥2.4 h for 1200 mAh) and no thermal pad. Keep as space-saving alt if charge time relaxes ([04](04_BOM_Selection.md)).
- **Risk:** Medium (thermal at charge; protection BOM additions).

### 4b. Battery Protection (mandatory companion)
| Part | Robu | Function |
|------|------|----------|
| **DW01A** + **8205A (dual N-MOSFET)** | ✅ (common, also as the protection pair inside Robu TP4056 modules) | OV/UV/OC/short-circuit cell protection |
- 8205A ~6 A — **marginal vs motor peak** (R-02); verify against [01 OQ-06](01_Project_Requirement_Analysis.md).

## 5. Fuel Gauge

**Required:** battery % — PDF says "confirm & crosscheck the required IC".

| Candidate | Robu | RoHS | Package | Method | Notes |
|-----------|------|------|---------|--------|-------|
| **MAX17048** | ✅ [link](https://robu.in/product/max17048gt10-analog-devices-battery-fuel-gauge-li-ion-2-5v-to-4-5v-supply-i2c-interface-tdfn-ep-8/) | Yes | **TDFN-8 (2×2)** | ModelGauge (voltage) **no sense-R** | I²C, ALRT, ~3–4 µA hib |
| STC3115 | ✅ [link](https://robu.in/product/stc3115aiqt-stmicroelectronics-battery-fuel-gauge-li-ion-li-pol-2-7v-to-4-2v-supply-i2c-interface-dfn-10/) | Yes | DFN-10 | Coulomb + voltage | needs sense-R |
| MAX17055 | ✅ | Yes | TDFN-10 | Coulomb | needs sense-R |
| ESP32 ADC + divider | n/a (free) | — | — | crude voltage | no IC, lowest accuracy |

- **Selection decision:** **MAX17048** — **no current-sense resistor** (saves area + insertion loss in a high-current path), tiny TDFN, I²C, low-batt ALRT (FR-13).
- **Tradeoff:** voltage-based SoC is **noisy under heavy dynamic motor load** (R-02); coulomb-counters are more accurate but cost a sense-R and board area we don't have. Acceptable for % display + 15 % alert.
- *Alt:* if cost-down needed, **ESP32 ADC battery sense** (resolves [01 OQ-08](01_Project_Requirement_Analysis.md)) — removes a part but loses accuracy/ALRT.
- **Risk:** Low–Medium (SoC accuracy under load).

## 6. LDO (3.3 V)

**Required:** 3.3 V LDO. **Critical:** must work on a **1S LiPo (down to ~3.3–3.4 V)** → **low-dropout mandatory**.

| Candidate | Robu | RoHS | Package | Dropout | Iout | Verdict |
|-----------|------|------|---------|---------|------|---------|
| **ME6211C33M5G-N** | ✅ [link](https://robu.in/product/me6211c33m5g-n-microne-500ma-fixed-3-3v-positive-electrode-6v-sot-23-5-voltage-regulators-linear-low-drop-out-ldo-regulators-rohs/) | Yes | **SOT-23-5** | **~120 mV @100 mA** | 500 mA | **Selected** |
| AMS1117-3.3 | ✅ | Yes | SOT-223 | **~1.1 V** | 1 A | ❌ **rejected** — drops out below ~4.4 V in |
| XC6206-3.3 | ⚠ (3rd-party) | Yes | SOT-23 | ~0.68 V | 200 mA | rejected — low I, higher dropout |

- **Selection decision:** **ME6211C33M5G-N**. Low dropout keeps 3.3 V alive across nearly the whole LiPo curve; SOT-23-5 has EN pin (ties to soft-latch).
- **Tradeoff / risk (R-06):** 500 mA is **marginal** at ESP32-C3 TX peak (~0.35 A) + ToF (~0.02 A) + IMU + fuel-gauge if they coincide. Mitigate with **≥10 µF bulk** at LDO out to ride bursts; if margin insufficient, escalate to a **≥600 mA low-dropout** Robu part. **AMS1117 explicitly rejected** for dropout.

## 7. MOSFET (Motor Driver)

**Required:** 4× AO3400A, "up to 2 motors per".

| Candidate | Robu | RoHS | Package | Vds | Rds(on) | Notes |
|-----------|------|------|---------|-----|---------|-------|
| **AO3400A** | ✅ [link](https://robu.in/product/1-month-warranty-414/) | Yes | **SOT-23** | 30 V | ~30 mΩ@4.5 V; **~50 mΩ@2.5 V** | N-ch logic-level |
| AO3400(XBLW) | ✅ [link](https://robu.in/product/ao3400-xblw-30v-5-8a-34m%CF%894-5v5a-1-4w-700mv250ua-1-n-channel-sot-23-3l-mosfets-rohs/) | Yes | SOT-23 | 30 V | ~34 mΩ@4.5 V | same type, alt brand |
| SL6244 | ✅ | Yes | SOT-23 | 20 V | 30 mΩ | alt |

- **CRITICAL CHECK:** gate is driven by **3.3 V** PWM. AO3400A Vgs(th) ≈ 1.4 V (logic level) → fully usable at 3.3 V, but **Rds(on) must be read at Vgs=2.5 V (~50 mΩ)**, not the 4.5 V datasheet figure. At 50 mΩ and ~1.5 A/motor → ~0.11 W/FET (fine); verify at peak ([05 §4](05_Power_Architecture.md)).
- **Selection decision:** **AO3400A**, **one per motor (4 total), low-side**. "Up to 2 motors per FET" is interpreted as *headroom*, but **independent control needs 1:1** ([01 OQ-05](01_Project_Requirement_Analysis.md), [07 §6](07_Schematic_Design_Plan.md)).
- **Companion:** **flyback Schottky per motor** — **SS14 / B5819W** (✅ Robu) across winding.
- **Risk:** Low for the FET; Medium for thermal/EMI at high PWM current.

## 8. USB-C Connector

**Required:** USB Type-C (charge + program).

| Candidate | Robu | RoHS | Package | Pins | Notes |
|-----------|------|------|---------|------|-------|
| **U262-161N-4BS1735 (XKB)** | ✅ [link](https://robu.in/product/u262-161n-4bs1735-xkb-3a-1-16p-female-40%E2%84%8385%E2%84%83-type-c-smd-usb-connectors-rohs/) | Yes | SMD | **16P** | 3 A, −40…85 °C, robust SMT |
| TYPE-C-31-M-12 (HRO) | ✅ | Yes | SMD | 16P | 5 A alt |
| TYPE-C-31-M-13B (recessed) | ✅ | Yes | SMD | 16P | mid-mount |

- **Selection decision:** **U262-161N-4BS1735** — 16-pin SMD (use 6 functional + shield), 3 A ample for charge, 5.1 kΩ CC resistors for sink.
- **Disadvantages:** SMD-only mid-board mechanical stress → needs **through-hole anchor tabs / strong pads** + edge placement ([09 §5](09_Component_Placement.md)).
- **Risk:** Low (mechanical only).

## 9. Power Switch (Soft On/Off)

**Required:** press-and-hold ON/OFF.

| Approach | Robu parts | Notes |
|----------|-----------|-------|
| **Discrete soft-latch** | tactile SMD button + **AO3401A (P-ch)** [link](https://robu.in/product/ao3401a-umwyoutai-semiconductor-co-ltd-30v-4-2a-50m%CF%8910v-1-4w-400mv-1-piece-p-channel-sot-23-mosfets-rohs/) + AO3400A + R/C | classic latch; MCU "hold" GPIO keeps power, "kill" releases |
| Dedicated load-switch IC | ⚠ limited bare on Robu | fewer parts but availability risk |

- **Selection decision:** **discrete P-FET soft-latch** (button + AO3401A load switch + small N-FET + RC). Button hold → latch on; MCU asserts HOLD; MCU detects long-press → drops HOLD → true off (≈µA). Resolves [01 OQ-10](01_Project_Requirement_Analysis.md), detailed [07 §9](07_Schematic_Design_Plan.md).
- **Risk:** Low (well-known circuit).

## 10. RGB LED

**Required:** WS2812B.

| Candidate | Robu | RoHS | Package | Vdd | Notes |
|-----------|------|------|---------|-----|-------|
| **WS2812B** | ✅ [tag](https://robu.in/product-tag/ws2812b) | Yes | 5050 | **3.5–5.3 V typ** | addressable 1-wire |
| SK6812 / mini 3535 | ⚠ check Robu | Yes | 3535/5050 | down to ~3.3 V variants | smaller, lower-V option |

- **CRITICAL (R-04):** WS2812B **typical Vdd min ~3.5 V** > our **3.3 V** rail and > VSYS at low battery. Color/data integrity may degrade. Bare 5050 reflow part availability on Robu to confirm (mostly modules/strips listed).
- **Selection decision:** **WS2812B per spec, powered from VSYS** (not 3.3 V) to maximize headroom, with the **known low-batt risk logged**. **Recommend client approve SK6812 / 3.3 V-capable variant** ([01 OQ-09](01_Project_Requirement_Analysis.md)). Data line from 3.3 V GPIO is within VIH for VSYS≈3.7 V.
- **Risk:** Medium (under-voltage behavior at low battery).

## 11. Antenna (2.4 GHz IPEX/U.FL)

**Required:** 2.4 GHz IPEX/U.FL antenna for extended range.

| Item | Robu | RoHS | Notes |
|------|------|------|-------|
| **U.FL-R-SMT(01)** board connector | ✅ [link](https://robu.in/product/u-fl-r-smt01-hrshirose-1-male-pin-ipex-board-side-1-25mm-40%E2%84%8390%E2%84%83-6ghz-50%CF%89-2mm-smd-coaxial-connectors-rf-rohs/) | Yes | Hirose, 6 GHz, 50 Ω, SMD |
| **2.4 GHz IPEX antenna** | ✅ [category](https://robu.in/product-category/electronic-components/antenna/2-4ghz-antennas/) | Yes | IPEX/MHF1, ~2–3 dBi |
| U.FL/IPEX/MHF1 RF connector (generic) | ✅ | Yes | alt connector |

- **Selection decision:** **U.FL-R-SMT(01)** on board + a **2.4 GHz IPEX flex/dipole antenna** from Robu's 2.4 GHz category. *Only needed if the **-1U** ESP32 variant is used.*
- **Disadvantages:** connector + pigtail + antenna add **~0.4–0.8 g** (R-05) and height → tension with <3 g and the hovering use-case. PCB antenna (-1-H4) is lighter but lower gain/no diversity.
- **Risk:** Medium (weight + RF performance vs PCB antenna; tied to [01 OQ-04](01_Project_Requirement_Analysis.md)).

## 12. Motors (cross-check)

**Required:** 4× N20 coreless DC; crosscheck 8520 / 0615.

| Candidate | Robu | Notes |
|-----------|------|-------|
| **8520 coreless** (3.7 V, ~39 kRPM) | ✅ [link](https://robu.in/product/8520-magnetic-micro-coreless-motor-for-micro-quadcopters-2xcw-2xccw/) | classic nano-drone motor, CW/CCW pairs |
| **615 (0615) coreless** (3.7 V, ~60 kRPM) | ✅ | smaller, higher RPM/lower torque |
| N20 gear motor | ✅ | geared, heavier — **not** for hovering |

- **Note:** these are *purchased separately / off-board*; they define the **current budget** ([05](05_Power_Architecture.md)) and motor-pad copper, not PCB footprint. "N20 coreless" in the BOM is a category mislabel — the 8520/0615 are the real candidates ([01 A-12](01_Project_Requirement_Analysis.md)). **Stall current per motor (≈1.5–2.5 A) is the key unknown — [01 OQ-06](01_Project_Requirement_Analysis.md).**

---

## 13. Research summary & flags

| Block | Selected (Robu) | Avail. | Top risk |
|-------|-----------------|:-----:|----------|
| MCU | ESP32-C3-MINI-1U-N4X / **-1-H4 fallback** | ⚠ | -1U variant not confirmed |
| IMU | ICM-42688-P (LGA-14) | ✅ | LGA assembly yield |
| ToF | VL53L4CD | ⚠ | bare vs breakout + center placement |
| Charger | TP4056 (+DW01A/8205A) | ✅ | thermal + protection BOM |
| Fuel gauge | MAX17048 | ✅ | SoC accuracy under load |
| LDO | ME6211-3.3 | ✅ | 500 mA marginal |
| MOSFET | AO3400A ×4 (+Schottky) | ✅ | Rds@3.3 Vgs, thermal |
| USB-C | U262-161N-4BS1735 | ✅ | SMD mechanical |
| Power sw | discrete latch (AO3401A) | ✅ | — |
| RGB | WS2812B | ✅ | <3.5 V under-volt |
| Antenna | U.FL-R-SMT(01) + IPEX | ✅ | weight + tied to MCU variant |
| Motors | 8520 / 0615 coreless | ✅ | stall current unknown |

➡ Full per-line BOM with costs, footprints, and reject rationale: **[04_BOM_Selection.md](04_BOM_Selection.md)**.

### Sources (verified 7 June 2026)
- [ESP32-C3-MINI-1-H4](https://robu.in/product/espressif-esp32-c3-mini-1-h4-module/) · [ICM-42688-P](https://robu.in/product/icm-42688-p-tdk-invensense/) · [VL53L4CD](https://robu.in/product/smartelex-distance-sensor-1-3-meter-vl53l4cd/) · [TP4056 IC](https://robu.in/product/tp4056-smd-ic/) · [MAX17048](https://robu.in/product/max17048gt10-analog-devices-battery-fuel-gauge-li-ion-2-5v-to-4-5v-supply-i2c-interface-tdfn-ep-8/) · [STC3115](https://robu.in/product/stc3115aiqt-stmicroelectronics-battery-fuel-gauge-li-ion-li-pol-2-7v-to-4-2v-supply-i2c-interface-dfn-10/)
- [ME6211-3.3](https://robu.in/product/me6211c33m5g-n-microne-500ma-fixed-3-3v-positive-electrode-6v-sot-23-5-voltage-regulators-linear-low-drop-out-ldo-regulators-rohs/) · [AO3400A](https://robu.in/product/1-month-warranty-414/) · [AO3400(XBLW)](https://robu.in/product/ao3400-xblw-30v-5-8a-34m%CF%894-5v5a-1-4w-700mv250ua-1-n-channel-sot-23-3l-mosfets-rohs/) · [AO3401A P-ch](https://robu.in/product/ao3401a-umwyoutai-semiconductor-co-ltd-30v-4-2a-50m%CF%8910v-1-4w-400mv-1-piece-p-channel-sot-23-mosfets-rohs/)
- [USB-C U262-161N](https://robu.in/product/u262-161n-4bs1735-xkb-3a-1-16p-female-40%E2%84%8385%E2%84%83-type-c-smd-usb-connectors-rohs/) · [U.FL-R-SMT(01)](https://robu.in/product/u-fl-r-smt01-hrshirose-1-male-pin-ipex-board-side-1-25mm-40%E2%84%8390%E2%84%83-6ghz-50%CF%89-2mm-smd-coaxial-connectors-rf-rohs/) · [2.4 GHz antennas](https://robu.in/product-category/electronic-components/antenna/2-4ghz-antennas/) · [WS2812B](https://robu.in/product-tag/ws2812b) · [8520 motor](https://robu.in/product/8520-magnetic-micro-coreless-motor-for-micro-quadcopters-2xcw-2xccw/)
