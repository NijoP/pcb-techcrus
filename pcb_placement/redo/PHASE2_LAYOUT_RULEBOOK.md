# Light Dome — PCB Placement Rulebook (40×55 portrait, 4-layer)

Frame: x 0→40 (L→R), y 0→55 (top→bottom). Corner M2 keep-outs r2.6 at (3.5,3.5)(36.5,3.5)(3.5,51.5)(36.5,51.5). Grid origin = board (0,0). All parts snap to a **0.5 mm coarse grid**; fine passives to **0.25 mm**. "Looks engineered" = rows share centrelines, rotations are one of {0,90,180,270}, and each functional block is a visible rectangle.

**Footprint correction (orchestrator):** CN1–CN8 and BT1/BT2 are `CONN-SMD_5017` single-pad wire-solder terminals (3.4×1.8 mm, 1 pad). Channel pairs: CN1+CN5 (M1+VSYS), CN2+CN6, CN3+CN7, CN4+CN8. ESP32-C3-MINI-**1U** = IPEX antenna → no PCB-antenna keep-out; keep the U.FL corner near a board edge for cable access.

## 1. Connector discipline (edges, mouth, cable direction)
1. **USBC1 mouth flush to the top edge (y=0):** connector body ends ≤0.3 mm past y=0, opening faces −Y (off-board). Never inboard.
2. **All motor wire terminals CN1–CN8 in ONE straight row on the bottom edge (y=55),** pads facing +Y (off-board), wire entry off the board; bodies ≤0.5 mm from edge; every terminal on the same Y.
3. **CN row pitch uniform:** pairs (M-out + VSYS return) per channel on a constant pitch; row centred on x=20, clear of corner keep-outs (x≥6, x≤34).
4. **Battery tabs BT1/BT2 on one edge, together,** near the protection/charger cluster; solder-tab pads face outboard, ≥1.5–2 mm relief from board edge for the wire bend.
5. **Group connectors by cable exit:** power/charge (USBC1) top; motor loads (CN1–8) bottom; battery on a side edge near its cluster. No connector mid-board. Keep ≥5 mm "strain zone" behind every connector free of tall parts.
6. **Button SW1 on a long edge or top edge,** actuator reachable, ≥1 mm from edge, plunger facing out; not buried between tall parts.

## 2. Visual order (rows, centrelines, rotation)
7. **Every passive belongs to a row or column** sharing a centreline within **±0.05 mm**. No lone diagonal parts.
8. **0603 passive pitch ≥1.7 mm** centre-to-centre in a row; prefer one orientation per row.
9. **Rotations one of {0,90,180,270}** with consistent pin-1 direction inside a block; rotate parts to current flow.
10. **Decap/series caps aligned to their IC's pad pitch** so they share the IC's grid lines.
11. **Polarity parts (LEDs, diodes) point the same way within a block.**

## 3. Functional block layout (anchor + satellites)
12. **One anchor IC per block, satellites hug it** on the anchor's grid.
13. **Decap-on-pin:** every IC decoupling cap ≤2.0 mm from the power pin it serves (HF ≤1.5 mm), same layer as the pin where possible.
14. **Block boundaries visible:** ≥1.5 mm empty gutter between adjacent functional blocks.
15. **Partition by noise:** charger+USB (top), MCU (upper-mid), sensors (centre, bottom layer), motors (bottom third). Highest di/dt farthest from sensors (≥10 mm from U5/U12).
16. **RF:** -1U IPEX — no antenna keep-out needed; keep the U.FL corner accessible near an edge.

## 4. Both-layer usage (4-layer double-sided reflow)
17. **Bottom layer is a first-class placement surface — target ≥25–35 % of small passives on bottom** (prior 4 % rejected). Decaps/pull-ups/gate-Rs under their top-side IC.
18. **Mandatory bottom parts:** U5 optical-flow, U12 ToF; **U12 ≤4 mm from board centre (20,27.5)**; lens keep-out clear of parts/vias both layers, ≥2.5–3 mm ring.
19. **Never on bottom:** USBC1, CN1–8, BT1/BT2, SW1, tall parts. Bottom = light SMD only (double-sided reflow retention).
20. **Dome LEDs U2/U3 on TOP,** symmetric about x=20 if possible, visible to the dome.
21. **No tall-body top/bottom overlap conflicts;** bottom SMD clears any top-side tab solder area by ≥1 mm.

## 5. Assembly / DFA numbers
22. **Courtyard-to-courtyard:** machine SMD ≥0.25 mm; hand-rework parts ≥0.5 mm; different-height neighbours ≥0.5 mm; tweezer access ≥1.0 mm around hand-placed fine parts.
23. **Body-to-board-edge ≥0.5 mm** (SMD), **≥1.0 mm for load-bearing terminals**; nothing inside r2.6 corner keep-outs.
24. **Strain zone:** ≥5 mm clear behind CN1–8 and USBC1; ≥2 mm side clearance for wire dressing.
25. **Fiducials:** 3 global (1 mm Cu / 2 mm mask), non-collinear, ≥5 mm from edges, clear of keep-outs (gerber-time item).
26. **Test points:** GND ×2, VBAT, VSYS, 3V3, SWD/UART on free bottom area; pad ≥1.0 mm, spacing ≥2.0 mm.
27. **MOSFETs + 10 A path parts get ≥0.5 mm extra courtyard** for copper and rework heat.

## 6. Silkscreen conventions
28. **Refdes 1.0 mm height / 0.15 mm stroke,** outside the body, readable at 0°/90° only, never under a part.
29. **Pin-1 / polarity silk marks** for USBC1, all LEDs, all diodes, ICs; align marks to a consistent block corner.
30. **Block labels in silk:** "M1..M4", "USB", "BATT", "ToF↓", "FLOW↓" — the board self-documents.
31. **Terminal labels (+/−, M1..M4, VSYS)** beside each 5017 pad.

## 7. Grid discipline
32. **0.5 mm grid for all component origins; 0.25 mm for fine passives.** Verify every placed X/Y is a multiple of 0.25.
33. **Shared reference lines:** define block centrelines on the grid and place to them.

## 8. The 4× identical motor channel pattern
34. **Design ONE channel cell (FET + gate-R + pulldown + flyback + bulk + terminal pair), translate it 3× along +X** — byte-identical stamped copies.
35. **Channel pitch = terminal-pair pitch** so each channel sits directly above its own CN pair on the bottom edge; four blocks line up as 4 rectangles.
36. **Uniform gate-drive geometry** in every channel; channels distinguishable only by refdes.

---
Acceptance test (all must pass): 0 parts off-grid; rotations deliberate; USBC1 & CN1–8 flush to their edges with mouths off-board; U5+U12 on bottom, U12 ≤4 mm from centre; bottom-layer passive share ≥25 %; 4 motor channels geometrically identical; every block a labeled rectangle with ≥1.5 mm gutters.
