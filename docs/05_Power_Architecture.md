# 05 — Power Architecture & Analysis

**Project:** Techcrus "Light Dome" · 7 June 2026
**Cross-refs:** [02 Architecture](02_System_Architecture.md) · [03 Components](03_Component_Research.md) · [04 BOM](04_BOM_Selection.md) · [07 Schematic Plan](07_Schematic_Design_Plan.md) · [10 Routing](10_Routing_Guide.md) · [13 Risk](13_Project_Risk_Report.md)

> **All current/thermal/life figures below are engineering estimates** built on assumptions in [01 §13–14](01_Project_Requirement_Analysis.md). The dominant unknown is **motor current** ([01 OQ-06](01_Project_Requirement_Analysis.md)); numbers are bracketed and must be re-run once the client confirms motor stall/hover current and battery C-rating.

---

## 1. Battery Analysis

| Parameter | Value | Note |
|-----------|-------|------|
| Chemistry / config | LiPo, **1S** | 3.0 V (cut) – 3.7 V (nom) – 4.2 V (full) |
| Capacity | **1200 mAh** | per spec |
| Required discharge | **≥10–15C** (≈12–18 A capability) | to source motor peaks without sag (R-02) |
| Typical hobby 1200 mAh | often 5–10C only | **⚠ standard cell may not deliver peaks** |
| Mass | ~20–25 g | excluded from <3 g electronics target ([01 A-11](01_Project_Requirement_Analysis.md)) |
| Envelope | ~30×20×6 mm typ | **larger than the 25×25 mm PCB** — mechanical note |

**Finding PA-1:** Battery C-rating is a *gating* spec. A 1S 1200 mAh at only 5C = 6 A continuous; motor peaks of 6–8 A would sag the rail, brown out logic, and corrupt SoC. **Specify a high-C 1S cell** and confirm via [01 OQ-06](01_Project_Requirement_Analysis.md).

## 2. Power Tree

```mermaid
flowchart TD
    VBUS[USB-C VBUS 5V / up to 3A] -->|charge path| TP[TP4056 linear CC/CV 4.2V]
    TP --> VBAT[VBAT]
    CELL[(1S LiPo 1200mAh high-C)] --- PROT[DW01A + 8205A] --- VBAT
    VBAT --> LATCH[Soft-latch P-FET load switch]
    VBUS -->|power-path OR| LATCH
    LATCH --> VSYS[[VSYS rail 3.0-4.2V]]
    VSYS --> LDO[ME6211 3.3V LDO]
    VSYS --> MOT[Motor rail → 4x AO3400A → motors]
    VSYS --> WS[WS2812B]
    LDO --> V33[[3.3V rail]]
    V33 --> ESP[ESP32-C3-MINI]
    V33 --> IMU[ICM-42688-P]
    V33 --> TOF[VL53L4CD]
    V33 --> FG[MAX17048]
    SENSE[VBAT sense] --- FG
```

**Two-rail rationale:** motors (noisy, 0.1–8 A) on **VSYS**; quiet logic on **3.3 V**. The LDO isolates RF/sensors from motor switching noise — essential for clean IMU/ToF and RF.

## 3. Voltage Rails

| Rail | Source | Nominal | Range | Loads | Notes |
|------|--------|---------|-------|-------|-------|
| VBUS | USB-C | 5.0 V | 4.5–5.5 V | TP4056, power-path | ESD + bulk |
| VBAT | cell | 3.7 V | 3.0–4.2 V | protection, fuel gauge sense | |
| VSYS | latch | 3.7 V | 3.0–4.2 V | motors, WS2812B, LDO in | high-current plane |
| 3.3 V | LDO | 3.3 V | 3.27–3.33 V | MCU, IMU, ToF, fuel gauge | quiet rail |

## 4. Current Budget

### 4a. 3.3 V (logic) rail — sized by the LDO
| Load | Typ (mA) | Peak (mA) |
|------|---------:|----------:|
| ESP32-C3 (RX/idle) | 80 | — |
| ESP32-C3 Wi-Fi **TX peak** | — | 350 |
| ICM-42688-P | 0.7 | 1 |
| VL53L4CD (ranging) | 20 | 40 (VCSEL pulse) |
| MAX17048 | 0.02 | 0.05 |
| **3.3 V total** | **~100** | **~390** |

> **LDO check (R-06):** ME6211 rated **500 mA** → headroom only **~110 mA** at TX+ToF coincidence. **Mitigation:** ≥10 µF bulk + 1 µF + 100 nF at LDO out to supply the short TX bursts from charge; firmware can defer ToF ranging during Wi-Fi TX. If bench testing shows droop, escalate to a ≥600 mA low-dropout Robu LDO. **Action carried to [12](12_Validation_Test_Plan.md) (power test).**

### 4b. VSYS (power) rail — motors dominate
| Load | Idle (A) | Hover/active (A) | Peak/stall (A) |
|------|---------:|-----------------:|---------------:|
| 4× coreless motors | 0 | **3.2–4.8** | **6–10** |
| WS2812B | 0.01 | 0.02 | 0.06 |
| LDO input (→logic) | 0.1 | 0.1 | 0.4 |
| **VSYS total** | **~0.11** | **~3.4–4.9** | **~6.5–10.5** |

*(Per-motor 0.8–1.2 A hover, 1.5–2.5 A stall — **estimates pending [01 OQ-06](01_Project_Requirement_Analysis.md)**.)*

### MOSFET dissipation (per FET)
P = I²·Rds(on)@Vgs=2.5 V (~50 mΩ). At 2 A → **0.20 W**; at 2.5 A → **0.31 W**. SOT-23 θJA ~250 °C/W → ~50–78 °C rise → **acceptable with copper pour**, marginal if stall sustained. Conduction + switching loss budgeted in [10](10_Routing_Guide.md) copper sizing.

## 5. Worst-Case Current
- **Instantaneous VSYS peak:** ~**10.5 A** (4 motors stall + TX + LED). Trace/plane/protection-FET/connector must survive this transient ([10 §5](10_Routing_Guide.md)).
- **USB-C source:** limited to **3 A** (CC = default/5.1 k) → **cannot run motors from USB**; motors are battery-only. Charging continues while idle.

## 6. Sleep Current
| Mode | Estimate |
|------|----------|
| Deep sleep (ESP32 5 µA + FG 3 µA + LDO Iq 50 µA + protection + leak) | **< 100 µA** |
| **OFF (soft-latch open)** | **< 20 µA** (only latch + protection quiescent) |
- Target supports months of shelf standby in OFF; verify [12](12_Validation_Test_Plan.md).

## 7. Peak Current handling summary
| Element | Rating needed | Selected | Margin |
|---------|---------------|----------|--------|
| Protection FET (8205A) | ≥10 A pulse | ~6 A cont. | **⚠ thin** (R-02) → verify or upsize |
| Each AO3400A | ≥2.5 A | 5.8 A | OK |
| VSYS plane | 10 A transient | copper plane + vias | design in [10](10_Routing_Guide.md) |
| Battery connector | ≥10 A | JST-PH ~2–3 A?! | **⚠ JST-PH may be under-rated** → solder pads or higher-current connector |

**Finding PA-2:** Standard **JST-PH (2 A)** is **inadequate** for 8–10 A peaks. Recommend **direct solder tabs** or a higher-current micro connector. Confirm with [01 OQ-07](01_Project_Requirement_Analysis.md).

## 8. Charging Analysis
- TP4056 CC/CV, **Ichg = Rprog** (Vprog 1.2 V, Ichg≈1200/Rprog): 2 kΩ→0.58 A, 1.2 kΩ→1 A.
- **Recommend 0.5–0.6 A** (Rprog ≈ 2–2.4 kΩ) to cap self-heat on 25×25 mm.
- **Charge time:** 1200 mAh at 0.58 A ≈ **2.5–3 h** (CC+CV). At 1 A ≈ 1.5 h but hotter.
- Charge **while system idle** OK (power-path); **avoid charging during motor use** (USB 3 A << motor draw).
- **STAT pin → GPIO** for charge state to app (FR-11), or infer via fuel gauge.

## 9. Thermal Analysis
| Source | Worst-case P | Mitigation |
|--------|-------------:|------------|
| TP4056 @1 A | (5−3.7)×1 = **1.3 W** | run 0.5 A → 0.65 W; exposed-pad + thermal vias to inner plane |
| TP4056 @0.5 A | **0.65 W** | acceptable with pad pour |
| LDO @ full batt + TX | (4.2−3.3)×0.35 = **0.32 W** | SOT-23-5 ~80 °C rise worst case → keep TX bursty; copper |
| 4× AO3400A | ~0.8–1.2 W total | spread FETs, copper pour, thermal vias |
| ESP32 RF | self-managed | module ground pad to plane |
| WS2812B | ≤0.2 W | low duty |
- **No forced airflow when static** → conduction into copper planes is the only path. **Thermal vias under TP4056, LDO, MOSFETs; inner copper as heatspreader** ([08 §4](08_PCB_Design_Plan.md), [10](10_Routing_Guide.md)).
- **Touch-safe (NFR-06):** at 0.5 A charge + idle, surface rise modest; **hover use is short-duration** so motor FET heat is transient.

**Finding PA-3:** With no airflow, the **TP4056 charge current must be limited (≤0.6 A)** and **LDO worst-case (full battery + sustained TX) is the hottest small part** — both need copper pour + thermal vias. Validate with thermal camera in [12 §7](12_Validation_Test_Plan.md).

## 10. Protection Circuits
| Protection | Device | Covers |
|------------|--------|--------|
| Cell OV/UV/OC/short | **DW01A + 8205A** | LiPo safety (mandatory; bare TP4056 has none) |
| Charge OV / thermal | TP4056 internal | 4.2 V CV, thermal reg, soft-start |
| USB ESD | TVS array on D+/D−, VBUS | hot-plug/handling |
| Reverse-batt | protection FET + layout / series Schottky option | mis-insertion |
| Motor flyback | 4× Schottky | inductive clamp |
| Rail decoupling | 100 nF/1 µF/10 µF/22 µF | transient + RF |
| Optional NTC | TP4056 TEMP | charge temp cutoff (recommended for LiPo safety) |

## 11. Power Sequencing
```mermaid
sequenceDiagram
    participant B as Button(hold 2s)
    participant L as Soft-latch
    participant V as VSYS
    participant R as LDO 3.3V
    participant M as MCU
    B->>L: hold ≥2s
    L->>V: VSYS on
    V->>R: LDO enabled (EN tied to latch)
    R->>M: 3.3V stable → MCU boot
    M->>L: assert HOLD (keep latch)
    M->>M: init sensors (motors gated OFF by gate pulldowns)
    Note over M: motors only armed after self-test
    B->>M: long-press → MCU stops motors, saves state
    M->>L: release HOLD → VSYS off
```
- **Boot-safe motors:** gate **pulldowns (100 kΩ)** guarantee MOSFETs OFF during rail ramp/boot — no motor twitch at power-on.
- **LDO EN** tied to latch so 3.3 V tracks VSYS; MCU takes over HOLD within boot.

## 12. Battery Life Estimation
| Scenario | Load | Runtime (1200 mAh, ~85 % usable) |
|----------|------|-----------------------------------|
| Active hover | ~4 A | **~13–15 min** |
| Aggressive | ~6 A | ~9–10 min |
| Idle (logic only, BLE) | ~0.1 A | ~9–10 h |
| Deep sleep | <0.1 mA | months |
| OFF | <20 µA | shelf-life limited |
- **Finding PA-4:** Active runtime is **~10–15 min** — inherent to high-thrust coreless motors on 1200 mAh; matches nano-drone expectations. Set app/UX accordingly; low-batt alert at 15 % (FR-13) gives ~2 min reserve.

---

### Power gate
Power architecture is **sound but bracketed by motor-current and battery-C unknowns** (PA-1/PA-2). Blocking items: [01 OQ-06](01_Project_Requirement_Analysis.md) (motor I + C-rating), OQ-07 (connector). LDO headroom (R-06) and thermal (PA-3) are **verify-on-bench** items in [12](12_Validation_Test_Plan.md). Carried to [14](14_Design_Readiness_Review.md).
