# Optical Sensor Review — Light Dome 40×55 4-Layer (Phase 7)

🔄 **2026-07-02** — Phase-7 optical-agent report, assembled verbatim (organization only). **U5 PMW3901 (BOTTOM, ring c=13.487,27.508) · U12 VL53L3CX ToF (BOTTOM, ring c=19.99,27.508).**

**OVERALL VERDICT: CONDITIONAL PASS.** Both downward optical sensors are mechanically well placed (BOTTOM side, board-centre, far from every edge/screw/motor) and **fully routable with zero part moves — placement stays FROZEN.** The conditions are documentation/parity/routing-plan items, none require moving a part. No CRITICAL "needs-a-move" finding.

> ✅ **CLOSED (R2-F7, 2026-07-02):** finding **F2 below is resolved** — `verification/00_ENGINEERING_VERDICT.md` L83 records C1 as **FIXED 2026-07-01** (U12.2 re-netted from +3V3 to GNDA in the live schematic, wire 804ac39c…, verified) and the routing baseline confirms U12.2 → GNDA @ (20.79, 26.708) L2. The ToF VCSEL ground is correct; **only a cheap re-confirm remains at drive time — do NOT hold routing.** F2 is retained below as the historical record.

---

## 0. GROUND TRUTH — the r5.5/r4.7 "ring overlap" paradox, RESOLVED

The task flagged a possible ring overlap. Computed from the frozen JSONs (`net_pad_map.json`, `placement_live_mm.json`):

| Radius convention | Source | U5↔U12 edge-gap | Verdict |
|---|---|---|---|
| **2.5 mm / 2.5 mm** | `directive.json` L321/L328 ("2.5mm ring"), `PHASE2_LAYOUT_RULEBOOK.md` R18 ("≥2.5–3 mm ring"), `FLOORPLAN.md` L44/60/61 | **+1.503 mm** (clean channel) | **OPERATIVE — this is the real keep-out** |
| 5.5 mm / 4.7 mm | `docs/46` L25, task header, mechanical-constraints INPUT A item 1 | **−3.697 mm OVERLAP** | **NOT a literal keep-out** |

Center-to-center = **6.503 mm** (both at y=27.508). `board_state_pre_routing.json` contains **0 drawn keep-out regions and 0 arcs** — the rings exist only as design intent, so the authority is the directive/rulebook.

**Why r5.5/r4.7 CANNOT be the copper/via keep-out (three independent proofs):**
1. **Self-contradiction:** U5's own escape pads sit at r = 2.65–3.29 mm and U12's at r = 0.80–1.79 mm from their centres. An "r5.5 no-copper" ring would forbid the sensor's own pads — impossible.
2. **Frozen placement disproves it:** the design *deliberately* placed the sensor HF decaps on TOP **inside** the r5.5/r4.7 envelope — C17 at 2.51 mm from U12, C22/C23/C24 at 3.56–4.29 mm from U5 (docs/46 §5 "moved to TOP directly above the supply pads, via-fed"). If R18's "both layers" applied at r5.5/r4.7, all four decaps would violate. They don't violate the 2.5 mm ring (nearest foreign part C17 = 2.51 mm, first value **just outside** 2.5 mm — a deliberate ring-edge placement).
3. **Geometry:** two independent keep-outs cannot overlap by 3.7 mm.

**Resolution / ground truth:** the operative optical keep-out is **r ≈ 2.5 mm per sensor** (foreign parts + silk + stitching-vias clear). The **r5.5/r4.7 figures are the sphere-shell optical-window / FoV-cone envelope**, a documentation reference — NOT a copper keep-out. **ACTION (docs owner, not routing): correct `docs/46` L25 to "2.5 mm optical keep-out ring; r5.5/r4.7 = shell FoV window"** so routing does not inherit an impossible constraint. INPUT-C §6 already routes on the correct basis ("31 sensor pads sit inside the rings — their B.Cu escapes are unavoidable; only forbid vias in the FoV-cone centre").

## 1. Mechanical suitability — PASS

Both sensors are BOTTOM-side, floor-facing (correct for a down-looking optical-flow + ToF stack seeing through the sphere shell). Layer confirmed `BOTTOM`, rot 0 for both (`placement_live_mm.json`).

| Check | U5 PMW3901 | U12 VL53L3CX | Rule/limit |
|---|---|---|---|
| 2.5 mm ring clear of **foreign parts** (both layers) | nearest foreign part C23 @ **3.56 mm** (TOP) | nearest foreign part C17 @ **2.51 mm** (TOP) | ≥2.5 mm ✓ |
| 2.5 mm ring clear of same-layer BOTTOM parts | R33 @ 6.96, U9 @ 6.99, U8 @ 7.24 | R10 @ 5.40, R9 @ 5.54 | clear ✓ |
| Ring→nearest board edge | **10.99 mm** (west) / 24.99 mm (y) | **17.49 mm** (x) / 24.99 mm (y) | far from edge ✓ |
| Ring→nearest M2 screw (r2.0 head / r2.6 KO) | **≈23.5 mm** (to 3.5,3.5) | ≈26 mm | ≫ 2.6 mm ✓ |
| USB edge (y=0) / motor edge (y=55) distance | 25.0 / 24.99 mm | 25.0 / 24.99 mm | both far ✓ |
| U12 ≤4 mm from board centre (20,27.5) — client req | — | **0.01 mm** (exact centre) ✓ | RULEBOOK R18 ✓ |

**Sphere-shell view cone:** both sensors are within x13.5–20, y27.5 = board centre, ≥7.99 mm from the nearest edge even at the ring rim, so the downward FoV cones (PMW3901 ~42°, VL53L3CX 25°) are not clipped by the board rim or M2 hardware. **Silk:** docs/46 §7.2 keeps refdes off the rings (sensor labels sit at the ring boundary); verified 0 silk-in-ring in the placement audit (docs/46 L149-150).

## 2. Routing feasibility — CONDITIONAL PASS (tight but works; no move)

All pads of both sensors are on **B.Cu (layer 2)**. Net count reaching each sensor (from `net_pad_map.json`):
- **U5 (11 signal/power pads + EP):** SPI_SCLK, SPI_MOSI, SPI_MISO, OF_CS, OF_INT, +1V8, OF_VREG, +3V3(×2: U5.3 VDDIO, U5.7 NRESET-tie), GNDA(×3: U5.1/21/29-EP). SPI+CS+INT pads (U5.15–19) are on the **EAST** face (x=16.137); power/GNDA (U5.1–7) on the **WEST** face (x=10.837).
- **U12 (11 pads):** I2C_SDA(U12.9), I2C_SCL(U12.10) on the **SOUTH/SE** face; TOF_XSHUT(U12.5), TOF_INT(U12.7) **SW/S**; +3V3(U12.1/11) **EAST**; GNDA(U12.2/3/4/6/12) around the ring.

**Escape plan (all on B.Cu, no via inside either FoV cone):**
- The **north corridor at R33 (10.998, 21.006)** is the single entry for the MCU→sensor bundle. R33.1 (GNDA) is at y=21.759 = the GNDA island's north edge (island bbox y21.8–37.7, INPUT-C §6). SPI/I2C drop their one TOP→BOTTOM via **north of the rings (y<25.0)**, then run on B.Cu south into the pads — **no via lands in a ring**.
- **Inter-ring channel = 1.503 mm** (U5 east ring-edge x=15.987 → U12 west ring-edge x=17.490). U5's east SPI pads at x=16.137 sit **0.15 mm outside** the U5 ring edge; their 0.2 mm escapes run due-north up this channel, staying clear of both FoV cones. This is the **tightest optical-adjacent routing on the board** but a 0.2 mm trace + 0.15 mm clearance fits. **Condition:** keep U5 east-pad escapes at x 16.0–16.4, exiting north; forbid any via in x15.99–17.49 / y25.0–30.0.
- I2C tail enters U12 from the **east/SE** (from U6/U7 + pull-ups R9/R10 at x=25.2) into U12.9/10 — pads already face that way; no ring crossing.

**Verdict:** feasible on 4 layers with the planned single-via-per-net cross-layer drops (INPUT-C forecast: U5/U12 signals = 1 via each). The "one narrow north corridor" flag (INPUT A) is **NOT infeasible** — it is tight but sufficient. Not a CRITICAL finding.

## 3. Noise isolation — PASS

Switching aggressors vs the BOTTOM sensor cluster (nearest sensor centre):

| Aggressor | Nearest approach | Isolation |
|---|---|---|
| Motor FETs Q1–Q4 (di/dt drains, TOP) | **Q2 @ 16.26 mm**, Q3 16.35, Q1 17.48, Q4 18.81 | ≥16 mm, opposite layer ✓ |
| M1–M4 switched-node copper (TOP) | **C4.1 (M2) @ 16.23 mm** | ≥16 mm ✓ |
| Flyback D1–D4 (SMA, TOP) | D2 @ 19.16 mm | ≥19 mm ✓ |
| Motor terminals CN1–CN8 (TOP) | ≥25.3 mm | far ✓ |

Sensors (BOTTOM, y=27.5) and the entire motor block (TOP, y≥43.7) are separated by **≥16 mm laterally AND by two solid inner planes** (In1 GND + In2 VSYS) that shield the bottom cluster from top-side dV/dt. PWM gate lines route down the outer columns, not across the sensor island (docs/46 §5). **Coupling to the sensors is negligible.** The only ≤10 mm VSYS approach is the quiet DC In2 plane under the sensors (a reference, not an aggressor).

## 4. Ground return / GNDA integrity — PASS (with 1 parity check)

- Both sensors return to **GNDA**: U5 has 3 GNDA pads (U5.1/21/29-EP), U12 has 5 GNDA pads (U12.2/3/4/6/12). GNDA total = 26 pads.
- **Single-point star tie at R33 (0Ω, BOTTOM), R33.1 GNDA @ (10.998, 21.759)** — at the island's north boundary, exactly where SPI/I2C enter, so signals reference GNDA after the tie (clean star, docs/46 §5). Do NOT stitch GNDA to GND anywhere else.
- Keep the **GNDA B.Cu pour continuous under both sensors** for return-path integrity; the r2.5 FoV cones punch two holes in it but the pour still surrounds the pads — do not sever it with the optical apertures (INPUT-C §6).
- **PARITY CHECK (feeds §6):** routing baseline `net_pad_map.json` has **U12.2 (AVSSVCSEL) = GNDA** — i.e. the verification/00 C1 fix is already assumed applied. The live schematic C1 flag says U12.2 is still on **+3V3** (datasheet doc: "CRITICAL WRONG — 0 V across VCSEL, ToF cannot range"). **Confirm the live schematic has been corrected to GNDA before routing to this baseline**, or the ToF is dead and one GNDA pad is mis-assigned. *(See status note in the header: completeness review found this already FIXED 2026-07-01 — tracked as R2-F7.)*

## 5. Power / decoupling — CONDITIONAL PASS

Decap→pin distances (cap on TOP, sensor pad on BOTTOM → via-fed cross-layer loop):

| Rail / pin | Decap | Pad-to-pad distance | Assessment |
|---|---|---|---|
| U12 +3V3 (AVDD/AVDDVCSEL, U12.1/11) | **C17** (TOP) | **0.83 mm** | excellent ✓ |
| U5 OF_VREG (U5.4, internal-reg bypass — the critical node) | **C23 / C24** (TOP) | **1.71 / 1.82 mm** | good ✓ (via-fed) |
| U5 VDDIO +3V3 (U5.3) | **C22** (TOP) | **3.52 mm** | marginal (L6 wants ≤2 mm) |
| U5 VDD +1V8 (U5.2, core, abs-max 2.1 V) | **C20** (BOTTOM, at U9 LDO out) | **7.97 mm** (C21 @ 11.6 mm) | **far — no local VDD bypass** |

- **+1V8 supply:** U9 ME6211C18 LDO at (13.487, 34.493) BOTTOM, fed from +3V3; +1V8 net = only 4 pads (U9 out, U5.2, C20.1, C21.1), all BOTTOM, ~6 mm B.Cu run. Current is **8–9 mA** (docs/05 §4a) → the 8 mm decap distance is electrically tolerable (IR/L trivial at 8 mA) but **deviates from PixArt "100 nF+1 µF close to VDD."** Since the critical VREG node is well-bypassed (1.7 mm), function is fine.
- OF_VREG (U5.4) is bypass-only ("do not load" per datasheet) — correctly served by C23/C24.
- **Finding (LOW, next-rev):** add a local 100 nF at U5.2 (+1V8 VDD) and pull C22 closer to U5.3 if optical-flow supply noise appears. **Cannot be actioned now** — placement is frozen and adding/moving a cap breaks netlist parity → next schematic rev. Accept for proto.

## 6. VL53L3CX vs spec'd VL53L4CD (open decision M1) — routing-neutral, BOM sign-off needed

- Live part `VL53L3CXV0DH/1` (LCSC C1864163) vs doc-intent VL53L4CD. Per the datasheet-compliance doc: the VL53L0X/L1X/L3CX/L4CD family **shares the identical 12-lead optical footprint and pinout** (I²C, 3.3 V, XSHUT pin5, GPIO1 pin7), both default I²C 0x29. **The swap is pin-for-pin — ZERO routing impact**; the 12-pad map I reviewed is valid for either part. Differences are functional only (VL53L3CX = multi-target histogram ~3 m, **higher VCSEL current**; VL53L4CD = ≤1.3 m ultra-low-power) and firmware/ULD-API.
- **Routing note:** VL53L3CX's higher pulsed VCSEL current makes the **dedicated 100 nF at pin 1 (AVDDVCSEL)** more important — C17 at **0.83 mm** already provides an excellent shared bypass; a dedicated pin-1 cap is a next-rev nicety.
- **Action:** client/BOM sign-off that VL53L3CX is the intended shipped part (M1). No routing change either way.

---

## Findings summary (verdict-style)

| # | Sev | Ref | Issue | Fix (no part move) |
|---|---|---|---|---|
| F1 | MED | docs/46 L25 | Ring radius doc conflict: 5.5/4.7 mm overlaps by 3.7 mm; operative ring is 2.5 mm | Correct docs/46 to "2.5 mm keep-out; 5.5/4.7 = shell FoV window." Route on 2.5 mm basis. |
| F2 | ✅ CLOSED | U12.2 | Baseline net = GNDA; live-schematic C1 flag was +3V3 (ToF dead if unfixed) | **RESOLVED (R2-F7):** verification/00 L83 records U12.2 → GNDA **FIXED 2026-07-01, verified**; baseline confirms GNDA. Cheap re-confirm at drive time only. |
| F3 | MED | U5 escape | Inter-ring channel only 1.503 mm; U5 east SPI pads 0.15 mm off ring edge | Route U5.15–19 escapes at x16.0–16.4 due-north; no via in x15.99–17.49 / y25–30. |
| F4 | LOW | U5.2 | +1V8 VDD nearest decap (C20) 7.97 mm away; no local bypass | Accept for proto (8 mA rail); add local 100 nF at U5.2 next rev. |
| F5 | LOW | U5.3 | VDDIO decap C22 at 3.52 mm (>L6 2 mm) | Accept; via-fed, quiet rail. |
| F6 | INFO | U12 | VL53L3CX vs VL53L4CD BOM | Pin-for-pin, routing-neutral; get BOM sign-off (M1). |
| — | RULE | U5/U12 | FoV-cone via keep-out + continuous GNDA pour under sensors | No stitching/signal via in either r2.5 ring; keep GNDA pour surrounding both. |

**No finding requires a component move. Placement remains FROZEN.**

## Key decisions

- GROUND TRUTH: the operative optical keep-out is r=2.5 mm per sensor (directive.json L321/L328, RULEBOOK R18, FLOORPLAN) — NOT the r5.5/r4.7 in docs/46 L25. Center-to-center is 6.503 mm: 2.5/2.5 rings give a clean +1.503 mm gap; 5.5/4.7 would OVERLAP by 3.697 mm (impossible). Proven three ways: (a) sensor's own pads sit at r up to 3.29 mm so r5.5 no-copper is self-contradictory, (b) frozen placement deliberately put TOP decaps C17/C22/C23/C24 inside the r5.5/r4.7 envelope, (c) board_state has 0 drawn keep-outs.
- Both sensors correctly BOTTOM-side, floor-facing, at board centre (U12 exactly 0.01 mm from 20,27.5). 2.5 mm rings clear of foreign parts (nearest C17 2.51 mm / C23 3.56 mm), ≥10.99 mm from edges, ≥23.5 mm from M2 screws — FoV cones unobstructed. Mechanical: PASS.
- Routing feasible with zero part moves: all pads on B.Cu, single via-per-net cross-layer drop north of the rings at the R33 corridor, escapes on B.Cu. Tightest spot = 1.503 mm inter-ring channel where U5 east SPI pads (x16.137) sit 0.15 mm off the ring edge — workable with 0.2 mm traces, no via in the FoV cones.
- Noise isolation excellent: nearest motor aggressor Q2 at 16.26 mm, all Mx copper ≥16.23 mm, on the opposite layer shielded by In1 GND + In2 VSYS planes.
- GNDA star-tie is clean: single 0R R33 at island north edge (10.998, 21.759); both sensors return via GNDA (U5 3 pads, U12 5 pads); keep the B.Cu GNDA pour continuous under both sensors around the FoV apertures.
- VL53L3CX vs VL53L4CD is pin-for-pin (shared 12-lead footprint/pinout, I2C 0x29) — ZERO routing impact; needs only BOM sign-off.
- Overall verdict CONDITIONAL PASS: placement mechanically sound and routable, no move needed, placement stays FROZEN.

## Risks

- U12.2 (AVSSVCSEL) net-parity risk: routing baseline net_pad_map has it on GNDA (C1 fix assumed applied) but the live schematic C1 flag says it is still on +3V3 — if unfixed the ToF has 0 V across its VCSEL and cannot range, and one GNDA pad is mis-assigned. MUST confirm the live schematic is corrected to GNDA before routing to this baseline. *(Tracked OPEN as R2-F7 — completeness review found it already FIXED 2026-07-01 per verification/00 L83.)*
- docs/46 L25 (r5.5/r4.7) will propagate an impossible overlapping/no-copper keep-out into downstream routing if taken literally; must be corrected to the 2.5 mm operative ring plus a separate shell-FoV-window label, or routing agents may reject the frozen placement.
- Inter-ring escape channel is only 1.503 mm and U5's east SPI pads sit 0.15 mm off the ring edge — a routing agent that widens these traces or drops a via in x15.99–17.49 / y25–30 will graze the U5/U12 FoV cones. Enforce via keep-out in both r2.5 cones.
- PMW3901 +1V8 VDD (U5.2) has no local bypass — nearest +1V8 cap C20 is 7.97 mm away at the U9 LDO output. Acceptable for an 8 mA rail but deviates from datasheet; cannot be fixed now (placement frozen, adding a cap breaks parity). Add a local 100 nF at U5.2 next rev if optical-flow supply noise appears.
- VL53L3CX (live) vs VL53L4CD (spec) still needs client/BOM sign-off (M1); routing bakes the live 12-pad footprint in. Pin-compatible so routing-safe, but the VL53L3CX's higher VCSEL pulse current raises the value of a dedicated pin-1 (AVDDVCSEL) 100 nF (currently shared C17 at 0.83 mm is adequate).
- GNDA island shaping (separate flag) must keep its pour continuous under both sensors while the two r2.5 FoV apertures punch holes in it — a poorly shaped relief could break the sensor return path or force a fast net across the GNDA slot.

**Files referenced (absolute):** `/home/nijo/Music/Prototyping PCB techcrus/pcb_routing/baseline/net_pad_map.json`, `.../pcb_routing/baseline/placement_live_mm.json`, `.../pcb_routing/baseline/board_state_pre_routing.json`, `.../pcb_placement/redo/directive.json`, `.../pcb_placement/redo/FLOORPLAN.md`, `.../pcb_placement/redo/PHASE2_LAYOUT_RULEBOOK.md`, `.../docs/46_PCB_Placement_Redo_Report.md`, `.../docs/datasheets/PMW3901MB-TXQT.md`, `.../docs/datasheets/VL53L3CX.md`.
