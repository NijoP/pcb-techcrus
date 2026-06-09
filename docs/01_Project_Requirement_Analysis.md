# 01 — Project Requirement Analysis

**Project:** Techcrus "Light Dome" — Compact Motorized / Stabilized Illuminated Sphere
**Client:** Techcrus Labs Enterprises Pvt Ltd (Joel Thomson)
**Source document:** `Prototype PCB Requirement.pdf` (dated 3 June 2026)
**Additional client inputs (added 9 June 2026):** client call `detials/joyal_call.wav` → [`transcription.md`](../detials/transcription.md) / [`transcription_roadout.md`](../detials/transcription_roadout.md); WhatsApp brief `detials/chat screen shot.jpeg`; hand sketch `detials/free hand sketch.jpeg`.
**This document date:** 7 June 2026 · **Updated:** 9 June 2026 (client call/brief/sketch)
**Author role:** Principal Hardware Architect (pre-schematic engineering study)
**Sourcing constraint:** All components sourced **exclusively from Robu.in** (LCSC / Mouser / Digikey / Arrow / Farnell explicitly prohibited).

> **🔄 9 June 2026 update (client call + brief + sketch).** Key changes folded into this doc: product purpose **confirmed** ("to jump" → hover/jump-stabilized sphere); optical sensing is now **PMW3901 optical-flow (exact bottom-center) + VL53L4CD ToF (adjacent)**, both down-facing; battery **1S LiPo up to 1800 mAh**; motor driver = **4 channels, each splittable to 2 motors (≤8 total), ~6 A typ / ~10 A peak**; **ESP32-C3-MINI-1U-N4X confirmed** by client; **power button is a true whole-board latch** (cuts the PCB even with the battery connected); illuminated **light dome at the top**; **size is the #1 constraint** but a slightly larger board is acceptable for the prototype. See the consolidated list in **§16**.

> **Document set cross-reference:**
> [01 Requirements](01_Project_Requirement_Analysis.md) · [02 Architecture](02_System_Architecture.md) · [03 Component Research](03_Component_Research.md) · [04 BOM](04_BOM_Selection.md) · [05 Power](05_Power_Architecture.md) · [06 RF](06_RF_Design_Guide.md) · [07 Schematic Plan](07_Schematic_Design_Plan.md) · [08 PCB Plan](08_PCB_Design_Plan.md) · [09 Placement](09_Component_Placement.md) · [10 Routing](10_Routing_Guide.md) · [11 Manufacturing](11_Manufacturing_Guide.md) · [12 Validation](12_Validation_Test_Plan.md) · [13 Risk](13_Project_Risk_Report.md) · [14 Readiness](14_Design_Readiness_Review.md)

---

## 0. Governing Engineering Interpretation (READ FIRST)

The requirement document does not state the product's purpose explicitly, but the component set is unambiguous to a hardware architect:

- 4× **coreless DC motors** (8520 / 0615 class — these are *micro-drone propeller motors*)
- **ICM-42688-P** — a low-noise, high-stability 6-axis IMU used in flight controllers
- A **downward-facing optical sensor at the PCB center** (**optical-flow at the exact centre + ToF adjacent**, per the 9 Jun client call) — classic **position/altitude-hold** sensor placement
- **<3 g electronics weight**, **25×25 mm target** (proto built at **~32 mm**, NFR-01), **1S LiPo** — nano-drone mass/size class
- Motor layout "**1 in base, 3 on sides (Sphere Form Factor)**"

**Conclusion:** Electrically and mechanically this is a **nano-drone-class, thrust-stabilized / hovering illuminated sphere** ("Light Dome"). The downward ToF gives ground/height reference, the IMU gives attitude, and the 4 motors provide thrust/stabilization. **All design decisions in this package assume this interpretation.** This is logged as **[A-01]** in §13.

> **✅ CONFIRMED (client call, 9 June 2026).** The client explicitly describes the device "jumping" and self-stabilising with a downward sensor — confirming the hover/jump interpretation. **[OQ-01] is resolved.** The call also clarified the down-facing sensing is **optical-flow (PMW3901) at the exact bottom-centre _plus_ a ToF (VL53L4CD)** for ground distance — so attitude/position now uses **IMU + optical-flow + ToF** fusion. The body is built from rotating "slices" (1 top, 3 sides, 1 bottom) driven by the motors; **the top carries no motor — it is an illuminated dome**, and the **lower portion is transparent** to show the internal mechanism.

This interpretation is what makes the brutal size/weight targets *coherent*; if the product is instead a *static* desk light, several constraints (high-C battery, 4 independent PWM channels, IMU grade) are over-specified and cost can drop materially.

---

## 1. Functional Requirements

| ID | Requirement | Source | Priority |
|----|-------------|--------|----------|
| FR-01 | System powered from either USB-C (5 V) **or** 1S LiPo battery, with seamless source selection (power-path) | PDF System Logic | Must |
| FR-02 | Onboard charging of the 1S LiPo from USB-C | PDF | Must |
| FR-03 | USB-C doubles as the **programming / serial interface** to Arduino IDE (USB-Serial to ESP32-C3) | PDF User-Flow | Must |
| FR-04 | **Soft power control**: press-and-hold ~2 s to turn ON; press-and-hold to turn OFF. **The button is a true whole-board master latch — it powers the entire PCB on/off even when the battery is connected** (client "must-have", call 9 Jun 2026) | PDF + call | Must |
| FR-05 | MCU (ESP32-C3) initializes sensors and brings up Wi-Fi + BLE concurrently | PDF | Must |
| FR-06 | Continuous 6-axis orientation/motion sensing (IMU) feeding the control loop | PDF | Must |
| FR-07 | **Downward optical-flow sensing (PMW3901) at the exact board center, facing down** (lateral X/Y position hold) — per client brief "optical flow sensor at exact centre of bottom of PCB" | PDF + brief/call | Must |
| FR-07b | Downward **distance/altitude** measurement from ground (**VL53L4CD ToF**), mounted **adjacent to centre, facing down** (the optical-flow sensor takes the exact centre) | PDF + call | Must |
| FR-08 | Control algorithm computes corrective actuation from IMU + ToF | PDF | Must |
| FR-09 | Drive **4 independent motor channels** via MOSFETs (PWM speed control); **each channel sized to drive up to 2 paralleled motors → up to 8 motors total** ("4 drivers with potential 2 each splitting", brief/call) | PDF + brief/call | Must |
| FR-10 | **BLE auto-connect** on power-up; **Wi-Fi** connected on-demand from the mobile app | PDF User-Flow | Must |
| FR-11 | Telemetry over BLE/Wi-Fi: battery %, charging state, device status, controls | PDF | Must |
| FR-12 | OTA firmware update over wireless link | PDF | Should |
| FR-13 | **Battery state-of-charge** reporting to app; **low-battery alert at <15 %** | PDF User-Flow | Must |
| FR-14 | One-time **calibration** routine (IMU stable-state + ToF ground distance) triggered from app | PDF User-Flow | Must |
| FR-15 | Power-on **self-test**: motor/MOSFET check, sensor presence check | PDF User-Flow | Should |
| FR-16 | **RGB status indication** (WS2812B) for device/charge/connection state, **as the illuminated light at the top dome** (no motor at top). Client mentioned **two light outputs** — LED count/zones TBC ([OQ-13]) | PDF + call | Must |
| FR-17 | **All external pins broken out** to test/expansion headers for modular bring-up | PDF (twice) | Must |
| FR-18 | Extended 2.4 GHz range via external IPEX/U.FL antenna (simultaneous Wi-Fi + BLE) | PDF | Must |

## 2. Non-Functional Requirements

| ID | Requirement | Target | Priority |
|----|-------------|--------|----------|
| NFR-01 | PCB outline | **Prototype: 32 × 32 mm (expandable to 35 × 35 mm).** 25 × 25 mm is **infeasible** with the full feature set ([16](16_Engineering_Constraints_Verdict.md) C-1) and is reframed as the **Rev-B cost-down target** once the architecture is proven. Client granted the relief ("it's okay if it goes a little further… it's a proto"); the size constraint remains the #1 *Rev-B* priority. | Must (proto = 32 mm) |
| NFR-02 | Electronics weight (excl. battery) | **< 3 g** | Must |
| NFR-03 | Architecture | **Single board** | Must |
| NFR-04 | Power | Battery operation + USB-C charge & program | Must |
| NFR-05 | Integration | Compact, modular | Must |
| NFR-06 | Thermal | "Optimized for efficiency and heat management" — no hotspot > safe junction; surface touch-safe | Must |
| NFR-07 | Maintainability | **Passives replaceable by medium-sized SMD** → **0603** minimum body size for all passives | Must |
| NFR-08 | Testability | Full I/O fan-out; optical-sensor functional test possible | Must |
| NFR-09 | Compliance | All parts **RoHS**, **active** lifecycle, production-suitable, **Robu.in-sourced only** | Must |
| NFR-10 | RF | Concurrent Wi-Fi + BLE on 2.4 GHz with external antenna | Must |
| NFR-11 | Schedule | 5 days design + 7 days logistics + 2 days testing | Must (see §13 risk) |

> **NFR-07 design rule:** "medium-sized SMD" is interpreted as **0603 (1608 metric)** as the standard passive footprint — hand-rework-friendly and comfortable on the 32 mm proto board. **0402 is prohibited** for replaceable passives. This is a hard placement/area constraint flowing into [08](08_PCB_Design_Plan.md) and [09](09_Component_Placement.md).

---

## 3. User Workflow

```mermaid
flowchart TD
    A[User plugs USB-C] --> B{Connected to PC?}
    B -- Yes --> C[USB enumerates as USB-Serial → Arduino IDE: flash/debug]
    B -- charger only --> D[Battery charges; RGB shows charge state]
    C --> E[Attach IPEX antenna]
    D --> E
    E --> F[Press & hold power 2 s → device ON]
    F --> G[IMU streams attitude to MCU]
    G --> H{Device stable?}
    H -- No --> G
    H -- Yes --> I[User starts one-time calibration in app]
    I --> J[ToF calibrates ground distance]
    J --> K[Motor/MOSFET self-check]
    K --> L[BLE auto-connects]
    L --> M[User connects Wi-Fi via app]
    M --> N[App shows telemetry: battery %, charge, status, controls]
    N --> O[User controls Light Dome via 4 motors]
    O --> P{Battery < 15%?}
    P -- Yes --> Q[App low-battery alert]
    P -- No --> O
    O --> R[Press & hold power → device OFF]
```

## 4. System Workflow (firmware/hardware state machine)

```mermaid
stateDiagram-v2
    [*] --> OFF
    OFF --> BOOT: hold power 2 s (soft-latch ON)
    BOOT --> SELFTEST: clocks, rails, peripheral probe
    SELFTEST --> FAULT: sensor/MOSFET fail
    SELFTEST --> IDLE: all pass
    IDLE --> CALIB: app command (one-time)
    CALIB --> IDLE: calibration stored
    IDLE --> ACTIVE: arm / control input
    ACTIVE --> CONTROL_LOOP: IMU+ToF fusion → motor PWM
    CONTROL_LOOP --> ACTIVE
    ACTIVE --> LOWBATT: SoC < 15%
    LOWBATT --> ACTIVE: still armed (alerted)
    LOWBATT --> SHUTDOWN: SoC critical / user off
    IDLE --> CHARGING: USB-C present
    CHARGING --> IDLE: charge done / USB removed
    ACTIVE --> SHUTDOWN: hold power
    FAULT --> SHUTDOWN
    SHUTDOWN --> OFF: soft-latch releases
```

## 5. Power Flow

```mermaid
flowchart LR
    USBC[USB-C VBUS 5V] --> CHG[TP4056 Charger]
    CHG --> PROT[DW01A + 8205A Protection]
    BATT[1S LiPo ≤1800mAh high-C] <--> PROT
    PROT --> PP[Power-path / soft-latch load switch]
    USBC -. OR via path .-> PP
    PP --> VSYS[VSYS rail ~3.0-4.2V]
    VSYS --> LDO[ME6211 3.3V LDO]
    VSYS --> MOT[Motor rail to 4x AO3400A → up to 8 motors]
    LDO --> MCU[ESP32-C3 3.3V]
    LDO --> IMU[ICM-42688-P]
    LDO --> OF[PMW3901 optical-flow]
    LDO --> TOF[VL53L4CD ToF]
    LDO --> FG[MAX17048 fuel gauge]
    VSYS --> LED[WS2812B RGB light dome]
```
*Detailed power tree, current budget and rail analysis: [05_Power_Architecture.md](05_Power_Architecture.md).*

## 6. Data Flow

```mermaid
flowchart LR
    IMU[ICM-42688-P] -- SPI --> MCU[ESP32-C3]
    OF[PMW3901 optical-flow] -- SPI --> MCU
    TOF[VL53L4CD ToF] -- I2C --> MCU
    FG[MAX17048] -- I2C --> MCU
    MCU -- 1-wire 800kHz --> LED[WS2812B]
    MCU -- 4x PWM --> MOS[4x AO3400A → up to 8 motors]
    MCU <-- USB-Serial --> PC[Arduino IDE / PC]
    MCU <== BLE/Wi-Fi ==> APP[Mobile App]
```

## 7. Communication Flow

```mermaid
flowchart TD
    subgraph On-board buses
      I2C[I2C bus: ToF + Fuel gauge]
      SPI[SPI/I2C: IMU]
      ONEW[1-wire: WS2812B]
      PWM[4x PWM: motors]
    end
    MCU[ESP32-C3-MINI] --- I2C
    MCU --- SPI
    MCU --- ONEW
    MCU --- PWM
    MCU --- UART[USB-Serial / JTAG over USB]
    MCU === RF[2.4GHz: Wi-Fi + BLE coexistence]
    RF --- ANT[U.FL → IPEX antenna]
    RF === APP[Mobile App]
    RF === OTA[OTA server]
```

## 8. Sensor Flow

```mermaid
flowchart LR
    subgraph Sensing
      A[ICM-42688-P: accel+gyro] --> F[Sensor fusion / AHRS]
      OF[PMW3901: optical flow X/Y] --> F
      B[VL53L4CD: ground distance/altitude] --> F
      C[MAX17048: battery SoC] --> T[Telemetry]
    end
    F --> CTRL[Control algorithm]
    CTRL --> ACT[Motor mixer → 4x PWM]
    T --> APPOUT[App: battery %, alerts]
```

## 9. Motor Control Flow

```mermaid
flowchart LR
    SET[Setpoint from app] --> MIX[Motor mixer]
    F[AHRS attitude/altitude] --> MIX
    MIX --> P1[PWM ch1] --> Q1[AO3400A] --> M1[Motor ch1 ×1-2]
    MIX --> P2[PWM ch2] --> Q2[AO3400A] --> M2[Motor ch2 ×1-2]
    MIX --> P3[PWM ch3] --> Q3[AO3400A] --> M3[Motor ch3 ×1-2]
    MIX --> P4[PWM ch4] --> Q4[AO3400A] --> M4[Motor ch4 ×1-2]
    M1 & M2 & M3 & M4 -. flyback Schottky .- VSYS[VSYS rail]
```
*Note: single low-side N-MOSFET **per channel** → **unidirectional** speed control only (no reversing). Each channel may drive **1 or 2 paralleled motors** (client "potential 2 each splitting" → up to 8 motors), so each FET/channel must be current-sized for **two** motors. See [07](07_Schematic_Design_Plan.md) Motor Driver Section and **[OQ-05]**.*

## 10. Battery Flow

```mermaid
flowchart TD
    USB[USB-C 5V] --> TP[TP4056 CC/CV charge @ Iprog]
    TP --> NTC[Optional NTC temp sense]
    TP --> CELL[1S LiPo ≤1800mAh high-C]
    CELL --> PROT[DW01A+8205A: OV/UV/OC/SC protect]
    PROT --> SENSE[MAX17048 voltage/ModelGauge SoC]
    SENSE --> MCU[ESP32-C3]
    MCU --> ALERT{SoC < 15%?}
    ALERT -- yes --> APP[App alert + RGB warning]
    PROT --> SYS[VSYS to loads]
```

## 11. Firmware Flow

```mermaid
flowchart TD
    BOOT[Bootloader / ESP-IDF init] --> CLK[Clocks + power mgmt]
    CLK --> BUS[Init I2C/SPI/PWM/RMT]
    BUS --> PROBE[Probe IMU, ToF, fuel gauge]
    PROBE --> CAL[Load stored calibration]
    CAL --> NET[Start BLE adv + Wi-Fi stack]
    NET --> LOOP[Main loop: fuse → control → actuate → telemetry]
    LOOP --> OTA{OTA requested?}
    OTA -- yes --> FLASH[OTA download + verify + swap]
    OTA -- no --> LOOP
    LOOP --> PWR{Power btn / low batt?}
    PWR -- yes --> SAFE[Stop motors → save state → latch off]
```

## 12. Mobile App Interaction

```mermaid
sequenceDiagram
    participant U as User
    participant App as Mobile App
    participant D as Light Dome (ESP32-C3)
    D->>App: BLE advertise (auto)
    App->>D: BLE connect
    U->>App: Connect Wi-Fi (credentials)
    App->>D: Wi-Fi provisioning
    D->>App: Telemetry stream (battery %, charge, status)
    U->>App: Start calibration (one-time)
    App->>D: Calibrate cmd
    D->>App: Calibration result / self-test report
    U->>App: Motor controls
    App->>D: Setpoints (4 motors)
    D-->>App: Low-battery alert (<15%)
    U->>App: OTA update
    App->>D: Trigger OTA
```

---

## 13. Risks (summary — full register in [13_Project_Risk_Report.md](13_Project_Risk_Report.md))

| ID | Risk | Severity | Note |
|----|------|----------|------|
| R-01 | 25×25 mm cannot fit module + two centre optical apertures + 4 motor outputs + U.FL + USB-C + all I/O — **addressed: proto adopted at 32 × 32 mm** ([16 C-1](16_Engineering_Constraints_Verdict.md)); residual = two-aperture mechanics + mockup | Med (was High) | Module ≈ 13.2×16.6 mm; centre = optical-flow+ToF. Two-sided assembly mandatory; confirm fit by mockup. |
| R-02 | **Peak motor current ~6–10 A** (≤2 motors/channel) from a ≤1800 mAh 1S cell stresses traces, protection FETs, connector | High | Needs high-C cell + wide copper / planes |
| R-03 | **ESP32-C3-MINI-1U-N4X (U.FL variant)** not confirmed on Robu (only **-1-H4** PCB-antenna seen) | High | Procurement blocker; see [03](03_Component_Research.md) |
| R-04 | **WS2812B min supply ~3.5 V** > 3.3 V rail and > low-battery VSYS | Medium | LED logic/color may fail at low batt; consider SK6812/level shift |
| R-05 | **<3 g electronics** with U.FL connector + cable + 4 motor pads is extremely tight | Medium | U.FL+cable ≈ 0.4–0.8 g |
| R-06 | **ME6211 (500 mA)** marginal vs ESP32-C3 Wi-Fi TX peak (~0.35 A) + ToF + IMU | Medium | Needs bulk cap; consider higher-current LDO |
| R-07 | **5-day design timeline** for full custom RF + high-current + high-density board | High | Schedule risk |
| R-08 | Single low-side FET per motor = **no braking/reverse**; flyback recirculation must be handled | Medium | Affects flight control authority |
| R-09 | **Thermal**: TP4056 (1 A charge) + 4 FETs + LDO on the compact board with no airflow when static (eased by the 32 mm proto's extra copper) | Medium | Copper pour + thermal vias |

---

## 14. Assumptions

| ID | Assumption | Rationale |
|----|------------|-----------|
| A-01 | Product is a **thrust-stabilized/hovering ("jumping") illuminated sphere** (nano-drone class) — **✅ CONFIRMED by client call 9 Jun 2026** | Client explicitly says "to jump"; component set + downward central sensor + IMU |
| A-02 | IMU is **ICM-42688-P** (BOM list), **not MPU6050** (stale prose) | BOM is authoritative; ICM is superior & Robu-stocked |
| A-03 | Optical sensing = **PMW3901 optical-flow (exact bottom-centre) + VL53L4CD ToF (adjacent)**, both facing down — **revised 9 Jun 2026** | Client brief/call names **"optical flow sensor"** explicitly; ToF retained for ground distance/altitude |
| A-04 | "Battery charging IC (as required)" = **TP4056** + external **DW01A/8205A** protection | Robu-stocked, 1 A, thermal pad |
| A-05 | Battery % = dedicated **fuel gauge MAX17048** (I²C, no sense-R) — **retained despite client preference for ESP32-ADC-only** (kept for SoC accuracy under heavy motor load; pending client sign-off, [OQ-08]) | Answers PDF's "confirm & crosscheck" note |
| A-06 | Motors driven **unidirectionally**, **1 AO3400A per motor**, low-side PWM | "4× MOSFET", "4 independent outputs" |
| A-07 | "Medium SMD passives" → **0603** standard footprint | Maintainability note |
| A-08 | LDO supplies **logic only**; motors run from **VSYS/VBAT** | Standard nano-drone power topology |
| A-09 | USB is **USB 2.0 Full-Speed** via ESP32-C3 native USB-Serial-JTAG | ESP32-C3 capability |
| A-10 | Target PCB stackup is **4-layer** | Density + RF + high current (see [08](08_PCB_Design_Plan.md)) |
| A-11 | Electronics weight target **excludes battery and motors** | Battery alone ≈ 20–25 g |
| A-12 | Motors are **8520 / 0615 coreless** (3.7 V), Robu-stocked — **✅ confirmed in brief** ("targeting 8520/0615 series motors") | Robu carries 8520 & 615 |
| A-13 | Each motor channel may drive **2 paralleled motors** (up to 8 total); FET/copper sized for 2 — **added 9 Jun 2026** | Brief "4 drivers with potential 2 each splitting" |
| A-14 | Aggregate motor current ≈ **6 A typical max, ~10 A peak ceiling** — **added 9 Jun 2026** | Call: "if you put 10 amps… maximum"; "maximum is 6 ampere" |

## 15. Missing Requirements & Open Questions for Client

| ID | Open question / missing spec | Blocks |
|----|------------------------------|--------|
| OQ-01 | ~~Confirm product purpose (hovering vs static light)~~ — **✅ RESOLVED 9 Jun 2026: hovering/"jumping" sphere confirmed by client** | [05](05_Power_Architecture.md), [13](13_Project_Risk_Report.md) |
| OQ-02 | **IMU: ICM-42688-P or MPU6050?** Prose contradicts BOM. We proceed with ICM-42688-P. | [03](03_Component_Research.md),[07](07_Schematic_Design_Plan.md) |
| OQ-03 | **Optical sensing now = optical-flow + ToF** (revised). Confirm exact parts: **PMW3901** (optical-flow) + **VL53L4CD** (ToF); bare reflow vs breakout; **two down-facing apertures at centre** is mechanically tight. | [03](03_Component_Research.md),[09](09_Component_Placement.md) |
| OQ-04 | **ESP32 variant: client confirms intent = -1U-N4X (U.FL).** Remaining question is **Robu procurement** of the -1U part; **-1-H4 (PCB antenna)** stays as fallback only if -1U is unobtainable. | [03](03_Component_Research.md),[06](06_RF_Design_Guide.md) |
| OQ-05 | **Motor direction**: unidirectional acceptable, or is reversing/braking required? (needs H-bridge → more FETs). *Call confirms the **split-to-2-motors-per-channel** intent (A-13), but did not address reverse/brake.* | [07](07_Schematic_Design_Plan.md) |
| OQ-06 | **Motor current**: call gives **aggregate ≈ 6 A typ / ~10 A peak**; still need **per-motor stall** and **battery C-rating** (now ≤1800 mAh). Drives copper, protection, connector. | [05](05_Power_Architecture.md),[10](10_Routing_Guide.md) |
| OQ-07 | **Battery connector** type (**solder tabs preferred** over JST-PH 2.0 for ~10 A) and cell physical envelope vs the 32 mm board | [09](09_Component_Placement.md) |
| OQ-08 | **Battery %**: client asked for **"% without additional ICs — tap with ESP32 itself"**. Design **retains MAX17048** for accuracy under motor load; **need client sign-off** to drop it for ESP32-ADC sensing (saves cost/area, loses accuracy). | [03](03_Component_Research.md),[04](04_BOM_Selection.md) |
| OQ-09 | **RGB at 3.3 V**: accept WS2812B risk, or approve **SK6812** / level-shift / VSYS drive? | [03](03_Component_Research.md),[05](05_Power_Architecture.md) |
| OQ-10 | ~~Soft power switch: true latch-off or MCU deep-sleep?~~ — **✅ RESOLVED 9 Jun 2026: true whole-board master latch** (cuts the entire PCB even with battery connected), per client must-have. | [07](07_Schematic_Design_Plan.md) |
| OQ-13 | **Light/LED count & zones** at the top dome — client said "two light outputs"; confirm number of WS2812B / RGB zones and drive voltage. *(new, 9 Jun 2026)* | [03](03_Component_Research.md),[07](07_Schematic_Design_Plan.md) |
| OQ-11 | **Certification scope** (BIS/CE/FCC, RF SAR) — affects antenna, shielding, schedule | [06](06_RF_Design_Guide.md),[13](13_Project_Risk_Report.md) |
| OQ-12 | **"All external pins" definition** — every GPIO, or a functional subset? Drives header count/area. | [09](09_Component_Placement.md) |

---

### Sign-off gate
This requirement analysis is **conditionally complete**. After the 9 Jun 2026 client call, **OQ-01 and OQ-10 are resolved** and **OQ-04 is narrowed to procurement only**. Remaining **blocking** items for final schematic/PCB: **OQ-04 (Robu -1U stock), OQ-06 (per-motor current + battery C), OQ-07 (battery connector), OQ-03 (optical-flow + ToF parts/apertures)** — tracked in [14_Design_Readiness_Review.md](14_Design_Readiness_Review.md).

---

## 16. Client-Call Update Log (9 June 2026)

Derived from `detials/joyal_call.wav` → [`transcription.md`](../detials/transcription.md), the WhatsApp brief (`chat screen shot.jpeg`), and the hand sketch (`free hand sketch.jpeg`). Full reconciliation: [`transcription_roadout.md`](../detials/transcription_roadout.md).

**Confirmed**
- ✅ **Purpose** — hover/"jumping" stabilized illuminated sphere (BB-8-style). [OQ-01 resolved]
- ✅ **ESP32-C3-MINI-1U-N4X** is the client's intended MCU (U.FL variant). [OQ-04 → procurement only]
- ✅ **Power button = true whole-board master latch** (on even with battery connected). [OQ-10 resolved]
- ✅ **Motors 8520/0615 coreless**; **module SMD-mounted under the PCB** (two-sided); **all usable pins to headers**.

**Changed / added**
- 🔄 **Optical sensing** → **PMW3901 optical-flow (exact bottom-centre) + VL53L4CD ToF (adjacent)**, both down-facing. [A-03 revised; FR-07/FR-07b]
- 🔄 **Battery** → **1S LiPo up to 1800 mAh** (was 1200). [A-13/A-14, §5/§10]
- 🔄 **Motor driver** → **4 channels, each splittable to 2 motors (≤8), ~6 A typ / ~10 A peak**. [A-13/A-14, FR-09]
- 🔄 **Light** → illuminated **top dome**; client mentioned **two light outputs**. [FR-16, OQ-13]
- 🔄 **Size** → **prototype adopted at 32 × 32 mm** (expandable to 35); **25 × 25 mm reframed as the Rev-B cost-down target** (per [16](16_Engineering_Constraints_Verdict.md) C-1). [NFR-01]
- ℹ️ **Battery %** → client prefers ESP32-ADC/no extra IC; **MAX17048 retained** pending sign-off. [A-05, OQ-08]

**New open question:** **OQ-13** (light/LED count & zones).
