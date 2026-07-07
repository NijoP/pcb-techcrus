# Curzor Placer — Defect & Fix Spec (Light Dome board bring-up, 2026-06-13)

Written from the **board-design terminal** for the **tool-dev terminal**. The design terminal does not
edit Curzor source; this is the evidence + fix spec so the placer can be corrected, after which the
Light Dome board builds clean end-to-end via the proven recipe at the bottom.

**Board:** `imports/imported-epro-1` (Light Dome), 70×35 mm, 2-layer, **104 parts / 57 nets**, ~46% courtyard density.
Driven via `curzor.service` (HTTP fallback for the MCP tools).

---

## What already works — KEEP (proven on real engine ground truth)

1. **GND pour BEFORE routing** removes the 80-pin GND star from freerouting's ratsnest
   (load **266 → 125**), which **eliminates the 600s freerouting timeout**. Pouring on **B.Cu only**
   frees the top layer for signals → **unrouted 144 → 24**.
2. **Edge-anchoring** via `apply_placements` (snap a part's pad-bbox extent to the board edge) makes
   connectors physically usable: **USB-C mouth → bottom edge (edge 0.46 mm, pluggable)**,
   **CN1–CN8 → right edge**, **ESP32 → hard left**, button at edge.

---

## Defects to fix (in `curzor-final/src/curzor/...`)

### D1 — PRIMARY: placer overlaps component pads (no pad-clearance enforcement)
- **Where:** `placement.py` (`_skyline_pack`, `_plan_clustered`, `_region_clusters`, `block_for`) + `floorplan.py` zone bands.
- **Symptom:** 22–32 cross-component **pad overlaps (gap 0.0 mm)** on the dense right side, at only ~46% density →
  real `cmd_drc` `pad_clearance_violations`. Examples: `R1.1↔D6.5 gap 0.0`, `C31.1↔C27.1 gap 0.0`, `C27.1↔D6.1 gap 0.0`.
- **Root cause:** the packer spaces by **courtyard bbox + a fixed gap**, but never verifies the resulting
  **pad-to-pad** clearance between adjacent parts/clusters; clusters are packed edge-to-edge so neighbouring
  footprints' pads collide. The left/center/right **zone thirds over-subscribe the right** (regions E power +
  G motors hold ~84/104 parts) → the right band is locally over-dense while the left sits nearly empty.
- **Fix:**
  1. Enforce a **minimum pad-to-pad clearance** (≥ fab `min_clearance_mm`, e.g. 0.2–0.25 mm) between different
     components during packing — measure with the **same `geometry.aabb_gap`** `cmd_drc` uses; back off / re-slot on collision.
  2. **Cluster-aware spacing that keeps decaps on their IC power pin** (do NOT relocate passives away — that breaks
     the decoupling rule) while spreading **whole clusters** so inter-cluster pads don't collide.
  3. **Balance region load:** when a zone band's courtyard area exceeds its area, spill into the adjacent band
     (center) *before* overlapping. `_pull_leftovers` already moves parts between regions but doesn't prevent overlap.
- **Acceptance:** `cmd_drc` `pad_clearance_violations == 0` at this density, decaps still adjacent to their IC pin.

### D2 — connector edge-pull misses `usb_c`; no opening orientation
- **Where:** `placement.py` connector detection (`_region_clusters` → `conns`) + edge-pull (~L188/L289).
- **Symptom:** USB-C (footprint type **`usb_c`**) packed **mid-board (x=60.5, 9.5 mm internal)** because it isn't
  classed as a "connector"; CN1–8 (type `connector`) *were* pulled to the edge. Placer has **no opening orientation**,
  so even edge connectors aren't guaranteed to face out.
- **Fix:** classify `usb_c`/`type-c`/`connector`/`header` and external **solder-pad** parts as edge connectors;
  add an **opening/orientation hint** (rotate so the mouth/contact row faces the nearest board edge); support a
  machine-readable **per-part anchor directive** in `placement.md`, e.g.
  `anchor: {selector: "type:usb_c", edge: bottom, opening: out}` and `{selector: "net:M1..M4", edge: right}`.
  (Today `placement.md` has the intent only as prose "Placement laws"; the placer can't read it.)
- **Acceptance:** USB-C + external solder pads land at their assigned edge with the opening facing out.

### D3 — `run_route` ignores net-class widths (electrical-safety bug)
- **Where:** `service.py:84` — `engine.export_dsn(placed, dsn)` is called **without** `net_widths_um`.
- **Symptom:** every net routed at the default **0.2 mm**, including **5 A motor nets (M1–M4) and VSYS** that
  `constraints.md` requires at **2.5 mm** → traces that can't carry the current.
- **Fix:** build `net_widths_um` from the project net-classes (`constraints.md` `net_classes`) and pass it to
  `export_dsn` — the adapter + `_rewrite_dsn_classes` already support this and the import path uses it;
  standalone `run_route` just omits it.
- **Acceptance:** motor/VSYS/`hv_power` nets routed (or poured) at their class widths.

### D4 — `run_pour` writes the wrong board for the route pipeline
- **Where:** `service.py` `run_pour` pours into `_board_path(root)` = `board_routed.kicad_pcb` when it exists, but
  `run_route` exports its DSN from the hardcoded **placed** `board.kicad_pcb`. So `run_pour`→`run_route` doesn't
  see the pour once a routed board exists.
- **Fix:** pour into the board `export_dsn` reads (`board.kicad_pcb`), or have `run_route` export from the poured
  board; expose a proper **gnd_pour-first build order** (`routing.md` already specifies it).
- **Workaround used here:** call `curzor.pour.generate_pour(build/board.kicad_pcb, ...)` directly.

### D5 — note: `cmd_drc` pad-clearance is layer-agnostic
- `cmd_drc` (`_pcbnew_worker.py:280-303`) flags XY pad overlap **regardless of layer**. This is why moving a
  part to the bottom layer does NOT clear a pad-overlap. If intentional (assembly/courtyard), document it; if not,
  top vs bottom SMD pads at the same XY shouldn't conflict. Decide + document.

---

## After the placer fix — board completes via this recipe
1. `import_build` (clean place → now overlap-free + edge-correct).
2. `generate_pour(build/board.kicad_pcb, nets=["GND"], layers=["B.Cu"])`.
3. `run_route` **with** `net_widths_um` from `constraints.md` net-classes, `passes≈12`.
4. (optional, per `routing.md`) top GND fill **last**, GNDA island on B.Cu, VSYS pour on F.Cu.
5. `run_drc` → expect **0 clearance + 0 unrouted**; then `export_fab`.

## Recorded lessons (`<repo>/memory/lessons.jsonl`, 5 entries)
pour-first kills the timeout · B.Cu-only pour frees the top · DRC is layer-agnostic (flipping can't fix XY overlap) ·
edge-anchoring works via bbox-snap · naive pairwise separation oscillates → surgically re-place / cluster-aware spacing.
