# 02 — System Architecture

**Project:** Techcrus "Light Dome" · Pre-schematic architecture · 7 June 2026 · **Updated 9 June 2026 (client call)**
**Cross-refs:** [01 Requirements](01_Project_Requirement_Analysis.md) · [03 Component Research](03_Component_Research.md) · [05 Power](05_Power_Architecture.md) · [06 RF](06_RF_Design_Guide.md) · [07 Schematic Plan](07_Schematic_Design_Plan.md) · [08 PCB Plan](08_PCB_Design_Plan.md)

> Architecture follows the governing interpretation in [01 §0](01_Project_Requirement_Analysis.md): a nano-drone-class, **IMU + optical-flow + ToF**-stabilized, RGB-lit, BLE/Wi-Fi sphere on a single **~32 × 32 mm** board (prototype; 25 × 25 mm is the Rev-B cost-down target — [16](16_Engineering_Constraints_Verdict.md) C-1).

> **🔄 9 Jun 2026 update:** added **PMW3901 optical-flow** sensor (SPI, exact bottom-centre) alongside the VL53L4CD ToF; battery **≤1800 mAh**; **each motor channel can drive up to 2 motors (≤8 total)**; **ESP32-C3-MINI-1U-N4X confirmed**; power switch is a **true whole-board master latch**. **AF-1 resolved** (§2) — a **PCF8574 I²C GPIO expander (U9)** was added during net-list design to fit 15 GPIO with the IMU interrupt-driven; see [`net_connection.md`](net_connection.md).

---

## 1. Top-Level Block Diagram

```mermaid
flowchart TB
    subgraph PWR[Power Domain]
        UC[USB-C U262-161N<br/>VBUS 5V]
        TP[TP4056<br/>1S Charger]
        PR[DW01A + 8205A<br/>Protection]
        BAT[(1S LiPo ≤1800mAh high-C)]
        SW[Whole-board Master Latch<br/>P-FET load switch]
        LDO[ME6211<br/>3.3V LDO]
    end
    subgraph CORE[Compute + RF]
        MCU[ESP32-C3-MINI-1U-N4X]
        UFL[U.FL-R-SMT01]
        ANT[2.4GHz IPEX Antenna]
    end
    subgraph SENSE[Sensors]
        IMU[ICM-42688-P]
        OF[PMW3901 optical-flow center/down]
        TOF[VL53L4CD ToF near-center/down]
        FG[MAX17048 Fuel Gauge]
    end
    subgraph ACT[Actuation + Indication]
        Q[4x AO3400A + flyback]
        M[up to 8 Coreless Motors<br/>2 per channel]
        RGB[WS2812B light dome]
    end
    subgraph IO[Test / Expansion]
        HDR[Break-out headers: all GPIO]
    end

    UC --> TP --> PR --> BAT
    UC --> SW
    PR --> SW --> VSYS((VSYS))
    VSYS --> LDO --> V33((3.3V))
    VSYS --> Q --> M
    VSYS --> RGB
    V33 --> MCU & IMU & OF & TOF & FG
    MCU --- UFL --- ANT
    IMU -. SPI .-> MCU
    OF -. SPI .-> MCU
    TOF -. I2C .-> MCU
    FG -. I2C .-> MCU
    MCU -. PWM x4 .-> Q
    MCU -. RMT .-> RGB
    UC <-. USB2.0 .-> MCU
    MCU --- HDR
```

---

## 2. Hardware Architecture (functional partitioning)

| Subsystem | Primary part (Robu) | Interface to MCU | Power rail | Reference |
|-----------|---------------------|------------------|-----------|-----------|
| Compute + RF | ESP32-C3-MINI-1U-N4X | — | 3.3 V | [03 §1](03_Component_Research.md) |
| Inertial sensing | ICM-42688-P | SPI (preferred) or I²C | 3.3 V | [03 §2](03_Component_Research.md) |
| Optical-flow (X/Y) | **PMW3901** | SPI (shared bus, own CS) + MOTION INT | 3.3 V | [03 §3b](03_Component_Research.md) |
| Ranging / altitude | VL53L4CD | I²C + GPIO (XSHUT/INT) | 3.3 V | [03 §3](03_Component_Research.md) |
| Fuel gauge | MAX17048 | I²C + ALRT | 3.3 V (senses VBAT) | [03 §5](03_Component_Research.md) |
| Charging | TP4056 | STAT GPIO (optional) | VBUS→VBAT | [03 §4](03_Component_Research.md) |
| Protection | DW01A + 8205A | — | inline VBAT | [05 §10](05_Power_Architecture.md) |
| Regulation | ME6211-3.3 | EN (from latch) | VSYS→3.3 V | [03 §6](03_Component_Research.md) |
| Motor drive | 4× AO3400A (each drives 1–2 motors) | 4× PWM (LEDC) | VSYS | [03 §7](03_Component_Research.md) |
| Indication | WS2812B | RMT 1-wire | VSYS (see R-04) | [03 §10](03_Component_Research.md) |
| Power control | Tactile + whole-board master latch | HOLD via U9 expander | VSYS | [07 §9](07_Schematic_Design_Plan.md) |
| GPIO expander | **PCF8574 (U9)** | I²C (0x20) + /INT | 3.3 V | [net_connection.md](net_connection.md) §16 |
| Test/expansion | 0.05"/0.1" headers or castellations | all spare GPIO | mixed | [09 §1](09_Component_Placement.md) |

### MCU pin-budget feasibility (ESP32-C3, ~15 usable GPIO)
| Function | Pins | Notes |
|----------|------|-------|
| 4× motor PWM | 4 | LEDC channels (each ch = 1–2 motors) |
| I²C (ToF + fuel gauge) | 2 | shared bus |
| SPI (IMU **+ PMW3901**) | 3 + 2 CS | SCLK/MOSI/MISO shared + 1 CS each |
| IMU INT + PMW3901 MOTION INT | 2 | data-ready / motion (1 may be polled) |
| ToF XSHUT + INT | 2 | |
| WS2812B data | 1 | RMT |
| Power-latch hold + button sense | 2 | |
| Charger STAT / fuel-gauge ALRT | 1–2 | |
| **Subtotal** | **~19–21** | **⚠⚠ now well over ~15 GPIO** |

> **Architectural finding AF-1 — RESOLVED (net list, 9 Jun 2026):** Adding the **PMW3901 optical-flow** sensor (SPI) pushed pin demand over the ESP32-C3 GPIO count. **Resolution:** keep **IMU + PMW3901 on a shared SPI bus** (separate CS) with the **IMU interrupt-driven** (real INT pin), and **add a PCF8574 I²C GPIO expander (U9)** that hosts all *slow* lines (HOLD, button-sense, charger STAT, fuel-gauge ALRT, ToF XSHUT/INT, optical-flow MOTION). This yields an **exact 15-GPIO fit** with the IMU staying interrupt-driven — full pin map and net list in [`net_connection.md`](net_connection.md) §1. Confirms the "all pins broken out" header scope via [01 OQ-12](01_Project_Requirement_Analysis.md).

---

## 3. Power Architecture

```mermaid
flowchart LR
    VBUS[USB-C VBUS 5V] -->|charge| TP[TP4056]
    TP --> VBAT[VBAT node]
    BATT[(1S LiPo)] --- PROT[DW01A+8205A] --- VBAT
    VBAT --> LATCH[Soft-latch load switch]
    VBUS -->|ideal-diode / OR| LATCH
    LATCH --> VSYS[VSYS 3.0-4.2V]
    VSYS --> LDO[ME6211 3.3V]
    VSYS --> MOTR[Motor rail]
    VSYS --> WS[WS2812B]
    LDO --> D33[3.3V logic: MCU, IMU, PMW3901, ToF, FG]
```

- **Two rails:** `VSYS` (raw battery / USB, 3.0–4.2 V) feeds high-current/noise-tolerant loads (motors, RGB); `3.3 V` (LDO) feeds quiet logic.
- **Power-path:** USB-C and battery OR'd at the load switch so the system runs while charging.
- **Quiescent / off:** soft-latch removes VSYS for true off (target <50 µA). See [05 §12](05_Power_Architecture.md).
- Full current budget, worst-case/peak/sleep, thermal, sequencing → **[05_Power_Architecture.md](05_Power_Architecture.md)**.

## 4. RF Architecture

```mermaid
flowchart LR
    MCU[ESP32-C3 RF pin] --> MATCH[Module-internal match]
    MATCH --> UFL[U.FL-R-SMT01 connector]
    UFL -->|1.13mm coax pigtail| ANT[2.4GHz IPEX dipole]
    subgraph COEX[Time-shared radio]
      WIFI[Wi-Fi 2.4GHz]
      BLE[BLE 5.0]
    end
    MCU --- COEX
```

- ESP32-C3 has a **single 2.4 GHz radio**; "simultaneous Wi-Fi + BLE" = **firmware time-division coexistence**, not two radios. Documented as a client expectation correction in [06](06_RF_Design_Guide.md).
- **-1U-N4X** routes RF to a **U.FL**; if Robu only supplies **-1-H4** (PCB antenna), the U.FL/IPEX chain is removed — see [06 §3](06_RF_Design_Guide.md) and [01 OQ-04](01_Project_Requirement_Analysis.md).
- RF keepout, ground, impedance, placement → **[06_RF_Design_Guide.md](06_RF_Design_Guide.md)**.

## 5. Sensor Architecture

```mermaid
flowchart TB
    subgraph I2C0[I2C bus @ 400kHz-1MHz]
      TOF[VL53L4CD 0x29]
      FG[MAX17048 0x36]
    end
    subgraph SPI0[SPI @ up to 24MHz - shared bus]
      IMU[ICM-42688-P · CS1]
      OF[PMW3901 optical-flow · CS2]
    end
    MCU[ESP32-C3] --- I2C0
    MCU --- SPI0
    IMU -- INT1 data-ready --> MCU
    OF -- MOTION int --> MCU
    TOF -- XSHUT/GPIO1 --> MCU
```

- **IMU + PMW3901 share one SPI bus** (separate CS) for low-latency, deterministic reads (best for control loops). PMW3901 runs SPI ≤2 MHz; IMU ≤24 MHz — set the bus per-transaction. Fallback IMU→I²C if pin-constrained (AF-1).
- **ToF + fuel gauge share I²C** (distinct addresses, no conflict).
- **PMW3901 optical-flow mounted bottom-side, EXACT board center, facing down** (client: "optical flow at the exact centre of the bottom"); **VL53L4CD ToF immediately adjacent, also facing down**. Two optical apertures at centre — drives the placement keepout in [09 §3](09_Component_Placement.md).

## 6. Motor Driver Architecture

```mermaid
flowchart LR
    MCU[ESP32-C3 LEDC] --> G1 & G2 & G3 & G4
    subgraph Drivers[4x low-side]
      G1[Gate R + pulldown] --> Q1[AO3400A] 
      G2 --> Q2[AO3400A]
      G3 --> Q3[AO3400A]
      G4 --> Q4[AO3400A]
    end
    VSYS[VSYS] --> M1 & M2 & M3 & M4
    M1[Motor1] --> Q1
    M2[Motor2] --> Q2
    M3[Motor3] --> Q3
    M4[Motor4] --> Q4
    M1 -. D1 .- VSYS
    M2 -. D2 .- VSYS
    M3 -. D3 .- VSYS
    M4 -. D4 .- VSYS
```

- **Low-side N-MOSFET, one per channel** (4 channels), gate driven directly by 3.3 V PWM (AO3400A Vgs(th) low enough; gate fully enhanced by ~3.3 V → verify Rds(on) at Vgs=3.3 V, not 4.5 V — see [03 §7](03_Component_Research.md)).
- **Per client (9 Jun 2026): each channel may drive 1 or 2 paralleled motors** (4 outputs → up to 8 motors). **Size each FET, flyback and VSYS copper for two motors' worth of current** (~6 A aggregate typ, ~10 A peak — [05 §4](05_Power_Architecture.md)).
- Each motor needs a **flyback Schottky** (e.g. SS14 / B5819W) across the winding to VSYS to clamp inductive kick.
- **Gate series R (~22–47 Ω) + pulldown (~100 kΩ)** for EMI control and defined-off at boot.
- PWM frequency target **16–24 kHz** (above audible, below switching-loss knee).

## 7. USB Architecture

```mermaid
flowchart LR
    VBUS[VBUS] --> ESD[ESD array] --> DP/DM
    DP/DM --> MCU[ESP32-C3 USB-Serial-JTAG]
    CC1 --> R1[5.1k] --> GND
    CC2 --> R2[5.1k] --> GND
    VBUS --> TP[TP4056 IN]
```

- **USB 2.0 Full-Speed** via ESP32-C3 **native USB-Serial-JTAG** → no external USB-UART bridge needed (flashing + debug + CDC over the same port).
- **CC1/CC2 each via 5.1 kΩ to GND** = UFP/sink advertising default USB current.
- **VBUS** branches to TP4056 charger input + (optionally) powers VSYS via the power-path.
- **ESD protection** on D+/D− and VBUS (low-cap TVS).

## 8. Charging Architecture

```mermaid
flowchart LR
    VBUS[USB-C 5V] --> TP[TP4056 CC/CV 4.2V]
    RPROG[Rprog sets Ichg] --- TP
    TP --> BAT[1S LiPo]
    TP --> STAT[CHRG/STDBY LEDs or GPIO]
    NTC[NTC thermistor opt.] --- TP
    BAT --- PROT[DW01A+8205A]
```

- **TP4056** linear CC/CV, **Ichg set by Rprog** (e.g. 1.2 kΩ→1 A; 2 kΩ→0.58 A). Recommend **~0.5–0.8 A** to limit self-heating on the compact board (thermal, [05 §9](05_Power_Architecture.md)).
- **Separate protection** (DW01A + dual 8205A) because the **bare TP4056 IC has no cell protection** (unlike the Robu *modules*). Mandatory for LiPo safety.
- Charge state to app via **STAT pin → GPIO** or fuel-gauge inference.

## 9. Programming Architecture

```mermaid
flowchart LR
    PC[PC + Arduino IDE / esptool] -- USB-C --> MCU[ESP32-C3 USB-JTAG]
    HDR[Break-out: TX/RX/IO9/EN/3V3/GND] --- MCU
    BOOT[IO9 strap = download] --- MCU
    EN[EN/reset] --- MCU
```

- Primary path: **USB-C native** (no FTDI). Auto-bootloader via USB.
- **Backup UART path** broken out (TX0/RX0/EN/IO9/3V3/GND) on the test header for recovery and factory programming (also satisfies "all pins broken out").
- **IO9 = boot strap** (pull-up normal / button or pad to GND for download mode).

## 10. Test Interface Architecture

```mermaid
flowchart TB
    MCU[ESP32-C3] --> TPH[Test header / castellations]
    PWR[VSYS, 3V3, GND, VBAT] --> TPH
    BUS[I2C SDA/SCL, SPI, INT] --> TPH
    PWM[4x motor PWM + motor outputs] --> TPH
    UART[TX/RX/EN/IO9] --> TPH
    TP[Discrete test points: rails, RF GND, charger STAT] 
```

- "**All external pins dragged out**" satisfied via perimeter **castellated pads** and/or a fine-pitch header — castellations save weight/height (important for <3 g) and double as solder-down to a carrier. See [09 §1](09_Component_Placement.md).
- Dedicated **test points (TP)** on every rail (VBUS, VSYS, 3.3 V, VBAT, GND), I²C, RF ground reference, and each motor node for bring-up ([12_Validation_Test_Plan.md](12_Validation_Test_Plan.md)).

## 11. Future Expansion

| Vector | Provision in this architecture |
|--------|-------------------------------|
| Reversible motors / braking | Reserve footprints for H-bridge or gate-driver; spare GPIO map ([07 §6](07_Schematic_Design_Plan.md)) |
| Barometer / magnetometer | Free I²C addresses on the shared bus; pad option |
| Higher-C battery / bigger cell | Connector + copper sized with margin ([05](05_Power_Architecture.md)) |
| PCB-antenna cost-down | Layout supports swap to ESP32-C3-MINI-1-H4 (delete U.FL) ([06](06_RF_Design_Guide.md)) |
| Coulomb-counter fuel gauge | Footprint-compatible swap path MAX17048→STC3115 (adds sense-R) |
| Production test fixture | Castellations + TPs designed for bed-of-nails ([11](11_Manufacturing_Guide.md)) |
| External light payload | Spare PWM/GPIO + VSYS pad on header |

---

### Architecture acceptance gate
Architecture is sound **conditioned on** resolving AF-1 (GPIO budget → IMU bus choice) and [01 OQ-04](01_Project_Requirement_Analysis.md) (ESP32 antenna variant). Carried to [14_Design_Readiness_Review.md](14_Design_Readiness_Review.md).
