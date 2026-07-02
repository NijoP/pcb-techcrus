# 46 — Light Dome PCB Placement REDO (Production-Grade Floorplan)

**Date:** 2026-07-02 · **Board:** 40 × 55 mm portrait, 4-layer (F.Cu / In1 GND / In2 VSYS / B.Cu), 108 parts
**Tool:** EasyEDA Pro V3.2.148 live project `6bc5d40…` PCB1 (board **saved**) · **Stage:** PLACEMENT ONLY — no routing
**Supersedes:** `docs/45_PCB_Placement_Report.md` (that placement was **client-rejected** — "looks autorouted, not engineered")

---

## 1. Verdict

### ✅ PLACEMENT APPROVED — READY FOR ROUTING (do not route without explicit go-ahead)

| Gate (Phase 13 checklist) | Result |
|---|---|
| USB connector fully accessible | ✅ mouth flush at top edge (body y 0.13–6.63, opening off-board; was **facing into the board** before) |
| Battery pads easy to connect | ✅ BT1/BT2 right edge, 1.28 mm relief, **nothing between the tabs** (C29 relocated) |
| VSYS pads accessible | ✅ CN5–8 in the uniform bottom-edge terminal row |
| Connectors near board edges | ✅ USB top / battery right / 8 motor-wire terminals bottom row / SW1 left edge |
| Soldering clearance | ✅ 0 gaps < 0.25 mm; CN pad-to-pad 1.72 mm (pads rotated 90° so the wire lies along the pad) |
| Rework clearance | ✅ min courtyard gap ≥ 0.25 mm, hand-critical parts ≥ 0.4 mm |
| Tweezer access | ✅ worst same-layer gap 0.25–0.5 mm only in 28 machine-placed pairs |
| No silkscreen overlap | ✅ feasible (0.8 mm refdes plan; silk-over-pad check at gerber time) |
| No component overlap | ✅ **0 real pad-geometry overlaps** (independent audit, component-rotation-aware) |
| Functional blocks grouped | ✅ 10 zones; every support passive with its host IC |
| Sensor requirements | ✅ U5 optical-flow BOTTOM; U12 ToF BOTTOM at exact centre (20, 27.5); optical rings r5.5/r4.7 **empty** |
| Top/bottom used efficiently | ✅ TOP 79 / BOTTOM 29 (was 92/16); sensors + decap grids on BOTTOM |
| Density balanced | ✅ no cell > ~50 % local fill; no dead zones (centre-top reserved = via/routing corridor) |
| Ready for routing | ✅ routing forecast MODERATE, airwire −15 % vs rejected placement, no blockers |
| M2 mounting holes | ✅ **0 parts within r2.6** of any hole (CN re-pitch eliminated the earlier soft-trade) |

---

## 2. Why the old placement was rejected (Phase 1 evidence)

Full report: `pcb_placement/redo/PHASE1_REJECTION_REPORT.md`. Highlights (all measured):
- **USBC1 mouth faced INTO the board** (rot-0 footprint has its signal row toward the mouth-opposite side; at (12, 4.1) rot 0 the mating face pointed +y) — a cable could never plug in.
- CN1–CN8 motor terminals scattered mid-board (edge distance 4–15 mm, 25 mm spread).
- 0 of 67 passives shared any row/column; 107/108 parts at rotation 0° — the autorouter-look signature.
- Bottom layer 4 % used while TOP was crammed (min neighbour 1.3 mm).
- Motor channel parts shredded (flyback → FET up to 18 mm).

## 3. How the redo was built (swarm pipeline)

1. **Phase 1** – rejection critique agent + deterministic metrics (alignment entropy, edge distances, group spread).
2. **Phase 2** – industry-research agent → 36-rule placement rulebook (`PHASE2_LAYOUT_RULEBOOK.md`).
3. **Phase 3** – constraint-solver agent → 10-zone floorplan + machine-readable directive (`FLOORPLAN.md`, `directive.json`): 55 anchors, stamped motor-channel template, row plans, keep-outs.
4. **Phases 4–8** – three parallel block-design agents (logic-top / power-island / sensor-island) produced exact coordinates for the remaining 53 passives (decap-on-pin, computed from real pad offsets).
5. **Phases 9–11** – deterministic integrator (`redo/integrate.py`): 108/108 coverage, gate-R↔FET net-verified, 0 overlaps → applied to the live board over CDP → **real-geometry re-audit** (positions from pads, never attrs).
6. **Phase 12** – 5-agent cross-review (mechanical, DFM, routing-prediction, PI/SI/EMI/thermal, human-look) → 9 fixes applied + re-audited (see §5).
7. **Phase 13** – final checklist (§1), board saved.

## 4. Final floorplan (as built)

```
 x0        10        20        30      40
 +----------------------------------------+ y0
 | D7 D8 D9   [USBC1 mouth]     U2 U3 R11 |   status LEDs | USB-C flush | dome LEDs
 | R36-R38     D6 / R26 R27               |   (ESD+CC under the connector)
 |  [U4 ESP32]           [U7 PCF8574]     |   MCU left | expander right
 |                     R30 C11 U6 R13     | y21
 |[SW1]  C22          C17   D5 U10  [BT1] |   button | sensor decaps (TOP, via-fed)
 |       C23  (U5) (U12)    R29     [BT2] |   charger + fuel gauge + battery tabs
 |       C24   BOTTOM SENSORS   U11 Q5    |   protection at the tabs
 |            C32 C10 C9 LDO1 R32 U13 Q6  | y37  3V3 LDO bank | pwr ctrl + P-FET
 |            C2 C1 [C36 bulk] C37/R21/C26| y41  VSYS reservoir at the load
 |  Q1   .  Q2   .  Q3   .  Q4   .        | y44  4 IDENTICAL channels @7.5mm:
 |  [D1]    [D2]    [D3]    [D4]          | y46  FET row / flyback row (≤3mm)
 |  R3 R4   R5 R6   R7 R8   R1 R2         | y48  gate-R + pulldown row
 |  CN1 CN5 CN2 CN6 CN3 CN7 CN4 CN8       | y52.75  terminal row: rot 90, pitch 3.5,
 +----------------------------------------+ y55     gaps 1.72, edge 0.53, M2 clear
BOTTOM: U5 (13.5,27.5) + U12 (20,27.5 = centre) in empty optical rings; U8 IMU + U9 1V8 LDO
+ R33 GNDA tie at the island's north boundary (11,21); ESP32 decap grid under U4; U7
pull-ups/decaps under U7; USB VBUS caps under the connector. TOP 79 / BOTTOM 29.
```

## 5. Cross-review outcomes (Phase 12)

| Reviewer | Verdict | Must-fix → resolution |
|---|---|---|
| Mechanical/DFA | CONDITIONAL | C29 was wedged 0.4 mm between battery tabs → **moved to (36.5, 32)** |
| DFM (JLC) | CONDITIONAL | CN pads 0.11 mm from routed edge + corner keep-out intrusion → **CN row rotated 90°, pitch 3.5, y 52.75** (edge 0.53, M2 ≥ 2.6, gaps 1.72 — solves mech's bridge-risk too); USBC1 shell 0.12 mm overhang → **y 3.25→3.5**; fiducials proposed (5.5,6)/(22.5,31.5)/(5,40) |
| Routing prediction | MODERATE, no blockers | +3V3 must be a B.Cu pour (In2 is VSYS, not 3V3); In1 GNDA relief + R33-only stitch; ~184 vias est.; airwire −15 % vs rejected |
| PI/SI/EMI/thermal | CONDITIONAL | R33 GNDA tie → **moved to island north boundary (11, 21)** where SPI/I²C enter; stranded sensor HF decaps → **C22/C23/C24 (OF_VREG + 3V3) and C17 to TOP directly above U5/U12 supply pads, via-fed (0.9–1.3 mm lateral)**; WS2812 local decap = **schematic-scope advisory** (adding a part breaks netlist parity — next rev, same as status-LED precedent) |
| Human look | ALMOST → nudges applied | R9/R10 outside U12 ring visual; R34/R35 into a 2×2 with C33/C34; LDO reservoir bank aligned (C32/C10/C9 columns) |

**Routing-stage notes carried forward:** route PWM gate lines down the outer columns (not across the In1 GNDA relief); windowpane stencil for the 10 × 5017 wire pads; refdes silk at 0.8 mm; Q5/Q6 need pour + thermal vias to In2; USB D± 90 Ω over solid In1.

## 6. Artifacts

| File | Contents |
|---|---|
| `pcb_placement/redo/placement_final_redo.json` | Canonical final coordinates (live readback) |
| `pcb_placement/redo/PLACEMENT_TABLE_REDO.md` | Readable table by zone |
| `pcb_placement/redo/placement_redo.json` | Commanded plan + provenance |
| `pcb_placement/redo/directive.json`, `FLOORPLAN.md` | Solver directive + zone map |
| `pcb_placement/redo/PHASE1_REJECTION_REPORT.md`, `PHASE2_LAYOUT_RULEBOOK.md` | Phase 1–2 deliverables |
| `pcb_placement/redo/integrate.py` | Integrator/validator (re-runnable) |
| `pcb_placement/redo/render_top.png`, `render_bottom.png` | Final real-geometry renders |
| `pcb_placement/redo/0*_*.png` | Before/after screenshots |

**Tooling gotcha recorded:** EasyEDA Pro V3.2.148 — `pcb_PrimitiveComponent.modify({rotation})` works and reads back, but **pad-level `rotation` attrs stay stale/None** and pad shapes stay in the part-local frame; any real-geometry audit must derive pad orientation from the *component* rotation (`redo/integrate.py` and the audit in this session do this). Assembly CPL must still be exported from EasyEDA, not from JSON.

---

## 7. 🔄 2026-07-02 PM — Hand-solder refinement pass (APPLIED + SAVED)

Client accepted §1–§6 as the baseline; a **refinement-only** pass optimized it for manual
assembly (iron + tweezers + flux + magnification). No blocks moved, no connectors/sensors/USB
touched, outline unchanged, no routing.

### 7.1 Spacing — all same-layer courtyard gaps now ≥ 0.49 mm (was: 22 pairs at 0.25–0.5)

32 surgical moves, each ≤ 1.75 mm, validated pairwise against the whole board before applying:

| Fix | Parts | Gap before → after |
|---|---|---|
| LED row re-pitch 2.74→3.0 mm (anchored right, M2-clear 2.62) | D7-D9 + R36-R38 | 0.34 → 0.60 |
| ESD array off the USB-C shell (+0.26 y) | D6 | 0.30 → 0.56 |
| CC resistors clear of ESP32 courtyard + D6 cascade | R26 R27 | 0.45 → 0.70 |
| Bulk cap ↔ P-FET (−0.25 x each) | C36, C1 | 0.35 → 0.60 |
| Protection column −0.25 x (alignment kept) | C31 R31 C38 | 0.39 → 0.64 |
| FS8205A half-step +0.125 x, C12 +0.25 x (both sides balanced) | Q5, C12 | 0.43 → 0.56/0.60 |
| U7 pull-up 2×2 spread (+0.25 x) | R34 R35 | 0.49 → 0.74 |
| IMU divider −0.25 x | R17 | 0.50 → 0.75 |
| FG pull-up moved above U6 | R13 | 0.47 → 0.68 |
| Motor D-row +0.25 y, R-row +0.25 y (stamp preserved, CN row untouched) | D1-D4, R1-R8 | Q↔D 0.47 → 0.72 |

**Documented whitelist (deliberate, unchanged):** D1↔D2↔D3↔D4 at 0.423 (structural 7.5 mm
channel pitch; SMA pads are large with vertical iron access) · U2↔U3 at 0.497 (3.0 mm design
pitch, mil-grid rounding of 0.5).

### 7.2 Silkscreen — full refdes pass (the §1 deferred item, now done)

All **108** designators re-anchored (`alignMode 5` = center), re-sized and re-placed by an
optimizer using **measured text bboxes** (`pcb_Primitive.getPrimitivesBBox` — no font guessing):
ICs/connectors fs40 (1.02 mm), passives fs32 (0.81 mm, JLC-min), stroke 0.15–0.2 mm.
Obstacles: same-side courtyards + board edge 0.25 + M2 screw-head disks r2.0 + optical rings
(bottom silk) + already-placed labels. Sensor labels (U5/U12) sit at the closest legal point on
their ring boundaries (rings must stay silk-free; rings are otherwise empty → unambiguous).
U10 label fs32 rot90 in the U10↔BT1 gap; U13 label fs32 between U11/U13.

### 7.3 Final gate (live readback, real geometry)

| Check | Result |
|---|---|
| Component gaps < 0.49 mm (non-whitelist) | **0** ✓ |
| Refdes-refdes overlap | **0** ✓ |
| Refdes under any component (same side) | **0** ✓ |
| Refdes off-board / M2 screw-head / optical ring | **0 / 0 / 0** ✓ |
| M2 r2.6 & ring keep-outs (components) | **0** ✓ |
| Functional grouping / floorplan / connectors / outline | unchanged ✓ |

**Board saved** in EasyEDA (`pcb_Document.save()` → true). Canonical coordinates:
`redo/placement_refined.json` (supersedes `placement_final_redo.json`); silk plan:
`redo/refdes_silk_plan.json`; renders: `redo/refine_top.png` / `refine_bottom.png`;
editor: `redo/06_refined_editor.png`.

**New tooling fact:** `pcb_PrimitiveAttribute.modify(id,{x,y,rotation,fontSize,lineWidth,alignMode})`
works on Designator attrs; `alignMode:5` = center anchor; `pcb_Primitive.getPrimitivesBBox([id])`
returns exact text extents (fs45 ≈ 27 mil/char advance). This makes silk audits fully deterministic.

**This is the final placement before routing** (routing still needs explicit go-ahead).
