# 36 — PCB Routing Learning DB (Layer 5)

> Post-mortems from the autonomous 4-layer routing of `kicad/LightDome` (2026-06-29).
> Format: mistake → root cause → consequence → corrective → validation → prevention.
> Seeds live in [docs/35 §Layer 5](35_PCB_Routing_KnowledgeGraph_and_Engine.md). The route engine +
> hand-finisher are in `/tmp/route/` (`engine.py` DSN/SES, `finish.py` pour/stitch/fanout/power,
> `maze.py` A* hand-finish, `ripup.py`).

## L1 — freerouting 2.1.0 silently drops vias on SES export
- **Mistake:** routed with freerouting 2.1.0 (the only jar that ran on the installed JDK 21).
- **Root cause:** 2.1.0's Specctra **SES export omits vias** for some multi-layer nets — it reports
  "0 unrouted" internally but exports F+B track stubs with no connecting via (e.g. Q2_G). 56 vias
  exported vs 87 for the same board on 2.2.4 → phantom opens after import.
- **Consequence:** 35+ false "unrouted" after a "successful" route; hours chasing a non-bug.
- **Corrective:** use **freerouting 2.2.4** (`curzor/vendor/freerouting.jar`, class v69) on **JDK 25**
  (portable Temurin in `/tmp/jdk25`, `update-alternatives` only has 21). 2.2.4 → 0 internal, only 16
  deterministic export-gaps (vs 35+).
- **Prevention:** pin freerouting ≥2.2.4 + JDK 25; after import, ALWAYS verify with `kicad-cli pcb drc`
  unconnected count, never trust freerouting's own "0 unrouted".

## L2 — don't make freerouting route GND/VSYS as traces; but via-in-pad fanout SHORTS
- **Mistake (a):** reserved In1+In2 as `(type power)` planes in the DSN and declared `(plane GND …)`
  → freerouting threw `NullPointerException` in maze_search and couldn't connect pins to planes
  (170 "unrouted"). **(b):** then stripped GND/VSYS and tied pads to the In1 plane with **via-in-pad
  fanout** → **60 shorts** (GND↔VSYS, GND↔BAT+…).
- **Root cause:** (a) freerouting 2.x plane-connect is unreliable headless. (b) a **through** via at a
  GND SMD pad punches In2/B where *other-net* tracks run — my fanout checked only the pad's own layer.
- **Corrective:** route **everything (incl. GND/GNDA) thin at 0.2 mm** with freerouting (it connects
  every pad cleanly), THEN pour the solid In1 GND plane on top (island-removal on; it ties into the
  GND net via the existing GND vias — connectivity never depended on the plane). **No pad fanout.**
- **Validation:** post-pour unconnected count did NOT rise ⇒ plane integrated; **0 shorts**.
- **Prevention:** plane = *return/capacity reinforcement* over a trace-routed net, not the *only*
  connection. Any hand-placed through via must be clearance-checked on **F, In2 AND B** (see
  `finish.py _via_clear`, `maze.py via_ok`).

## L3 — route-thin-then-pour must include the POWER pours, not just GND
- **Mistake:** poured GND comprehensively (4 layers) but left VSYS/BAT+/B-/M1-M4 on 0.2 mm traces.
- **Root cause:** tunnel-vision on GND; "In2 = power plane" intent collapsed into In2 GND fill.
- **Consequence:** the **10.5 A motor-stall path rode 0.2 mm copper** (fuses ~10 A in ~1 s) — the
  4-layer's whole reason for existing was unmet (Power agent: FAIL).
- **Corrective:** `finish.py power` — pour VSYS/BAT+/B- on In2 (priority over the GND fill), add
  all-layer-checked power vias, widen motor drains. BAT+ → 724 mm² pour.
- **Prevention:** after GND, ALWAYS run a power pass; verify with the Power agent that every high-I
  pad reaches a pour through a via array, not a lone thin trace.

## L4 — pcbnew (KiCad 10 SWIG) can't LoadBoard repeatedly or survive Remove in-process
- **Mistake:** built `ripup.py` doing LoadBoard → Remove → route → re-query in one process.
- **Root cause:** after `board.Remove()` (or a 2nd `LoadBoard` in the same process), `GetFootprints()`
  / `FindNet` return bare `SwigPyObject`s (lost C++ typing); `GetBoardEdgesBoundingBox` degrades too.
- **Consequence:** rip-up-reroute (the only automated path to close the last boxed-in gaps) is blocked.
- **Corrective:** **one `LoadBoard` per process**; mutate-then-Save, never re-query after Remove. For
  rip-up, do track deletion by **text surgery** on the `.kicad_pcb`, route in a fresh process.
- **Prevention:** every `/tmp/route` tool is one-shot (one Load, one Save). Orchestrate multi-step via
  files + subprocess, not in-process board reuse.

## L5 — 2 signal layers can't route this density; the export-gap tail is placement-bound
- **Fact:** 55×35 / 104 parts (~46 % courtyard). 2 signal layers plateau 86–128 unrouted; 3 signal +
  In1 GND plane → 0 internal (freerouting), 12 after export+maze. The last ~12 are **boxed-in
  fine-pitch sensor escapes** (U1/U5/U6/U7) — routable but the autorouter+A* can't (no rip-up).
- **Corrective for a perfect 0:** (a) finish the 12 interactively (~20 min), or (b) loosen the sensor
  cluster (Agent 13 controlled moves) / grow the board — the 100×50 variants reached 0 unrouted.
- **Prevention:** for a frozen dense placement, budget an interactive-finish tail; don't expect
  fully-autonomous 0/0 below ~30 % free area on 4-layer.
