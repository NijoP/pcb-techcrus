# 05 — Power Architecture & Analysis

**Project:** Techcrus "Light Dome" · 7 June 2026 · **Updated 9 June 2026 (client call)**

> **🔄 9 Jun 2026 update:** battery **≤1800 mAh** (was 1200); **+PMW3901 optical-flow** (~8 mA) on the 3.3 V rail; **each motor channel drives up to 2 motors (≤8)** so VSYS/FET copper sized for two motors' current; call gives **aggregate ≈ 6 A typ / ~10 A peak**; power switch is a **true whole-board master latch**. Charge-time and runtime figures below recomputed for 1800 mAh.
**Cross-refs:** [02 Architecture](02_System_Architecture.md) · [03 Components](03_Component_Research.md) · [04 BOM](04_BOM_Selection.md) · [07 Schematic Plan](07_Schematic_Design_Plan.md) · [10 Routing](10_Routing_Guide.md) · [13 Risk](13_Project_Risk_Report.md)

> **All current/thermal/life figures below are engineering estimates** built on assumptions in [01 §13–14](01_Project_Requirement_Analysis.md). The dominant unknown is **motor current** ([01 OQ-06](01_Project_Requirement_Analysis.md)); numbers are bracketed and must be re-run once the client confirms motor stall/hover current and battery C-rating.

---

## 1. Battery Analysis

| Parameter | Value | Note |
|-----------|-------|------|
| Chemistry / config | LiPo, **1S** | 3.0 V (cut) – 3.7 V (nom) – 4.2 V (full) |
| Capacity | **up to 1800 mAh** | per client brief (9 Jun 2026; was 1200) |
| Required discharge | **≥6–8C** (≈11–14 A capability at 1800 mAh) | to source ~10 A motor peaks without sag (R-02) |
| Typical hobby 1800 mAh | often 5–10C | **⚠ confirm cell delivers the peak (A-14)** |
| Mass | ~25–30 g (at 1800 mAh) | excluded from <3 g electronics target ([01 A-11](01_Project_Requirement_Analysis.md)) |
| Envelope | ~35×20×7 mm typ (larger at 1800 mAh) | **comparable to the 32 mm PCB footprint** — mechanical note |

**Finding PA-1 (updated):** Battery C-rating is a *gating* spec. The larger **1800 mAh** cell eases the C requirement (≥6–8C reaches the ~10 A peak vs ≥10C at 1200 mAh) but adds **mass and envelope**. Call gives **aggregate motor current ≈ 6 A typ / ~10 A peak** (A-14); **specify a high-C 1S 1800 mAh cell** and confirm per-motor stall + C-rating via [01 OQ-06](01_Project_Requirement_Analysis.md).

## 2. Power Tree

```mermaid
flowchart TD
    VBUS[USB-C VBUS 5V / up to 3A] -->|charge path| TP[TP4056 linear CC/CV 4.2V]
    TP --> VBAT[VBAT]
    CELL[(1S LiPo ≤1800mAh high-C)] --- PROT[DW01A + 8205A] --- VBAT
    VBAT --> LATCH[Whole-board master latch P-FET]
    VBUS -->|power-path OR| LATCH
    LATCH --> VSYS[[VSYS rail 3.0-4.2V]]
    VSYS --> LDO[ME6211 3.3V LDO]
    VSYS --> MOT[Motor rail → 4x AO3400A → up to 8 motors]
    VSYS --> WS[WS2812B light dome]
    LDO --> V33[[3.3V rail]]
    V33 --> ESP[ESP32-C3-MINI]
    V33 --> IMU[ICM-42688-P]
    V33 --> OF[PMW3901 optical-flow]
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
| 3.3 V | LDO | 3.3 V | 3.27–3.33 V | MCU, IMU, **PMW3901**, ToF, fuel gauge | quiet rail |

## 4. Current Budget

### 4a. 3.3 V (logic) rail — sized by the LDO
| Load | Typ (mA) | Peak (mA) |
|------|---------:|----------:|
| ESP32-C3 (RX/idle) | 80 | — |
| ESP32-C3 Wi-Fi **TX peak** | — | 350 |
| ICM-42688-P | 0.7 | 1 |
| **PMW3901 optical-flow** | 8 | 9 |
| VL53L4CD (ranging) | 20 | 40 (VCSEL pulse) |
| MAX17048 | 0.02 | 0.05 |
| **3.3 V total** | **~109** | **~400** |

> **LDO check (R-06, updated):** ME6211 rated **500 mA** → headroom only **~100 mA** at TX+ToF+optical-flow coincidence (PMW3901 adds ~8 mA). **Mitigation:** ≥10 µF bulk + 1 µF + 100 nF at LDO out to supply the short TX bursts from charge; firmware can defer ToF ranging during Wi-Fi TX. If bench testing shows droop, escalate to a ≥600 mA low-dropout Robu LDO. **Action carried to [12](12_Validation_Test_Plan.md) (power test).**

### 4b. VSYS (power) rail — motors dominate
| Load | Idle (A) | Hover/active (A) | Peak/stall (A) |
|------|---------:|-----------------:|---------------:|
| Motors (4 channels, **up to 2 motors each → ≤8**) | 0 | **3.2–4.8** | **~6 typ – ~10 ceiling** |
| WS2812B (light dome) | 0.01 | 0.02 | 0.06 |
| LDO input (→logic) | 0.11 | 0.11 | 0.4 |
| **VSYS total** | **~0.12** | **~3.4–4.9** | **~6.5–10.5** |

*(Per-motor 0.8–1.2 A hover, 1.5–2.5 A stall; **each channel carries up to 2 motors**, so per-channel current can double. Call confirms aggregate **≈ 6 A typ / ~10 A peak ceiling** (A-14) — per-motor stall still pending [01 OQ-06](01_Project_Requirement_Analysis.md).)*

### MOSFET dissipation (per channel FET)
P = I²·Rds(on)@Vgs=2.5 V (~50 mΩ). With **2 motors per channel**, channel current can reach ~4–5 A: at 4 A → **0.80 W**, at 5 A → **1.25 W** in a single SOT-23 — **too hot** (θJA ~250 °C/W). **Mitigation:** copper-pour heatsink + thermal vias keep θJA lower, but if a single AO3400A exceeds its derating at the 2-motor peak, **parallel two FETs per channel** or choose a lower-Rds logic-level FET. At 1 motor/channel (~2–2.5 A) a single FET is fine (0.20–0.31 W). Conduction + switching loss budgeted in [10](10_Routing_Guide.md) copper sizing.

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
- **Recommend 0.5–0.6 A** (Rprog ≈ 2–2.4 kΩ) to cap self-heat on the compact board.
- **Charge time (1800 mAh):** at 0.58 A ≈ **3.5–4 h** (CC+CV). At 1 A ≈ **2–2.5 h** but hotter. (Larger cell → longer charge; consider whether the proto needs faster charge, trading thermal.)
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
- **Whole-board master latch (client must-have, 9 Jun 2026):** the latch sits **after the battery/USB OR-node and feeds ALL loads**, so pressing OFF removes power from the **entire PCB even when the battery is connected** (true ≈µA off, not MCU deep-sleep). [OQ-10 resolved] — see [07 §9](07_Schematic_Design_Plan.md).

## 12. Battery Life Estimation
| Scenario | Load | Runtime (1800 mAh, ~85 % usable) |
|----------|------|-----------------------------------|
| Active hover | ~4 A | **~20–23 min** |
| Aggressive | ~6 A | ~14–15 min |
| Idle (logic only, BLE) | ~0.11 A | ~13–14 h |
| Deep sleep | <0.1 mA | months |
| OFF (master latch) | <20 µA | shelf-life limited |
- **Finding PA-4 (updated):** The larger **1800 mAh** cell lifts active runtime to **~15–23 min** (was ~10–15 min at 1200 mAh) at the cost of mass/envelope — still inherent to high-thrust coreless motors. Set app/UX accordingly; low-batt alert at 15 % (FR-13) gives ~2–3 min reserve.

---

### Power gate
Power architecture is **sound but bracketed by motor-current and battery-C unknowns** (PA-1/PA-2). Blocking items: [01 OQ-06](01_Project_Requirement_Analysis.md) (motor I + C-rating), OQ-07 (connector). LDO headroom (R-06) and thermal (PA-3) are **verify-on-bench** items in [12](12_Validation_Test_Plan.md). Carried to [14](14_Design_Readiness_Review.md).
