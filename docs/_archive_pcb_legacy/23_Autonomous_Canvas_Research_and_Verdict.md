# 23 — Autonomous PCB Canvas: research, architecture, and verdict

**The problem we proved this session:** EasyEDA's web app is a *closed control surface*. Its script API can place parts but **cannot create routing copper**, and its canvas coordinates aren't reachable — so an LLM has a "brain" but **no hands**. The fix is to own a control surface where the LLM's hands are clean programmatic APIs, not mouse-clicks on a closed canvas.

## Verdict (TL;DR)
**GO — but do NOT build a PCB editor from scratch.** Rebuilding placement/routing/DRC/Gerber engines is decades of work (that's KiCad). The thing that *doesn't* exist — and is your real product — is the **LLM "senior-engineer brain + hands" orchestration layer** on top of mature open engines. Build that. It's an MVP in weeks, not a CAD tool in years.

## What already exists (reuse, don't reinvent)
| Need | Use | Why |
|---|---|---|
| Read EasyEDA schematic/footprints | **`.epro`/`.eprj` = ZIP of JSON-Lines** (parseable) **+ KiCad's built-in EasyEDA-Pro importer** | format is reverse-engineered & documented; gives us a standard netlist+footprints |
| Board database, placement apply, **DRC**, Gerber export | **KiCad 9+ IPC/Python API** (`kicad-python`, headless via `kicad-cli`) | stable programmatic API; real DRC is the verifier we lacked |
| **Autorouting** | **freerouting** (CLI/REST/Docker, Specctra **DSN→SES**) | already autonomous, headless; the router we couldn't build |
| Placement engine | **SA-PCB** (OpenROAD, simulated annealing) or custom SA/force-directed under LLM constraints | proven; LLM supplies the region/rule constraints |
| Rules knowledge | our `docs/21` (regions) + `docs/22` (IPC-2221 widths, USB diff, GND pour) | already written this session |

## Architecture — "senior HW engineer = brain + hands + eyes + loop"
```
            ┌──────────────────────────  THE BRAIN  ──────────────────────────┐
            │  LLM (Claude) — reasoning, region plan (docs/21), rules (docs/22),│
            │  evaluate DRC, decide fixes. Stateless reasoning over board state.│
            └───────────────▲───────────────────────────────┬─────────────────┘
                   EYES: board-state JSON + render PNG       │ HANDS: tool calls
            ┌───────────────┴───────────────────────────────▼─────────────────┐
            │     MCP / REST TOOL SERVER  (the "hands" — clean APIs)            │
            │  ingest_easyeda() · get_board_state() · place(ref,x,y,rot,layer)  │
            │  set_net_class(net,width,clearance) · pour_gnd(layer) · route()   │
            │  run_drc() · render_board(layer) · export_gerber()                │
            └──────┬──────────────┬───────────────┬──────────────┬────────────┘
                   ▼              ▼               ▼              ▼
              EPRO parser     KiCad IPC      freerouting    placement (SA-PCB
              / KiCad import   (place,DRC,    (DSN→route→    + LLM region
                               gerber)         SES)          constraints)
                   └──────────────┴───────────────┴──────────────┘
                              KiCad .kicad_pcb  (single source of truth)
            ┌──────────────────────────────────────────────────────────────────┐
            │  WEB CANVAS (Next.js) — renders board JSON for the human + the     │
            │  agent's "screenshot"; shows DRC overlays, agent action log.       │
            └──────────────────────────────────────────────────────────────────┘
```
**Why this beats EasyEDA:** the hands are `place()`, `route()`, `run_drc()` — deterministic APIs returning structured results — not flaky canvas clicks. The agent gets clean state in, acts via clean tools out, and **KiCad's real DRC is the ground-truth verifier** we never had.

## Tech stack (recommended)
- **Backend / EDA core: Python + FastAPI.** The entire EDA ecosystem is Python (KiCad `pcbnew`/IPC, SA-PCB, `skidl`). Python orchestrates KiCad + freerouting + placement.
- **Router: freerouting** (Java jar / Docker), called via CLI/REST from the backend.
- **EDA engine: KiCad** headless (`kicad-cli` + IPC API) = board DB, DRC, Gerbers.
- **Agent layer: an MCP server** exposing the tools above → Claude is the brain (same loop we ran this session, but with real hands). This is the elegant fit.
- **Frontend: Next.js (React).** Use it for the API/proxy layer + UI. Canvas renderer: **PixiJS or regl (WebGL)** for the board (handles thousands of pads/traces smoothly); `react-konva` (Canvas2D) is fine for an MVP. **Next > plain React** here only for the integrated API routes + SSR; a Vite+React SPA + the FastAPI backend is equally valid and simpler.
- **Visualization data**: KiCad → board JSON (components, pads, nets, traces, DRC) → the canvas + the agent's eyes.

## The autonomous loop (concretely)
1. `ingest_easyeda(file)` → KiCad project (netlist + footprints).
2. LLM plans **regions + net classes** (reuse docs/21, docs/22) → `set_net_class()` per net.
3. `place()` via SA engine under LLM region constraints → `run_drc()` (pad clearance) → LLM evaluates render → iterate.
4. `pour_gnd(top/bottom)` + `route()` (freerouting with the net classes) → SES back into KiCad.
5. `run_drc()` (full) → LLM reads violations → targeted fixes (move part / rip-up-reroute net) → re-DRC → loop to clean.
6. `export_gerber()`.

## Honest risks / what's hard
- **Routing quality**: freerouting is good, not Altium-perfect, on dense 2-layer — expect LLM-guided rip-up/reroute iterations. Still far better than no autonomous route.
- **Placement quality**: SA + LLM constraints is strong but needs the iterate loop (as this session showed, placement *is* iterative).
- **EPRO edge cases**: custom footprints/symbols may need mapping; KiCad's importer + a fallback parser de-risks it.
- **Effort**: Phase 0 (prove the pipeline, manual glue) ~days; MVP agent loop ~2–4 weeks; polished tool ~months. Not trivial, but bounded — because we're gluing, not inventing.

## Phased plan
- **Phase 0 — de-risk (days):** one board, manual glue: EasyEDA→KiCad import → place via Python → DSN→freerouting→SES → KiCad DRC → Gerber. Proves the spine end-to-end.
- **Phase 1 — MVP agent (2–4 wks):** MCP tool server (ingest/place/route/drc/render/state) + Claude loop + basic Next.js viewer. Autonomous place+route on simple boards.
- **Phase 2 — senior-engineer brain (wks):** port docs/21+22 rules, region planning, net-class derivation, iterative DRC-fix loop, quality gates.
- **Phase 3 — product:** WebGL canvas, manufacturing outputs, library/footprint management, multi-board.

*Sources:* [EasyEDA Pro format (KiCad dev-docs)](https://dev-docs.kicad.org/en/import-formats/easyeda/index.html) · [EasyEDA Pro file-format forum](https://easyeda.com/forum/topic/File-formats-for-EasyEDA-Pro-a3011025e16448c6b300c423925f72f9) · [freerouting](https://github.com/freerouting/freerouting) · [KiCad PCB Python/IPC bindings](https://dev-docs.kicad.org/en/apis-and-binding/pcbnew/index.html) · [kicad-python](https://github.com/atait/kicad-python) · [SA-PCB placer (OpenROAD)](https://github.com/The-OpenROAD-Project/SA-PCB)
