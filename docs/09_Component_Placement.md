# 09 — Component Placement Engineering

**Project:** Techcrus "Light Dome" · 25×25 mm, double-sided, 4-layer · 7 June 2026
**Cross-refs:** [06 RF](06_RF_Design_Guide.md) · [08 PCB Plan](08_PCB_Design_Plan.md) · [10 Routing](10_Routing_Guide.md) · [05 Power](05_Power_Architecture.md)

> Placement is the **highest-risk PCB activity** here: a fixed-center ToF, a 219 mm² module, an RF keepout, a high-current FET cluster, and full-perimeter I/O all compete on 625 mm²/side (R-01, RF-1). The order and constraints below are non-negotiable inputs to layout.

---

## 1. Priority Placement Order (hard → soft)
1. **VL53L4CD** — *exact board center, bottom, facing down* (spec-fixed, immovable).
2. **ESP32-C3 module + antenna/U.FL** — board edge, antenna outward, keepout honored.
3. **USB-C** — opposite/free edge, mechanically anchored.
4. **4× AO3400A** — near their motor output pads (sphere geometry: 1 base + 3 sides).
5. **IMU (ICM-42688-P)** — near board center-of-mass, rigid, axis-aligned.
6. **Power cluster** (TP4056, LDO, protection, fuel gauge, soft-latch) — near battery input.
7. **WS2812B** — visible edge.
8. **Battery connector / solder tabs** — edge, balanced mass, heavy-current short path.
9. **Passives** — local to their ICs.
10. **Castellated I/O** — fill perimeter.

## 2. Critical Placement Constraints
| Constraint | Rule | Source |
|------------|------|--------|
| ToF position | geometric center, bottom side, optical axis ⟂ board, facing ground | FR-07 |
| ToF aperture | clear FoV, no copper/mask/silk/parts in cone, shell window | [07 §5](07_Schematic_Design_Plan.md) |
| RF keepout | module antenna/U.FL region copper-free per Espressif | [06 §6](06_RF_Design_Guide.md) |
| Module ground | exposed-pad via array to L2 | [06 §5](06_RF_Design_Guide.md) |
| Motor loops | FET ↔ motor pad ↔ flyback ↔ VSYS tight | [10 §9](10_Routing_Guide.md) |
| IMU | low vibration, near CoM, no flex/stress | [07 §4](07_Schematic_Design_Plan.md) |
| Thermal | TP4056/LDO/FETs spread + copper + vias | [05 §9](05_Power_Architecture.md) |
| Mass balance | symmetric for the hovering sphere | [01 §0](01_Project_Requirement_Analysis.md) |
| Passives | 0603, hand-reworkable spacing | NFR-07 |

## 3. Optical Sensor (ToF) Positioning — the anchor
- **Bottom side, exact center (12.5, 12.5 mm).** Everything else places around it.
- **Conflict:** the ESP32 module (~219 mm²) cannot also occupy center → module goes **top**, ToF **bottom**, vertically offset so the module footprint doesn't overlap the ToF aperture/connector keepout.
- **Aperture handling:** local soldermask opening; **no copper pour directly under FoV on bottom**; coordinate **shell window/hole** with mechanical. Avoid optical crosstalk from nearby shiny copper/silk — add a dark/keepout ring.
- **Flatness:** ToF must sit coplanar (tilt → range error); keep large reflow parts off the immediate underside opposite it to avoid warp.

## 4. ESP32 Positioning
- **Top side, one edge/corner**, antenna end pointing **outward to board edge**, away from battery + motors.
- Honor Espressif **restricted/keepout** drawing exactly; via-stitch the module ground pad.
- Decoupling caps hugging the module VDD pins.
- Keep USB D+/D−, I²C, motor PWM **out** from under the antenna keepout.

## 5. USB Positioning
- **Board edge, opposite the antenna** (mechanical access + RF separation).
- **Anchor:** use connector's through-hole/SMT tabs; reinforce pads; consider edge cutout so the plug shell doesn't overhang the 25 mm outline.
- ESD array immediately at the connector; D± route short to module.

## 6. Battery Connector Positioning
- **Edge**, short heavy-copper path to protection/VSYS (peak ~10 A, [05 §7](05_Power_Architecture.md)).
- **JST-PH likely under-rated** → prefer **solder tabs/pads** for current + weight ([05 PA-2](05_Power_Architecture.md), [01 OQ-07](01_Project_Requirement_Analysis.md)).
- Cell sits **off-board** (≈30×20×6 mm) — placement must allow the larger cell to mount on the sphere without shadowing ToF/antenna.

## 7. Motor Output Positioning
- 4 motor pads matching **sphere geometry: 1 base + 3 sides** → distribute toward 4 board regions/edges so wires reach the motors with minimal length and balanced mass.
- Each **AO3400A adjacent to its motor pad**; flyback Schottky + 0.1 µF right there; tight loop to VSYS/return.
- Keep motor traces off the RF/IMU/3.3 V regions.

## 8. Thermal Considerations
- **Spread** TP4056, LDO, and the 4 FETs — do not cluster all heat in one corner.
- Thermal vias under TP4056 pad and FET drains into L2/L3 copper as heatspreader.
- Keep heat sources away from the **IMU** (thermal gradient → gyro bias drift) and the battery.

## 9. RF Considerations
- Antenna/U.FL at a **corner**, metal-free near-field; no battery/motor wiring crossing the antenna zone.
- Solid L2 ground under the whole RF path; motor return funneled away ([06 §5](06_RF_Design_Guide.md)).

## 10. Placement Diagrams

**Top side (L1) — conceptual (origin bottom-left, mm):**
```
 (0,25)----------------------------------(25,25)
   |  [ESP32-C3 MODULE]        [WS2812B] |
   |  [U.FL/ANT keepout]                 |
   |   · decaps                  · IMU   |   <- IMU may be bottom; shown ref
   |                                     |
   |        (12.5,12.5 = CENTER)         |
   |        ┌───────────────┐            |
   |        │ ToF aperture  │ (bottom)   |
   |        └───────────────┘            |
   |  [LDO][FuelGauge]   [TP4056]        |
   |  [latch][prot]      [USB-C ====]    |
 (0,0)-----------------------------------(25,0)
        ^ castellated I/O around entire perimeter ^
```

**Bottom side (L4) — conceptual:**
```
 (0,25)----------------------------------(25,25)
   |  [Q1 AO3400A]              [Q2]      |
   |   D1 flyback               D2        |
   |          ┌───────────────┐          |
   |          │  VL53L4CD     │ CENTER   |
   |          │  (facing down)│          |
   |          └───────────────┘          |
   |        [ICM-42688-P near CoM]       |
   |  [Q3]                       [Q4]     |
   |   D3                        D4       |
 (0,0)-----------------------------------(25,0)
```
*Diagrams are schematic intent, not final coordinates. Final XY set in layout against keepouts.*

```mermaid
flowchart TB
    C((CENTER 12.5,12.5<br/>ToF bottom, down))
    subgraph Top
      M[ESP32 module<br/>+ U.FL @ corner]
      U[USB-C @ edge]
      P[Power cluster:<br/>TP4056/LDO/FG/latch]
      L[WS2812B @ edge]
    end
    subgraph Bottom
      T[VL53L4CD center]
      I[IMU near CoM]
      Q[4x AO3400A near motor edges]
    end
    M --- C
    U --- P
    T --- C
    Q --- C
    I --- C
```

## 11. Placement risk register
| ID | Risk | Mitigation |
|----|------|------------|
| PL-1 | Module + ToF + USB + antenna won't co-fit | double-sided, module top / ToF bottom, USB edge cutout |
| PL-2 | Antenna keepout vs battery/motor metal | antenna at corner, battery offset |
| PL-3 | ToF optical crosstalk | aperture ring, no shiny copper in FoV, shell window |
| PL-4 | Heat near IMU → gyro drift | thermal spread + distance |
| PL-5 | Mass imbalance affects hover | symmetric heavy-part placement |
| PL-6 | 0603 + LGA on both sides → courtyard crowding | careful courtyards, DFA review ([08 §10](08_PCB_Design_Plan.md)) |

---

### Placement gate
Placement is the **binding feasibility constraint** of the whole project. Recommend an **early placement-only DRC/mechanical mockup** before routing. Blocking inputs: ToF form (bare vs breakout, [01 OQ-03](01_Project_Requirement_Analysis.md)), MCU variant ([01 OQ-04](01_Project_Requirement_Analysis.md)), battery connector ([01 OQ-07](01_Project_Requirement_Analysis.md)). Carried to [14](14_Design_Readiness_Review.md).
