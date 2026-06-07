# 14 — Design Readiness Review (DRR)

**Project:** Techcrus "Light Dome" · 7 June 2026
**Review type:** Pre-schematic gate (no schematic/PCB produced — per project rules)
**Reviewer role:** Principal Hardware Architect
**Cross-refs:** [01](01_Project_Requirement_Analysis.md)–[13](13_Project_Risk_Report.md)

---

## 1. Design Completion Percentage

| Domain | Doc | Completion | Note |
|--------|-----|:----------:|------|
| Requirement analysis | [01](01_Project_Requirement_Analysis.md) | **90 %** | complete pending purpose confirmation (OQ-01) |
| System architecture | [02](02_System_Architecture.md) | **85 %** | sound; GPIO/IMU-bus to finalize (AF-1) |
| Component research | [03](03_Component_Research.md) | **80 %** | Robu-grounded; 3 parts need confirmation |
| BOM | [04](04_BOM_Selection.md) | **80 %** | costs est.; AVL locked to Robu; 5 actions open |
| Power | [05](05_Power_Architecture.md) | **75 %** | bracketed by motor-current/battery-C unknowns |
| RF | [06](06_RF_Design_Guide.md) | **80 %** | strategy set; variant + keepout to fix |
| Schematic plan | [07](07_Schematic_Design_Plan.md) | **85 %** | block intent complete; capture-ready after blockers |
| PCB plan | [08](08_PCB_Design_Plan.md) | **80 %** | 4-layer stack defined; fab to confirm Z |
| Placement | [09](09_Component_Placement.md) | **65 %** | **binding risk**; needs mockup |
| Routing | [10](10_Routing_Guide.md) | **80 %** | rules ready; depends on placement |
| Manufacturing | [11](11_Manufacturing_Guide.md) | **85 %** | buildable at capable house |
| Validation | [12](12_Validation_Test_Plan.md) | **90 %** | full test plan ready |
| Risk | [13](13_Project_Risk_Report.md) | **90 %** | register complete |

> **Overall pre-schematic engineering readiness: ≈ 80 %.**
> The package is **architecturally complete and decision-justified**, but **not yet schematic-locked** because of a small set of client-dependent blockers (below). This is the correct, expected state for a pre-capture design review.

```mermaid
pie title Pre-schematic readiness
    "Complete & justified" : 80
    "Blocked on client answers" : 13
    "Needs placement mockup" : 7
```

## 2. Unknowns
| # | Unknown | Owner | Impact |
|---|---------|-------|--------|
| 1 | Product purpose (hover vs static) | Client | battery C, control authority, certification |
| 2 | Motor stall/hover current + battery C-rating | Client/test | power, copper, protection, connector |
| 3 | ESP32 **-1U** availability on Robu | Client/procurement | RF chain, weight, placement |
| 4 | VL53L4CD bare reflow part vs breakout on Robu | Client/procurement | placement, weight, assembly |
| 5 | Battery connector + cell envelope | Client/mechanical | current, mass, fit |
| 6 | Certification scope (BIS/FCC/CE) | Client | schedule, cost |
| 7 | Robu live prices/stock at PO time | Procurement | cost, lead time |

## 3. Assumptions (carried, see [01 §14](01_Project_Requirement_Analysis.md))
A-01 hovering sphere · A-02 ICM-42688-P (not MPU6050) · A-03 VL53L4CD ToF · A-04 TP4056 + DW01A/8205A · A-05 MAX17048 fuel gauge · A-06 4× AO3400A low-side unidirectional · A-07 0603 passives · A-08 LDO=logic-only / motors on VSYS · A-09 USB2.0 native · A-10 4-layer · A-11 weight excl. battery · A-12 8520/0615 coreless.

## 4. Open Questions (consolidated — **client to answer**)
**Blocking (must answer before capture):**
- **OQ-01** Product purpose? · **OQ-04** ESP32 -1U vs -1-H4? · **OQ-06** Motor current + battery C? · **OQ-07** Battery connector/envelope? · **OQ-03** ToF bare vs breakout?

**Important (answer before layout finalize):**
- **OQ-05** Motor direction (uni vs reverse/brake)? · **OQ-09** WS2812B vs SK6812? · **OQ-08** Fuel-gauge IC vs ADC? · **OQ-12** "All pins" scope? · **OQ-11** Certification scope?

**Minor:** OQ-02 (IMU — assumed resolved to ICM-42688-P), OQ-10 (latch vs deep-sleep behavior).

## 5. Items Blocking Schematic Design
| Blocker | From | Resolution |
|---------|------|------------|
| ESP32 variant (-1U/-1-H4) | OQ-04 | RF chain present or not |
| Motor direction topology | OQ-05 | low-side vs H-bridge → FET count/nets |
| IMU bus (SPI vs I²C) | AF-1 | finalize GPIO map |
| Fuel gauge IC vs ADC | OQ-08 | net + part |
| RGB part choice | OQ-09 | WS2812B vs SK6812 |

➡ With these five answered, **[07 Schematic Plan](07_Schematic_Design_Plan.md)** can proceed to capture.

## 6. Items Blocking PCB Design
| Blocker | From | Resolution |
|---------|------|------------|
| **Fit feasibility on 25×25 mm** | T-1 | **full-scale placement mockup** ([09](09_Component_Placement.md)) |
| ToF form factor (bare/breakout) | OQ-03 | central placement + aperture |
| Battery connector + cell envelope | OQ-07 | edge placement, copper, mechanical |
| Motor current magnitude | OQ-06 | copper/plane/via sizing ([10 §5](10_Routing_Guide.md)) |
| Mechanical shell interface | OQ-01/mech | mounting, ToF window, antenna location |
| Final fab stackup | fab | 50 Ω GCPW width, impedance ([06 §4](06_RF_Design_Guide.md)) |

## 7. What is already solid (de-risked)
- ✅ Robu-grounded component selections for **every** block, with reject rationale ([03](03_Component_Research.md)/[04](04_BOM_Selection.md)).
- ✅ Two-rail power topology + protection + soft-latch defined ([05](05_Power_Architecture.md)/[07](07_Schematic_Design_Plan.md)).
- ✅ RF strategy with pre-certified module + keepout/impedance rules ([06](06_RF_Design_Guide.md)).
- ✅ 4-layer stackup, ground/power strategy, DFM/DFA checklists ([08](08_PCB_Design_Plan.md)).
- ✅ Routing class rules incl. high-current planes + motor isolation ([10](10_Routing_Guide.md)).
- ✅ Manufacturing + full Pass/Fail validation plan ([11](11_Manufacturing_Guide.md)/[12](12_Validation_Test_Plan.md)).
- ✅ Quantified risk register with mitigations ([13](13_Project_Risk_Report.md)).
- ✅ Two contradictions resolved (IMU; optical sensor) with documented reasoning.

## 8. Final Engineering Verdict

The concept is **electrically coherent and buildable** as a nano-drone-class stabilized illuminated sphere, and the design package is **decision-complete at ~80 %**. However, it carries **three 🔴 critical risks** — **(T-1) physical fit on 25×25 mm**, **(B-1) battery high-current capability**, and **(S-1) the 5-day design timeline** — plus a short list of **client-dependent blockers**. None are fundamentally unsolvable, but **schematic capture should not begin until the five blocking open questions are answered and a placement mockup confirms fit.** Proceeding before that risks a guaranteed re-spin (C-3) — unacceptable on the stated schedule and budget.

## 9. GO / NO-GO Recommendation

> ### 🟡 **CONDITIONAL GO ("GO on conditions")**
>
> **GO** to finalize design **immediately after** the following are cleared:
>
> 1. **Client answers blocking OQs:** OQ-01 (purpose), OQ-03 (ToF form), OQ-04 (ESP32 variant), OQ-06 (motor current + battery C), OQ-07 (battery connector).
> 2. **Full-scale placement mockup** proves all parts + central ToF + antenna keepout + I/O co-fit on 25×25 mm double-sided (clears T-1).
> 3. **High-C 1S cell + current-rated connector** specified (clears B-1/B-3).
> 4. **Schedule re-planned** to a realistic phase-gated timeline (clears S-1/S-3).
>
> **NO-GO** for *immediate* schematic/PCB capture under the current 5-day timeline with open blockers — that path leads to a re-spin.
>
> **Confidence once conditions met:** High. The engineering is sound; the gating items are answerable in days, not weeks.

### Recommended next actions (in order)
1. Client review meeting → answer the 5 blocking OQs.
2. Placement mockup (½–1 day) → confirm T-1.
3. Lock AVL + pre-order long-lead Robu parts.
4. Re-baseline schedule.
5. Begin schematic capture per [07](07_Schematic_Design_Plan.md) → layout per [08](08_PCB_Design_Plan.md)/[09](09_Component_Placement.md)/[10](10_Routing_Guide.md) → build per [11](11_Manufacturing_Guide.md) → validate per [12](12_Validation_Test_Plan.md).

---

*End of pre-schematic engineering design package. No schematic, PCB, EasyEDA, KiCad, or Altium files were generated, per project rules.*
