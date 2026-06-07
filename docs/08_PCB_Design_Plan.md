# 08 — PCB Design Plan

**Project:** Techcrus "Light Dome" · 25×25 mm · 7 June 2026
**Cross-refs:** [04 BOM](04_BOM_Selection.md) · [05 Power](05_Power_Architecture.md) · [06 RF](06_RF_Design_Guide.md) · [09 Placement](09_Component_Placement.md) · [10 Routing](10_Routing_Guide.md) · [11 Manufacturing](11_Manufacturing_Guide.md)

> **Headline feasibility:** On-board footprint sum ≈ **580 mm²** ([04 §2](04_BOM_Selection.md)) vs **625 mm² per side**. **Double-sided assembly is mandatory**, and a **4-layer stack** is strongly recommended to meet RF + high-current + density + the central ToF aperture simultaneously (R-01).

---

## 1. Board Dimensions
| Param | Value |
|-------|-------|
| Outline | **25 × 25 mm ± 1.5 mm** (NFR-01) |
| Shape | square; corners may be rounded for sphere fit |
| Usable/side | ~625 mm² minus keepouts |
| Center | **reserved for ToF aperture, bottom side, facing down** (FR-07) |
| Mounting | sphere-shell standoffs/holes per mechanical (TBD with client) |
| Thickness | **0.8 mm** recommended (weight + stiffness trade) |

## 2. Layer Recommendation
**Recommended: 4-layer.** 2-layer is *possible* but rejected for this density/RF/current combination.

| Option | Verdict | Why |
|--------|---------|-----|
| 2-layer | ❌ not recommended | no clean RF reference, weak power/ground, no room to route ~15 nets + high current under module |
| **4-layer** | ✅ **selected** | solid ground reference for RF, dedicated VSYS/3.3 V copper, routing density, thermal spreading |
| 6-layer | ➖ overkill | cost/weight unjustified at this node |

## 3. Stackup Recommendation (4-layer, 0.8 mm)
```
L1 (top)    : Signal + RF + most components            [0.035mm Cu]
   prepreg  : ~0.10 mm  (thin → enables 50Ω GCPW + impedance control)
L2 (inner1) : GROUND plane (solid, RF reference)       [0.035mm Cu]
   core     : ~0.50 mm
L3 (inner2) : POWER (VSYS pour + 3.3V pour) + routing   [0.035mm Cu]
   prepreg  : ~0.10 mm
L4 (bottom) : Signal + ToF(center) + some components    [0.035mm Cu]
```
- **L2 solid ground** directly under L1 RF → clean 50 Ω reference ([06 §4](06_RF_Design_Guide.md)).
- **L3 carries VSYS high-current pour** (motor rail) + 3.3 V island; keep VSYS pour away from RF region.
- Ask the fab (JLCPCB/PCBPower/local — *PCB fab is not the same as the Robu component constraint*) for **exact dielectric heights** to finalize impedance widths.
- **Copper:** 1 oz outer; consider **2 oz** if motor-current density demands (cost/etch trade, [10 §5](10_Routing_Guide.md)).

## 4. Ground Strategy
- **L2 = continuous ground reference** (do not cut under RF/IMU/USB).
- **Star/funnel** motor return currents on L3/L4 back to the battery negative **without** crossing the RF/analog ground island; single-point join `GNDA`↔`GND`.
- **Ground vias:** stitch L1↔L2↔L4 generously, especially around RF, module pad, USB, and motor loops.
- ToF analog ground tied at its local star.

## 5. Power Plane Strategy
- **VSYS:** wide pour/plane on L3 feeding the 4 FETs + LDO input + WS2812B; bulk caps (22 µF) at the FET cluster and LDO.
- **3.3 V:** local pour/island on L3 near MCU + sensors; heavy decoupling.
- Keep **motor VSYS pour physically segregated** from the 3.3 V/RF region to limit noise coupling ([06 §8](06_RF_Design_Guide.md)).

## 6. Placement Strategy (summary; detail in [09](09_Component_Placement.md))
- **Top (L1):** ESP32 module + RF/U.FL at one edge; USB-C at opposite edge; LDO + charger + fuel gauge clustered near battery input; WS2812B at a visible edge.
- **Bottom (L4):** **ToF dead-center facing down**; 4 MOSFETs distributed near their motor output pads/edges; IMU near board CoM.
- **Edges:** castellated I/O all around (FR-17).
- Heavy/tall parts balanced for the sphere's mass distribution.

## 7. Routing Strategy (summary; detail in [10](10_Routing_Guide.md))
- RF first (shortest, 50 Ω). Then power/motor (widest copper). Then buses (I²C/SPI). Then misc.
- Motor loops tight; return paths controlled; no signals under RF/antenna keepout.
- I²C/SPI short, away from motor traces; USB length-matched.

## 8. Manufacturing Constraints (summary; detail in [11](11_Manufacturing_Guide.md))
| Param | Target (choose a capable fab) |
|-------|------|
| Min trace/space | 0.127 mm (5 mil) typical; 0.1 mm if needed |
| Min via | 0.3 mm drill / 0.6 mm pad (or laser µvia if fab supports) |
| Passive size | **0603 min** (NFR-07) — *not* 0402 |
| Assembly | **double-sided SMT + reflow**, stencil; LGA/QFN need paste control |
| Finish | **ENIG** (fine-pitch LGA/QFN + flatness) |

## 9. DFM Checklist
- [ ] All passives **0603** (replaceable) — no 0402/0201
- [ ] Min trace/space ≥ fab capability with margin
- [ ] Via sizes manufacturable; no acid traps; teardrops on small pads
- [ ] Annular ring adequate; no tangential vias
- [ ] LGA/QFN (ICM-42688, MAX17048) pads per datasheet + paste mask reduction
- [ ] TP4056/LDO thermal pad with correct paste windows + thermal vias (tented/plugged to avoid solder wicking)
- [ ] Soldermask slivers between fine pins avoided
- [ ] Courtyards respected; no overlapping placements top/bottom causing reflow issues
- [ ] Panelization with rails + fiducials for assembly ([11](11_Manufacturing_Guide.md))
- [ ] Edge castellations dimensioned for plating + depanel
- [ ] ToF optical aperture: no mask/copper obstruction; window defined
- [ ] Silkscreen legible (may be sparse at this density)

## 10. DFA Checklist
- [ ] Polarized parts oriented consistently; pin-1 marks on silk + fab layer
- [ ] Adequate component-to-component spacing for nozzle/feeder
- [ ] Tall/heavy parts (USB-C, U.FL, module) placed for nozzle access + not shadowing fine parts
- [ ] Double-sided: heavier/larger parts on the side reflowed first; bottom-side parts within mass limits for second reflow (or glue)
- [ ] Fiducials (global + local for LGA) present
- [ ] Test points accessible for ICT/flying-probe ([12](12_Validation_Test_Plan.md))
- [ ] Connector mechanical anchoring (USB-C tabs)
- [ ] Battery connector/solder tabs accessible and strain-relieved
- [ ] Single panel orientation; tooling/fiducial clearance

## 11. Board-level diagram
```mermaid
flowchart TB
    subgraph TOP[Top L1]
      ESP[ESP32 module + RF/U.FL @ edge]
      USB[USB-C @ opposite edge]
      PWR[LDO + TP4056 + fuel gauge + latch]
      LED[WS2812B @ visible edge]
    end
    subgraph BOT[Bottom L4]
      TOF[VL53L4CD — exact center, down]
      MOS[4x AO3400A near motor pads]
      IMU[ICM-42688-P near CoM]
    end
    subgraph EDGE[Perimeter]
      CAST[Castellated I/O — all GPIO/rails]
    end
```

---

### PCB gate
Plan is feasible **only** with double-sided 4-layer assembly; the **central ToF aperture vs module/antenna keepout vs battery** is the hardest placement problem (R-01, RF-1). Detailed in [09](09_Component_Placement.md). Carried to [14](14_Design_Readiness_Review.md).
