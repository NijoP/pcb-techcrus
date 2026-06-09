# 06 — RF Design Guide

**Project:** Techcrus "Light Dome" · 2.4 GHz Wi-Fi + BLE · 7 June 2026 · **Updated 9 June 2026 (client call)**

> **🔄 9 Jun 2026 update:** client **confirmed the -1U-N4X (U.FL) variant** ("U1 N4X… already has an IPX antenna slot") and that **Wi-Fi + BLE must both be enabled** — so the **external IPEX antenna + 50 Ω RF chain is the active design path** (the -1-H4 PCB-antenna option drops to a procurement-only fallback). RF approach unchanged otherwise.
**Cross-refs:** [02 Architecture](02_System_Architecture.md) · [03 Components](03_Component_Research.md) · [08 PCB Plan](08_PCB_Design_Plan.md) · [09 Placement](09_Component_Placement.md) · [10 Routing](10_Routing_Guide.md) · [13 Risk](13_Project_Risk_Report.md)

> **Key expectation correction:** ESP32-C3 has **one** 2.4 GHz radio. "Simultaneous Wi-Fi + BLE" (FR-18) is achieved by **firmware time-division coexistence (IEEE 802.15.2-style)**, not two parallel RF chains. This is normal and works well, but the client should know there is no true concurrency. Logged for [01](01_Project_Requirement_Analysis.md)/[14](14_Design_Readiness_Review.md).

---

## 1. ESP32 RF Requirements
| Item | Requirement |
|------|-------------|
| Band | 2.400–2.4835 GHz |
| Module RF output | Module-internal π-match; user provides **50 Ω** path to antenna only |
| TX power | up to ~+20 dBm Wi-Fi / +9–20 dBm BLE (current peak ~0.35 A — see [05](05_Power_Architecture.md)) |
| Supply cleanliness | 3.3 V from LDO, heavily decoupled; **motor noise must not couple to module** |
| Ground | Solid, continuous reference plane under module + RF path |

**The ESP32-C3-MINI module is pre-matched and certified.** Our RF job is limited to: (a) module ground integrity, (b) the **50 Ω line from module RF pad to U.FL** (only on the **-1U** variant), and (c) keepouts. With **-1-H4** (PCB antenna) there is **no RF trace to design** — only the antenna keepout.

## 2. Antenna Selection
| Option | Pros | Cons | When |
|--------|------|------|------|
| **External IPEX dipole via U.FL** (-1U) | higher gain (~2–3 dBi), placement flexible, "extended range" per spec | +0.4–0.8 g, height, cost, cable strain (R-05) | spec default |
| **Module PCB antenna** (-1-H4) | lightest, cheapest, no RF routing, certified | lower gain, fixed orientation, needs board-edge keepout | fallback ([01 OQ-04](01_Project_Requirement_Analysis.md)) |

- **Decision:** **U.FL + 2.4 GHz IPEX antenna** — **client-confirmed -1U-N4X (9 Jun 2026)**; **-1-H4** PCB antenna is now only a procurement fallback if -1U is unobtainable on Robu. **Design the layout to support both** (U.FL footprint = DNP option, antenna keepout reserved at a board edge).
- **Weight caution:** for a hovering <3 g object, the U.FL + pigtail + antenna mass is significant; the PCB-antenna variant may actually be the better *engineering* choice for flight even though spec asks for external. Flag to client.

## 3. U.FL / IPEX Selection & RF Trace
- **Connector:** **U.FL-R-SMT(01)** (Hirose, 50 Ω, DC–6 GHz, RoHS) — [Robu](https://robu.in/product/u-fl-r-smt01-hrshirose-1-male-pin-ipex-board-side-1-25mm-40%E2%84%8390%E2%84%83-6ghz-50%CF%89-2mm-smd-coaxial-connectors-rf-rohs/).
- **Trace (module RF pad → U.FL):** keep **< 5 mm**, **50 Ω controlled impedance**, straight, no vias, no stubs.
- **Topology:** **grounded coplanar waveguide (GCPW)** on top layer over a solid ground on layer 2 — most robust on thin, dense boards.

```mermaid
flowchart LR
    RFPAD[ESP32 RF pad] --> GCPW[50Ω GCPW, <5mm, vias-stitched edges] --> UFL[U.FL-R-SMT01] --> CABLE[1.13mm coax] --> ANT[IPEX 2.4GHz antenna]
```

## 4. Impedance Requirements
| Parameter | Target |
|-----------|--------|
| RF line Z₀ | **50 Ω ±10 %** |
| Structure | GCPW (signal + flanking ground + ground on L2) |
| Reference | continuous L2 ground directly beneath, no splits |
| Stitching | ground vias along both sides of the line, pitch ≤ λ/20 (~ ≤2–3 mm) |
| Stack dependency | width set from final [08](08_PCB_Design_Plan.md) stackup (dielectric height) — compute with the fab's calculator |

> On a 4-layer stack with thin L1–L2 prepreg (~0.1 mm), a 50 Ω GCPW signal width is typically ~0.3–0.5 mm with ~0.2 mm gaps — **finalize against the chosen fab stackup**, do not assume.

## 5. Ground Requirements
- **Solid, unbroken ground on layer 2** under the module RF section and the entire GCPW.
- Module's exposed ground pad: **array of ground vias** to L2 plane (per Espressif reference).
- No high-speed/motor/PWM traces under the RF line or antenna keepout.
- Star/funnel motor-return currents **away** from the RF ground region ([10 §8](10_Routing_Guide.md)).

## 6. Keepout Zones
| Zone | Rule |
|------|------|
| Module antenna end (-1-H4) | **No copper** (all layers) under/around the on-module antenna; extend keepout to board edge per Espressif (typically ≥ several mm) |
| U.FL & RF trace | no copper pour gaps; ground only, no signals crossing |
| Antenna far-field | keep metal (battery, motors, U.FL antenna body) out of the immediate near-field |
| Under module | follow Espressif "restricted area" drawing exactly |

**Conflict note RF-1:** With the **two central optical apertures** and a large **battery beneath/around** the board, a clean antenna keepout was hard at 25×25 mm; the **32 mm proto** gives enough edge length to place module + antenna at one **board edge**, battery offset, optical-flow+ToF on the **opposite (bottom) side** ([09](09_Component_Placement.md)).

## 7. Antenna Placement
- Put the **module's antenna edge / U.FL** at a **PCB corner or edge**, pointing **outward**, away from battery and motors.
- For the hovering sphere, antenna should sit where the mechanical shell doesn't detune it (no nearby metal/carbon).
- U.FL pigtail routed with strain relief; antenna fixed to the shell, not floating.

## 8. EMI Risks (internal)
| Source | Victim | Mitigation |
|--------|--------|------------|
| Motor PWM (16–24 kHz + harmonics, di/dt) | RF, IMU, ToF, I²C | flyback diodes, gate series R, tight motor loops, ground separation, LDO isolation |
| Switching edges on long motor traces | radiated EMI / desense | minimize loop area, keep on VSYS layer near FETs |
| WS2812B 800 kHz data | I²C/RF | short data line, series R ~220–470 Ω |
| USB D+/D− | RF | length-matched, away from RF, ESD |

## 9. EMC Risks (external / compliance)
| Risk | Note |
|------|------|
| Radiated emissions (motor brush/PWM noise) | coreless DC motors are brush-type → broadband noise; add **per-motor 0.1 µF + optional small series ferrite** at motor terminals |
| Conducted on USB | input π-filter + ESD |
| Regulatory | using a **pre-certified ESP32-C3 module** carries modular RF approval, but **final product still needs BIS/EMC** in India and FCC/CE if exported — schedule + cost impact ([13](13_Project_Risk_Report.md), [01 OQ-11](01_Project_Requirement_Analysis.md)) |

## 10. Range Optimization
- Use external IPEX antenna (per spec) for best link budget; keep antenna clear of battery/motor metal.
- Solid ground reference + correct keepout = realized vs theoretical gain.
- Firmware: appropriate TX power, BLE/Wi-Fi coexistence tuning, antenna orientation in mechanical design.
- Keep the **3.3 V rail clean** (motor noise on supply directly desenses RX) — this is the most common real-world range killer in motor+RF boards.

## 11. RF Design Checklist (for schematic/PCB phases)
- [ ] MCU variant fixed (-1U vs -1-H4) → RF chain or not ([01 OQ-04](01_Project_Requirement_Analysis.md))
- [ ] 50 Ω GCPW width computed from final stackup
- [ ] RF trace < 5 mm, no vias, no stubs
- [ ] L2 solid ground under RF, stitched
- [ ] Module restricted-area keepout honored (all layers)
- [ ] Antenna/U.FL at edge, away from battery/motors
- [ ] Motor noise isolated from RF ground + 3.3 V rail
- [ ] Per-motor EMI caps placed
- [ ] ESD on USB
- [ ] Certification path agreed with client

---

### RF gate
RF is **low-risk if the pre-matched module + external antenna are used and the keepout/ground rules are followed**, but **placement was the binding constraint at 25×25 mm** (RF-1, now eased by the 32 mm proto) and the **MCU -1U Robu stock is unconfirmed** ([01 OQ-04](01_Project_Requirement_Analysis.md)). Carried to [09](09_Component_Placement.md) and [14](14_Design_Readiness_Review.md).
