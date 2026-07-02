# Light Dome — Phase-1 Placement Rejection Report
**Board:** 40×55 mm portrait, 4-layer, 108 parts. **Frame:** x 0→40 (L→R), y 0→55 (top→bottom). **Verdict: FAIL — re-floorplan required.**
Ground truth: `pcb_placement/PLACEMENT_TABLE.md` + footprint sizes from `placement_input.json` + 2D/3D renders. The client is right: this reads as auto-placement (net-centroid packing), not engineering. Evidence below is measured from table coords × real footprint w/h.

---
### (a) Connector / interface accessibility
- **USBC1 — CRITICAL.** Centre (12.0, 4.2), footprint 9.85×6.50 mm → body spans y=0.95→7.45. The whole shell is **on-board**; 0.95 mm of FR4 sits in front of the mating face and the actual mouth is ~4 mm inboard. A cable physically cannot plug in. Rule: edge-connector opening must cross/overhang the board edge.
- **Motor connectors CN1–CN8 — CRITICAL.** Scattered mid-board, edge gaps **4.08–15.39 mm**, group diagonal spread **25 mm** (x 17.1–34.2, y 31.6–49.8). Wire-solder terminals must sit at a board edge with pads facing out; here every motor wire would have to route *across populated copper* to reach the part. Rule: output/wire connectors at edge, pads facing the wire exit.
- **Battery BT1/BT2 — MED.** (37.5, 8.2)/(37.5, 10.7): only **0.78 mm** from the right edge (not 2.5 mm) — too tight to land a battery-wire solder tab, though the stacked 2.5 mm-pitch column and edge direction are otherwise sane.
- **Button SW1 — HIGH.** (22.4, 8.1): 8.1 mm inboard, edge gap 5.85 mm, ringed by USBC1/D6/status-LEDs (neighbours <2 mm). A 5×5 mm tactile that a user must press is buried. Rule: button reachable from an edge/clear top.
- **Status LEDs D7/D8/D9 — HIGH.** (21.5,3.0)(24.0,1.6)(28.0,6.6): y span 1.6→6.6, x span 21.5→28 — **not a row**; series R36/R37/R38 equally scattered. Indicators must be a visible aligned strip.
- **Dome LEDs U2/U3 — OK-ish.** (2.1,47.5)/(2.0,45.5) TOP left edge, visible; acceptable but not deliberately aligned to a dome opening.

### (b) Solder / rework / tweezer access
- **HIGH.** Nearest-neighbour centre spacing: **min 1.30 mm** (D9↔R37, R37↔decaps), p25 1.68 mm, median 2.24 mm. For 0603 (2.4 mm long) that is edge-to-edge cramming — no tweezer/hot-air clearance, and hand-rework of one part disturbs neighbours. Rule L2: bbox + ≥0.3 mm; no zero-gap cramming.
- **HIGH.** Top-right power/protection cluster (band 19 parts in 20×14 mm) mixes SOT-23 FETs, SMA diodes (7.07 mm) and 0603s with no service lanes.

### (c) Visual order (why it reads machine-packed)
- **CRITICAL (aesthetic/engineering).** Alignment: of **68 two-pad passives, the most that share a rounded X is 2, the most that share a Y is 3** → effectively **zero rows/columns**. L4 wants ≥80 % on a 0.5 mm grid.
- **Orientation never used:** **107/108 parts at 0°**, 1 at 90°. Parts sit at whatever angle a centroid solver dropped them, not aligned to current flow. The 3D render shows passives at random offsets around each IC — the signature of net-centroid auto-placement.
- **No symmetry / repetition:** the 4 motor channels should be 4 identical mirrored blocks; instead they interleave (see (d)). No visual rhythm anywhere.

### (d) Functional grouping & scattered support parts
- **Motor channels shredded — HIGH (L5).** Flyback-to-FET drain distance: D1 4.2, D2 6.9, D3 4.5, **D4 18.0 mm** (rule ≤3 mm — all fail, D4 catastrophic). Bulk **C3 sits 14.4 mm from its FET Q1**; output CN2 9.3 mm and CN4 14.9 mm from their FETs. Channels are not coherent cells.
- **High-current loop not tight — HIGH.** Brief demands BAT→U11→Q5→Q6→VSYS→motor-FETs kept compact TOP-RIGHT. Actual loop spans **y 8.2→49.6 = 41.4 mm tall**; P-FET Q6→VSYS bulk C1 = **15 mm**. A ~10 A path is smeared over the whole right edge → high di/dt loop area, IR drop, EMI.
- **Decaps orphaned (L6/L1):** VSYS/BAT+ bulk and several rail caps target net centroids, not a specific power pin near their IC (e.g. C3 M1-bulk parked at y26.7 among sensor caps).

### (e) Top/bottom layer misuse
- **HIGH.** TOP 92 parts (**35 % dense**) / BOTTOM 16 (**4 %**). The bottom is almost empty. Small decaps for the top-side ICs (ESP32, fuel gauge, expander, motor FETs) should move under those ICs on the bottom (L6) to relieve top congestion and *enable* the missing alignment. Correct call: U5/U12 sensors on BOTTOM near centre (U12 exactly (20,27.5), U5 (14.5,27.5)) — keep this.

### (f) Density imbalance
- **HIGH.** Occupancy by band: top-right **19**, mid-right motor bands **15 and 14**, vs left bands 8–11 and a near-vacant bottom layer. Congested NE/E quadrant beside dead zones. L3: zones must tile the board with declared purpose — here empty regions (left-centre, bottom copper) have no plan while the right is jammed.

### (g) Silkscreen readability risk
- **HIGH.** At 1.30–2.24 mm centre pitch on 108 parts, standard ~1 mm refdes text cannot fit in the gaps; the 2D editor view already shows overlapping/colliding designators. Reference designators will be unplaceable or illegible → assembly/rework risk.

### (h) Mechanical concerns
- **GOOD:** 4× M2 holes at corners (3.5,3.5)/(36.5,3.5)/(3.5,51.5)/(36.5,51.5), r=2.6 keep-out — **no part intrudes**. Keep.
- **MED — bottom optical windows:** on the bottom side R10 is **2.0 mm** from ToF U12 and C17/C18 3.5 mm; decaps 4–5 mm ring U5. VL53L3CX and PMW3901 need a clear IR/optical cone — parts this close risk FoV vignetting / IR crosstalk. Reserve a ≥2.5–3 mm bottom keep-out ring around each sensor.
- **Sphere enclosure:** portrait board must respect dome standoffs and the sensor apertures on the bottom shell — nothing here is positioned to a mechanical datum; USBC1/SW1 not aligned to any enclosure cut-out.

---
### The 10 things the REDO must do differently (priority order)
1. **USBC1 to a board edge**, opening overhanging the outline so a plug mates; ESD D6 + CC R26/R27 immediately at its pins.
2. **Move all motor terminals CN1–CN8 to the right (or bottom) edge**, pads facing out, as 4 clean output pairs (M-out + VSYS) on a shared grid — edge gap ≤1 mm, wires exiting straight off-board.
3. **Rebuild the 4 motor channels as 4 identical mirrored cells**: FET + gate-R + flyback (**≤3 mm to drain**) + bulk cap + output terminal pair, repeated on a pitch — restore symmetry/repetition.
4. **Compact the ~10 A loop** BAT→U11→Q5→Q6→VSYS bulk→motor FETs into one tight block (target <20 mm tall, Q6→bulk ≤4 mm).
5. **Align everything to a 0.5 mm grid**: like passives in true rows/columns, ≥80 % sharing a coordinate; snap ICs and their decaps to a datum.
6. **Use rotation deliberately** — orient passives to current flow and to their rows; stop the 107/108-at-0° default.
7. **Put the status LEDs D7/D8/D9 in one aligned edge strip** with R36/37/38 directly behind each, visible near a shell window.
8. **Relocate SW1 to a clear top/edge position** with an open press zone (no parts within its actuator radius).
9. **Rebalance layers**: push per-IC decaps to the BOTTOM under their host ICs to cut TOP density from 35 % and free room for alignment; keep U5/U12 on bottom at centre with a **≥2.5 mm optical keep-out** (move R10/C17/C18 out).
10. **Enforce ≥0.3 mm body-to-body spacing** (min centre pitch well above 1.3 mm) so tweezer/rework access and legible silkscreen refdes both fit.

**Keep (already correct):** U5/U12 bottom-centre sensor placement; corner mounting-hole keep-outs; BT+/B- as a stacked edge column (just back it off to ≥1.5 mm from the edge).

**Footprint correction (orchestrator):** CN1–CN8 and BT1/BT2 are `CONN-SMD_5017` single-pad wire-solder terminals (3.4×1.8 mm, 1 pad each). Channel pairs: CN1+CN5 (M1+VSYS), CN2+CN6, CN3+CN7, CN4+CN8.
