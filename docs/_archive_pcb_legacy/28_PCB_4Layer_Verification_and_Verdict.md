# 28 — Light Dome 4-Layer — Verification & Honest Verdict (kicad-cli ground truth)

**Date:** 2026-06-20 · **Checker:** `kicad-cli 10.0.4 pcb drc` (the *authoritative* KiCad DRC, now
installed on this machine — the prior engine used a weaker pcbnew check under KiCad 7). All numbers
below are real geometry, reproducible. Companion: `docs/27_PCB_4Layer_45x35_Plan_and_Sprints.md`,
`docs/LEARNING_PCB_Design_and_KiCad_Routing.md`.

## 1. The headline finding (corrects the project history)

The project history records "0 DRC" for both the 45×35 and 60×40 4-layer boards. **That was an
artifact of the engine's internal pcbnew clearance check, which is far weaker than `kicad-cli pcb
drc`.** Re-checked with the authoritative tool (KiCad 10):

| Board | File | DRC violations | Unrouted (unconnected) |
|---|---|---|---|
| **45 × 35** (client spec) | `build/board_routed.45x35.bak.kicad_pcb` | **1091** | **40** |
| **60 × 40** (prior grow) | `build/board_routed.7UNROUTED.bak.kicad_pcb` | **401** | **7** |

Neither board is manufacturable as-is. The "0 DRC" claim must be retired.

## 2. Violation breakdown (45×35 / 60×40)

| Type | 45×35 | 60×40 | Severity |
|---|---|---|---|
| clearance (copper↔copper) | 486 | 36 | **HIGH** — real spacing failures |
| shorting_items (net↔net) | 50 | 55 | **CRITICAL** — actual shorts |
| hole_clearance | 130 | 27 | HIGH |
| copper_edge_clearance | 121 | 48 | MED — planes poured past edge (fix: 20H pull-back) |
| via_dangling | 61 | 9 | MED — vias to nothing (cleanup) |
| solder_mask_bridge | 27 | 20 | LOW–MED — mask slivers |
| silk_over_copper | 199 | 199 | LOW — cosmetic, JLC auto-clips |
| hole_to_hole / co-located | 6 | — | MED |

Even discounting the cosmetic silk (199), each board carries **dozens of real net-to-net shorts +
hundreds of clearance/hole failures**. The shorts almost certainly come from the plane-promotion +
pour step overlapping copper the weak checker did not catch.

## 3. Root causes

1. **Autonomous routing ceiling at 45×35.** Freerouting *converges* (this session: pass 1 = 71
   unrouted → pass 10 = 34) but hits its 600 s internal timeout before finishing, and the engine
   treats a router timeout as a hard failure (no partial `.ses` import) → the fresh build left 40
   unrouted. The 60×40 board is sparse enough to finish to 7. **45×35 is real-estate-starved for
   *automatic* routing** — exactly why the client says "route as an engineer, not an autorouter".
2. **The engine's DRC lies.** It must adopt `kicad-cli pcb drc` as ground truth (now possible on
   KiCad 10). Until then every "clean" claim is suspect. This is the single most important fix.
3. **Mediocre placement.** decap→IC mean = **7.21 mm** (target ≤ 2 mm), HPWL 1394 mm, 101 net
   crossings. Placement is the #1 lever for both routability and clearance (learning doc §0, §13.1)
   — better placement would cut unrouted *and* clearance violations.
4. **KiCad 7→10 upgrade** broke the `lab/` python tools (pcbnew API changed: `PAD.GetEffectiveShape`
   now needs a layer arg) — they need porting; `kicad-cli` is the reliable path meanwhile.

## 4. The honest verdict on "a practically working PCB"

A clean, manufacturable **45×35 4-layer** board is **not achievable by the current autonomous
toolchain in a single pass.** It needs, in priority order:

1. **Make the engine's DRC authoritative** — swap the internal check for `kicad-cli pcb drc` so the
   loop optimizes against real violations (small, high-leverage code change in `engines/kicad`).
2. **Improve placement** — decaps on pins (≤2 mm), tighter functional clustering, signal-flow; this
   alone should pull unrouted and clearance down substantially.
3. **Fix the router-timeout handling** — import freerouting's partial `.ses` on timeout and let the
   grid-A* finisher close the residual (the proven path that previously reached ~21 at 45×35), and
   raise the freerouting pass budget.
4. **Fix the pour/plane shorts + edge clearance** — pull plane copper back ≥0.3 mm from the edge
   (and apply 20H), regenerate pours with thermal relief, clear dangling vias.
5. **Close the last nets deliberately** (interactive KiCad or a better algorithmic router on the
   improved placement) — the "not an autorouter" step.

## 5. Decision for the client

| Option | Outcome | Effort |
|---|---|---|
| **A. Keep 45×35, finish properly** | meets the spec; needs engine-DRC fix + placement redo + interactive/deliberate route + pour cleanup | multi-session engineering |
| **B. Accept 60×40** | autoroutes far closer (7 unrouted) but **still 401 real violations**; violates the 45×35 spec | medium (still needs cleanup) |
| **C. Invest in the engine** | makes autonomous *clean* boards possible (DRC-authoritative loop + placement-opt + timeout fix) | software sprint, then A becomes feasible |

**Senior-engineer recommendation:** **C → A.** The 45×35 size is achievable, but only after (1) the
engine measures truth (kicad-cli DRC) and (2) placement quality is raised. Chasing a clean board
while the DRC checker under-reports is wasted motion. The two reference docs in this session
(`LEARNING…` + `27_…`) are the design basis for that work.

## 6. What was delivered this session
- `docs/LEARNING_PCB_Design_and_KiCad_Routing.md` — the fundamentals + KiCad-routing reference.
- `docs/27_PCB_4Layer_45x35_Plan_and_Sprints.md` — the plan, stackup decision, acceptance gates,
  6 sprints.
- `curzor.toml` → **45×35** (client spec restored); `build/board_routed.kicad_dru` — JLCPCB 4-layer
  rules for the now-authoritative `kicad-cli pcb drc`.
- This verdict (kicad-cli ground truth) — **the corrected real state**, retiring the false "0 DRC".

*Verify on real geometry, report residuals honestly. No false "done".*
