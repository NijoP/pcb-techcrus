# 09 — Component Placement Engineering

**Project:** Techcrus "Light Dome" · **32 × 32 mm prototype** (25 × 25 mm = Rev-B), double-sided, 4-layer · 7 June 2026 · **Updated 9 June 2026 (client call + constraint audit)**
**Cross-refs:** [06 RF](06_RF_Design_Guide.md) · [08 PCB Plan](08_PCB_Design_Plan.md) · [10 Routing](10_Routing_Guide.md) · [05 Power](05_Power_Architecture.md)

> Placement is the **highest-risk PCB activity** here: a **fixed-centre optical-flow sensor (PMW3901) PLUS an adjacent down-facing ToF (two optical apertures)**, a 219 mm² module, an RF keepout, a high-current FET cluster (now ≤2 motors/channel), and full-perimeter I/O all compete on **~1,024 mm²/side (32 mm proto; was 625 mm²/side at 25 mm, which did not close — [16 C-1](16_Engineering_Constraints_Verdict.md))** (R-01, RF-1). The order and constraints below are non-negotiable inputs to layout.

> **🔄 9 Jun 2026 update:** the **exact board centre is now the PMW3901 optical-flow aperture** (client: "optical flow at the exact centre of the bottom"); the **VL53L4CD ToF moves to immediately adjacent**. Two down-facing optical windows + the optical-flow **lens standoff** make the centre the binding constraint — the client's **prototype size relief** helps. Motor FETs now sized for **2 motors each**.

---

## 1. Priority Placement Order (hard → soft)
1. **PMW3901 optical-flow** — *exact board centre, bottom, facing down* (client-fixed, immovable) — needs lens standoff + aperture.
2. **VL53L4CD ToF** — *immediately adjacent to centre, bottom, facing down* — its own aperture.
3. **ESP32-C3 module + antenna/U.FL** — board edge, antenna outward, keepout honored.
4. **USB-C** — opposite/free edge, mechanically anchored.
5. **4× AO3400A** (each ≤2 motors) — near their motor output pads (sphere geometry: 1 base + 3 sides).
6. **IMU (ICM-42688-P)** — near board center-of-mass, rigid, axis-aligned.
7. **Power cluster** (TP4056, LDO, protection, fuel gauge, master latch) — near battery input.
8. **WS2812B** (top light dome) — visible edge.
9. **Battery connector / solder tabs** — edge, balanced mass, heavy-current short path.
10. **Passives** — local to their ICs.
11. **Castellated I/O** — fill perimeter.

## 2. Critical Placement Constraints
| Constraint | Rule | Source |
|------------|------|--------|
| Optical-flow position | **exact geometric centre**, bottom side, optical axis ⟂ board, facing ground (+lens standoff) | FR-07 |
| ToF position | **adjacent to centre**, bottom side, optical axis ⟂ board, facing ground | FR-07b |
| Optical apertures (×2) | clear FoV each, no copper/mask/silk/parts in either cone, **two shell windows** | [07 §5/§5b](07_Schematic_Design_Plan.md) |
| RF keepout | module antenna/U.FL region copper-free per Espressif | [06 §6](06_RF_Design_Guide.md) |
| Module ground | exposed-pad via array to L2 | [06 §5](06_RF_Design_Guide.md) |
| Motor loops | FET ↔ motor pad ↔ flyback ↔ VSYS tight | [10 §9](10_Routing_Guide.md) |
| IMU | low vibration, near CoM, no flex/stress | [07 §4](07_Schematic_Design_Plan.md) |
| Thermal | TP4056/LDO/FETs spread + copper + vias | [05 §9](05_Power_Architecture.md) |
| Mass balance | symmetric for the hovering sphere | [01 §0](01_Project_Requirement_Analysis.md) |
| Passives | 0603, hand-reworkable spacing | NFR-07 |

## 3. Central Optical Sensors (optical-flow + ToF) Positioning — the anchor
- **PMW3901 optical-flow at the bottom-side EXACT centre (12.5, 12.5 mm)** (client-fixed); **VL53L4CD ToF immediately adjacent** (a few mm off-centre). Everything else places around this pair.
- **Conflict:** the ESP32 module (~219 mm²) cannot occupy centre → module goes **top**, the **two optical sensors bottom**, vertically offset so the module footprint doesn't overlap either aperture/connector keepout.
- **Aperture handling (×2):** local soldermask openings for **both** sensors; **no copper pour directly under either FoV on bottom**; coordinate **two shell windows/holes** with mechanical. Add dark/keepout rings; keep the two optical cones from cross-illuminating (optical-flow LED vs ToF VCSEL crosstalk).
- **Optical-flow standoff:** PMW3901 needs a **lens + focus distance** to the ground — this adds **height** below the board and constrains the shell; verify the standoff against the sphere geometry.
- **Flatness:** both must sit coplanar (tilt → range/flow error); keep large reflow parts off the immediate underside opposite them to avoid warp.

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
   |        │ optical aperts │(bottom:   |
   |        │ flow+ToF      │ ×2 windows)|
   |        └───────────────┘            |
   |  [LDO][FuelGauge]   [TP4056]        |
   |  [latch][prot]      [USB-C ====]    |
 (0,0)-----------------------------------(25,0)
        ^ castellated I/O around entire perimeter ^
```

**Bottom side (L4) — conceptual:**
```
 (0,25)----------------------------------(25,25)
   |  [Q1 AO3400A ≤2 mot]       [Q2]      |
   |   D1 flyback               D2        |
   |        ┌─────────────────────┐      |
   |        │ PMW3901 optical-flow │CENTER|
   |        │ (exact ctr, down)    │      |
   |        │  + VL53L4CD ToF ◄adj │      |
   |        └─────────────────────┘      |
   |        [ICM-42688-P near CoM]       |
   |  [Q3]                       [Q4]     |
   |   D3                        D4       |
 (0,0)-----------------------------------(25,0)
```
*Diagrams are schematic intent, not final coordinates. Final XY set in layout against keepouts.*

```mermaid
flowchart TB
    C((CENTER 12.5,12.5<br/>optical-flow bottom, down))
    subgraph Top
      M[ESP32 module<br/>+ U.FL @ corner]
      U[USB-C @ edge]
      P[Power cluster:<br/>TP4056/LDO/FG/master latch]
      L[WS2812B light dome @ edge]
    end
    subgraph Bottom
      OF[PMW3901 optical-flow exact center]
      T[VL53L4CD ToF adjacent]
      I[IMU near CoM]
      Q[4x AO3400A near motor edges, ≤2 motors each]
    end
    M --- C
    U --- P
    OF --- C
    T --- C
    Q --- C
    I --- C
```

## 11. Placement risk register
| ID | Risk | Mitigation |
|----|------|------------|
| PL-1 | Module + ToF + USB + antenna won't co-fit | double-sided, module top / ToF bottom, USB edge cutout |
| PL-2 | Antenna keepout vs battery/motor metal | antenna at corner, battery offset |
| PL-3 | Optical crosstalk (ToF VCSEL ↔ optical-flow LED, and from cover) | aperture rings, no shiny copper in either FoV, two shell windows, optical baffle between cones |
| PL-7 | **Two centre apertures + optical-flow lens standoff** crowding | resolved on **32 mm proto**; optical-flow at exact centre, ToF just off-centre; mechanical shell with two windows + standoff |
| PL-4 | Heat near IMU → gyro drift | thermal spread + distance |
| PL-5 | Mass imbalance affects hover | symmetric heavy-part placement |
| PL-6 | 0603 + LGA on both sides → courtyard crowding | careful courtyards, DFA review ([08 §10](08_PCB_Design_Plan.md)) |

---

### Placement gate
Placement is the **binding feasibility constraint** of the whole project. Recommend an **early placement-only DRC/mechanical mockup** before routing. Blocking inputs: ToF form (bare vs breakout, [01 OQ-03](01_Project_Requirement_Analysis.md)), MCU variant ([01 OQ-04](01_Project_Requirement_Analysis.md)), battery connector ([01 OQ-07](01_Project_Requirement_Analysis.md)). Carried to [14](14_Design_Readiness_Review.md).
