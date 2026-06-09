# 14 — Design Readiness Review (DRR)

**Project:** Techcrus "Light Dome" · 7 June 2026 · **Updated 9 June 2026 (client call)**
**Review type:** Pre-schematic gate (no schematic/PCB produced — per project rules)
**Reviewer role:** Principal Hardware Architect
**Cross-refs:** [01](01_Project_Requirement_Analysis.md)–[13](13_Project_Risk_Report.md) · **[16 Constraints & Verdict](16_Engineering_Constraints_Verdict.md)**

> **🧭 Constraint audit ([16](16_Engineering_Constraints_Verdict.md)), 9 Jun 2026.** A senior HW/PCB review drove two decisions now baked into the package: **board adopted at 32 × 32 mm** (25 mm was infeasible → C-1 resolved) and **OFF made hardware-guaranteed** (C-6). Verdict upgraded to **🟡 CONDITIONAL GO**; remaining blockers are the **peak-current path + high-C cell** and the **motor-control topology**. See §8/§9.

> **🔄 9 Jun 2026 client-call update.** **Resolved:** purpose (hover/"jump", OQ-01), power-switch behaviour (true whole-board master latch, OQ-10), and ESP32 variant **intent** (-1U-N4X — now a Robu-stock question only). **Added scope:** a **PMW3901 optical-flow** sensor at the exact bottom-centre (alongside the ToF), **battery ≤1800 mAh**, **2 motors per channel (≤8)**, **top light dome (two outputs)**. **Net effect:** several blockers closed, but the **optical-flow addition raises the fit/placement and sourcing risk** (T-1↑, new T-3b) — partly offset by the client's **prototype size relief**. Verdict stays **🟡 Conditional GO**.

---

## 1. Design Completion Percentage

| Domain | Doc | Completion | Note |
|--------|-----|:----------:|------|
| Requirement analysis | [01](01_Project_Requirement_Analysis.md) | **93 %** | purpose confirmed (OQ-01 ✓); optical-flow + battery/motor updates folded in |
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
| Risk | [13](13_Project_Risk_Report.md) | **92 %** | register complete; severities reconciled to [16](16_Engineering_Constraints_Verdict.md) |
| Constraints & Verdict | [16](16_Engineering_Constraints_Verdict.md) | **100 %** | senior-engineer audit; C-1…C-12 + verdict |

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
| 1 | ~~Product purpose (hover vs static)~~ — **✅ RESOLVED 9 Jun: hover/"jump"** | Client | — |
| 2 | Motor **per-motor** stall/hover current + battery C-rating (aggregate ~6 A typ/~10 A peak known) | Client/test | power, copper, protection, connector |
| 3 | ESP32 **-1U** availability on Robu (intent confirmed) | Client/procurement | RF chain, weight, placement |
| 4 | **PMW3901 optical-flow + VL53L4CD ToF** bare vs breakout on Robu; **two centre apertures** | Client/procurement | placement, weight, assembly |
| 5 | Battery connector + **≤1800 mAh** cell envelope | Client/mechanical | current, mass, fit |
| 6 | Certification scope (BIS/FCC/CE) | Client | schedule, cost |
| 7 | Robu live prices/stock at PO time | Procurement | cost, lead time |
| 8 | Light/LED count & zones (client said "two outputs") | Client | LED BOM, GPIO/drive |

## 3. Assumptions (carried, see [01 §14](01_Project_Requirement_Analysis.md))
A-01 hovering/"jumping" sphere **(✓ confirmed)** · A-02 ICM-42688-P (not MPU6050) · **A-03 PMW3901 optical-flow (exact centre) + VL53L4CD ToF (adjacent)** · A-04 TP4056 + DW01A/8205A · A-05 MAX17048 fuel gauge (retained vs client ESP32-ADC pref) · A-06 4× AO3400A low-side unidirectional · A-07 0603 passives · A-08 LDO=logic-only / motors on VSYS · A-09 USB2.0 native · A-10 4-layer · A-11 weight excl. battery · A-12 8520/0615 coreless · **A-13 ≤2 motors/channel (≤8) · A-14 ~6 A typ/~10 A peak · battery ≤1800 mAh**.

## 4. Open Questions (consolidated — **client to answer**)
**✅ Resolved by the 9 Jun call:** **OQ-01** (purpose = hover/"jump"), **OQ-10** (true whole-board master latch).

**Blocking (must answer before capture):**
- **OQ-04** ESP32 -1U **Robu stock** (intent confirmed)? · **OQ-06** **per-motor** current + battery C (≤1800 mAh)? · **OQ-07** Battery connector/envelope? · **OQ-03** **PMW3901 optical-flow + VL53L4CD ToF** parts (bare vs breakout) + **two-aperture mechanics**?

**Important (answer before layout finalize):**
- **OQ-05** Motor direction (uni vs reverse/brake; note 2-motors/channel confirmed)? · **OQ-09** WS2812B vs SK6812? · **OQ-08** Keep MAX17048 vs client's ESP32-ADC preference? · **OQ-12** "All pins" scope? · **OQ-11** Certification scope? · **OQ-13** light/LED count & zones?

**Minor:** OQ-02 (IMU — assumed resolved to ICM-42688-P).

## 5. Items Blocking Schematic Design
| Blocker | From | Resolution |
|---------|------|------------|
| ESP32 variant (-1U Robu stock) | OQ-04 | RF chain present or not |
| Motor direction topology | OQ-05 | low-side vs H-bridge → FET count/nets (2 motors/ch confirmed) |
| **Optical-flow + ToF parts/apertures** | OQ-03 | central placement, SPI/I²C nets, two apertures |
| IMU **+ PMW3901** SPI bus / GPIO budget | AF-1 | finalize GPIO map (now tighter) |
| Fuel gauge MAX17048 vs ESP32-ADC | OQ-08 | net + part (client preference) |
| RGB part + count | OQ-09/OQ-13 | WS2812B vs SK6812; how many |

➡ With these answered, **[07 Schematic Plan](07_Schematic_Design_Plan.md)** can proceed to capture.

## 6. Items Blocking PCB Design
| Blocker | From | Resolution |
|---------|------|------------|
| Fit feasibility — **board adopted at 32 × 32 mm** (resolves C-1) | T-1 | confirm via **full-scale placement mockup** at 32 mm ([09](09_Component_Placement.md), [16](16_Engineering_Constraints_Verdict.md)) |
| Optical-flow + ToF form factor (bare/breakout) | OQ-03 | central placement + **two apertures** + lens standoff |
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
- ✅ IMU contradiction resolved; **optical sensing clarified with the client → optical-flow (PMW3901) + ToF (VL53L4CD)** at the bottom-centre.
- ✅ **Client call (9 Jun 2026) folded in**: purpose, power-latch, ESP32 intent, battery 1800 mAh, 2-motors/channel, light dome — see each doc's update banner and [01 §16](01_Project_Requirement_Analysis.md).

## 8. Final Engineering Verdict

The concept is **electrically coherent and buildable** as a nano-drone-class stabilized illuminated sphere, and the design package is **decision-complete at ~80 %**. The **9 Jun 2026 client call confirmed the purpose and power-latch and the ESP32 intent** (closing OQ-01/OQ-10 and narrowing OQ-04), but **added a centre optical-flow sensor**, which raises the fit/placement and sourcing risk.

The **senior-engineer constraint audit ([16](16_Engineering_Constraints_Verdict.md))** drove two decisions now adopted: **the prototype board is 32 × 32 mm** (25 mm was infeasible — C-1 resolved; 25 mm = Rev-B), and **OFF is hardware-guaranteed** (C-6). That clears the area showstopper. The remaining blockers are concrete and bounded: the **~10 A peak-current path** (C-2: 8205A ~6 A, JST ~2 A, plane/copper) plus a **real high-C 1S cell** (C-3), and the **motor-control topology** (C-7: unidirectional + 2-motors-per-channel ≠ 8 independent), which could still force a control/mechanical change. None are fundamentally unsolvable; **schematic capture should begin once the cell/connector and motor topology are confirmed and a 32 mm placement mockup signs off.**

## 9. GO / NO-GO Recommendation

> ### 🟡 **CONDITIONAL GO** — board adopted at **32 × 32 mm**; OFF hardware-guaranteed (per [16](16_Engineering_Constraints_Verdict.md))
>
> **Already cleared:** ✅ purpose (OQ-01), ✅ power-latch behaviour (OQ-10), ✅ **fit — board = 32 × 32 mm (C-1)**, ✅ **hardware-guaranteed OFF (C-6)**.
>
> **GO** to capture **immediately after** these remaining items:
>
> 1. **Re-architect the peak-current path** — solder tabs (not JST), 2 oz + VSYS/GND planes + via farms, **upsized protection FETs**, and a **confirmed high-C 1S cell** (clears C-2/C-3, B-1/B-2/B-3). *Already baked into [net_connection.md](net_connection.md).*
> 2. **Confirm motor-control topology** with client — unidirectional + 2-per-channel vs braking/independent (C-7/OQ-05); a different answer is a control/mechanical redesign.
> 3. **De-risk optical-flow** — PMW3901 vs PAA5100 by hover height; bare vs breakout (C-5/C-4/C-11).
> 4. **Full-scale placement mockup at 32 mm** signs off the two-aperture layout (confirms C-1 in copper).
> 5. **Client answers remaining OQs** (OQ-03, OQ-04, OQ-06, OQ-07) and the **schedule is re-planned** to a phase-gated timeline (clears S-1/S-3/C-12).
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
