# 10 — PCB Routing Guide

**Project:** Techcrus "Light Dome" · 4-layer, 0.8 mm · 7 June 2026 · **Updated 9 June 2026 (client call)**

> **🔄 9 Jun 2026 update:** SPI bus now serves **IMU + PMW3901 optical-flow** (shared, separate CS); motor copper sized for **≤2 motors per channel** (~4–5 A/channel, ~10 A aggregate peak); VBAT sense path noted for the **client ESP32-ADC option** alongside the MAX17048.
**Cross-refs:** [05 Power](05_Power_Architecture.md) · [06 RF](06_RF_Design_Guide.md) · [08 PCB Plan](08_PCB_Design_Plan.md) · [09 Placement](09_Component_Placement.md) · [11 Manufacturing](11_Manufacturing_Guide.md)

> Routing order of operations: **RF → power/motor → high-speed buses → everything else.** Width/space figures assume 1 oz outer copper unless noted; **re-validate against the final fab stackup and capability.**

---

## 1. Signal Classes
| Class | Nets | Rule |
|-------|------|------|
| RF | module RF pad → U.FL | 50 Ω GCPW, <5 mm, no vias/stubs, ground-flanked ([06](06_RF_Design_Guide.md)) |
| High-speed USB | D+/D− | ~90 Ω differential, length-matched, away from RF/motor, ESD at connector |
| Sensor digital | SPI (IMU ≤24 MHz **+ PMW3901 ≤2 MHz**, shared bus + 2 CS), I²C (≤1 MHz) | short, over solid ground, away from motor traces; keep PMW3901 CS/MOTION clear of motor noise |
| Control | PWM1..4 (16–24 kHz, each ≤2 motors) | keep edges contained; gate-side short |
| 1-wire | WS_DIN (800 kHz) | series R, short |
| Low-speed/static | EN, IO9, HOLD, STAT, ALRT, XSHUT, INT | standard, respect strap levels |

## 2. Power Classes
| Net | Typ/Peak | Width / structure |
|-----|----------|-------------------|
| 3.3 V | 0.1/0.4 A | ≥0.3 mm or local pour, heavy decoupling |
| VBUS | ≤3 A (charge) | ≥0.6 mm + bulk + ESD |
| VBAT | charge + sense | ≥0.5 mm; sense as Kelvin to MAX17048 |
| VSYS | 0.1/**10 A peak** | **plane/pour on L3**, not a trace ([§5](#5-trace-width-calculation)) |
| GND | return | planes L2 + pours, stitched |

## 3. Motor Classes
| Net | Current | Rule |
|-----|---------|------|
| M1..M4 (FET drain ↔ motor pad) | **~3–5 A/channel** (≤2 motors each), peak higher | wide copper/pour, **short tight loop** with flyback + 0.1 µF; size for two motors |
| VSYS to FET cluster | sum to ~10 A peak (aggregate, A-14) | from VSYS plane, bulk 22 µF at cluster |
| Motor return → battery − | full motor current | dedicated wide return, funnel to battery −, **not** through RF/analog ground |

## 4. RF Classes
- Single RF net; treat as the most sensitive. Solid L2 ground beneath; ground vias both sides; no other net within keepout. If **-1-H4** PCB-antenna variant: **no RF trace** — only enforce the module antenna keepout (copper-free all layers).

## 5. Trace Width Calculation (IPC-2221, 1 oz, ~10–20 °C rise — guidance)
| Current | ~Width (1 oz, 10 °C) | Recommendation |
|--------:|----------------------|----------------|
| 0.5 A | ~0.2 mm | min 0.25 mm |
| 1 A | ~0.3 mm | 0.4 mm |
| 2 A | ~0.8 mm | 1.0 mm or pour |
| 4 A | ~1.8 mm | **use plane/pour** |
| 8–10 A (peak, transient) | impractical as trace | **VSYS/GND planes + multiple vias**, 2 oz optional |

- **Motor & VSYS currents → copper planes/pours, not traces.** Multiple stitching vias to carry current between layers (each 0.3 mm via ≈ 0.5–1 A guidance → parallel many).
- Consider **2 oz outer** if plane area is constrained by the dense layout (cost/etch trade, [11](11_Manufacturing_Guide.md)).

## 6. Via Strategy
| Use | Via |
|-----|-----|
| Signal | 0.3 mm drill / 0.6 mm pad |
| Power/current | arrays of 0.3 mm vias (parallel for ampacity); plug/tent thermal-pad vias |
| Thermal (TP4056/LDO/FET) | via farm under exposed pad into inner copper |
| RF ground stitching | 0.3 mm, pitch ≤ ~2 mm along GCPW + around module |
| µvia (optional) | if fab supports HDI for density under module |

## 7. Ground Stitching
- Stitch L1↔L2↔L4 around: RF/module, USB, motor loops, board perimeter.
- Perimeter via fence near castellations to control edge radiation and give a clean reference.
- Single-point `GNDA`↔`GND` join for ToF/IMU analog reference.

## 8. Return Paths
- Every high-speed net must have an **uninterrupted ground return directly beneath** (no plane splits under SPI/USB/RF).
- **Motor return current** funneled on its own copper to battery − — must **not** share the RF/3.3 V analog ground island (prevents desense + SoC noise).
- Watch for return-path discontinuities where VSYS pour and ground pour interleave on inner layers.

## 9. Noise Isolation
- Physical separation: motor/VSYS region vs RF/sensor region ([09](09_Component_Placement.md)).
- LDO isolates 3.3 V logic from VSYS motor noise; add π/RC on sensor supplies if bench shows coupling.
- Keep PWM/motor traces from running parallel/under I²C, SPI, RF, USB.

## 10. Motor Noise Control
- **Flyback Schottky** + **0.1 µF** at each motor terminal (brush + inductive noise).
- Optional small **series ferrite bead** at motor leads if EMC testing demands ([06 §9](06_RF_Design_Guide.md)).
- Tight gate loops; gate series R (22–47 Ω) to slow edges and cut ringing/EMI.
- Bulk 22 µF on VSYS at FET cluster to source di/dt locally.

## 11. RF Isolation
- No copper/signals in antenna keepout; motor & battery wiring routed away.
- Solid ground moat between RF and motor region; stitched.
- Clean 3.3 V to module (motor ripple on supply = #1 RX desense cause).

## 12. USB Routing
- D+/D− ~90 Ω differential, matched, short, referenced to solid ground, ESD at connector, away from RF/motor.
- VBUS with bulk; CC resistors at connector.

## 13. I²C / SPI Routing
- **I²C:** SDA/SCL short, 4.7 kΩ pull-ups to 3.3 V, away from motor; shared by ToF + fuel gauge (distinct addresses). If IMU on I²C (AF-1), keep total bus capacitance in spec at chosen speed.
- **SPI (IMU + PMW3901 optical-flow):** shared SCLK/MOSI/MISO with **separate `IMU_CS`/`OF_CS`**; keep stubs short, route over solid ground, away from motor/PWM traces; PMW3901 runs ≤2 MHz so length is forgiving, but its **MOTION/CS lines must stay clear of motor-switching noise** to avoid false motion.
- **VBAT sense:** Kelvin to MAX17048; **also reserve a VBAT→divider→ESP32-ADC route** (client ESP32-ADC battery-% option, [01 OQ-08](01_Project_Requirement_Analysis.md)).

## 14. Programming Interface Routing
- USB native path = primary. Break out **TX0/RX0/EN/IO9/3V3/GND** to castellations for backup UART/factory programming; keep EN/IO9 strap-correct; debounce/RC on EN.

## 15. Design Rules (DRC seed — finalize per fab)
| Rule | Value |
|------|-------|
| Min trace/space | 0.127 mm (5 mil); 0.1 mm only if fab-capable |
| Min via drill/pad | 0.3 / 0.6 mm |
| Passive footprint | **0603** (NFR-07) |
| RF impedance | 50 Ω GCPW (±10 %) |
| USB diff | ~90 Ω |
| Copper-to-edge | ≥0.25 mm (more at castellations) |
| Thermal-pad vias | plugged/tented |
| Plane clearance | per voltage; VSYS↔GND adequate |
| Teardrops | on small pads/vias |
| Net classes | RF / USB / Power / Motor / Signal with distinct widths |

## 16. Routing sequence diagram
```mermaid
flowchart LR
    A[1. RF: 50Ω, shortest] --> B[2. Power+Motor: planes/pours, vias]
    B --> C[3. USB diff + ESD]
    C --> D[4. SPI/I2C buses]
    D --> E[5. PWM/control/1-wire]
    E --> F[6. Misc + castellation fan-out]
    F --> G[7. Ground stitch + pour cleanup]
    G --> H[8. DRC/ERC + impedance + thermal review]
```

---

### Routing gate
Routing is tractable on 4-layer **if placement (R-01) is solved first**. The two make-or-break items: **VSYS/GND as planes for motor current** ([§5](#5-trace-width-calculation)) and **motor-return isolation from RF/analog ground** ([§8](#8-return-paths)). Carried to [12](12_Validation_Test_Plan.md)/[14](14_Design_Readiness_Review.md).
