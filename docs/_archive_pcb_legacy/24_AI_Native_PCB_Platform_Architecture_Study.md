# 24 — "Cursor for PCB": AI-Native EDA Platform — Research & Architecture Study

> Principal-architect study for an AI-native PCB CAD platform: natural language → schematic → layout → verification → Gerber → manufacturing. Companion to `docs/23` (feasibility) and grounded in `docs/21`/`docs/22` (placement/routing rules proven this session).

## 0. Thesis
**Build the brain + the editor; reuse the engines.** The defensible product is the **AI-native interactive layout environment** where the LLM is a first-class agent with real "hands" (deterministic tool APIs) over a **reused KiCad geometry/DRC core + freerouting + RL placers**. Do **not** rebuild EDA primitives — that's 25 years of KiCad and is not the moat. The moat is the agent layer + UX + the closed verify-fix loop.

---

## 1. Market Analysis

| Player | Type | Strengths | Weaknesses | AI maturity | Missing |
|---|---|---|---|---|---|
| **KiCad** | Open desktop EDA | Free, pro-grade, scriptable (IPC/Python), huge libs, real DRC/ERC | No AI, dated UX, manual place/route | ~0 (none native) | AI agents, NL, autonomy |
| **Altium / Cadence** | Pro desktop | Best-in-class layout/SI, constraint mgr | $$$$, closed, heavy, little real autonomy | Low (assistive) | NL, true autonomy, open |
| **EasyEDA** | Web+cloud EDA | Easy, free, JLC-integrated, web canvas | Closed control surface (proven this session: no programmatic routing), weak autonomy | Low | Programmatic hands, autonomy |
| **Flux.ai** | Web EDA + AI copilot | Browser-native, covers schem→layout→mfg, AI copilot, collab | Closed env, copilot not autonomous, own format lock-in | **Med-High (copilot)** | Full autonomy, open/local, pro depth |
| **Quilter** | Cloud autonomous layout | **Fully autonomous** place+route via physics RL, multiple options in hours, SI/DFM aware | **Black box**, no interactive editor, cloud-only, opaque to engineer | **High (autonomy)** | Interactive editing, transparency, NL, human-in-loop |
| **DeepPCB** (InstaDeep) | Cloud RL place+route | RL router, ≤8 layers, 1200+ conn, diff-pairs, blind/buried | Engine only (not a platform), cloud, no schematic/NL | **High (routing)** | Whole-flow, editor, NL |
| **JITX** | Code-defined HW | Programmatic correctness, reuse | Code not NL, steep curve, niche | Med (deterministic) | NL, visual, autonomy-by-prompt |
| **Diode** (a16z $11.4M) | AI circuit design | NL-leaning, well-funded | Early, schematic-focused | Med-High | Proven layout autonomy |

**Biggest gap (the wedge):** there is **no open, transparent, *interactive* pro editor that is LLM-agent-native, runs locally, does autonomy *on demand*, and keeps the human in the loop.** Quilter automates but hides; Flux assists but locks in; KiCad is open but dumb. The winner is **"KiCad's openness + Quilter's autonomy + Flux's UX + Cursor's agent model."**

---

## 2. Product Architecture

### Frontend — decisions
- **Rendering: WebGL (PixiJS or thin custom regl/WebGL), NOT Canvas2D.** A dense board = 10k–100k primitives (pads/tracks/zone outlines). Canvas2D / `react-konva` stalls past a few thousand; WebGL with **instanced rendering** holds 60 fps. → **PixiJS for MVP** (mature, batching), migrate hot paths to custom WebGL if needed.
- **Desktop: Tauri, not Electron.** Tauri (Rust shell, system WebView, ~10 MB, low RAM) beats Electron (bundled Chromium, ~150 MB) for a perf-sensitive CAD tool, and its Rust sidecar cleanly hosts KiCad/freerouting/file access. **Ship web-first PWA + a Tauri desktop wrapper** for local engine + filesystem.
- **React for the chrome (panels, inspector, command palette); the canvas is an imperative WebGL surface, not React-reconciled.** React owns DOM UI; the board is one `<canvas>` driven by a scene controller.
- **Performance strategy:** instanced WebGL draw calls per layer; **R-tree/quadtree spatial index** for hit-test/selection/snap; **viewport culling + LOD** (hide silk/text when zoomed out); **geometry in a Web Worker / Rust-WASM**; dirty-rect re-render; 60 fps pan/zoom budget.

### Backend — language ownership
| Layer | Language | Why |
|---|---|---|
| **PCB engine (geometry, DRC, Gerber)** | **C++ — *reused via KiCad*** | KiCad's kernel + Clipper2 are battle-tested; expose via **KiCad IPC API**. Never rebuild. |
| **AI orchestration / agents** | **Python** | LLM SDKs, agent frameworks, KiCad Python bindings, SA-PCB, skidl all live in Python. |
| **Real-time frontend geometry** (snap, hit-test, live-DRC preview) | **Rust → WASM** | Safe, fast, runs in-browser for instant interaction without server round-trips. |
| **UI / app shell** | **TypeScript (React + Tauri-Rust)** | — |
| **Router** | **Java (freerouting) + RL engines** | reuse as headless service. |

**Topology:** Tauri/web client ⇄ FastAPI (Python) orchestrator ⇄ {KiCad IPC service, freerouting service (Docker), placement service} over an **MCP tool bus**. KiCad `.kicad_pcb` is the single source of truth; the client renders a derived **board-state JSON**.

---

## 3. PCB Data Model (internal IR)
Mirror KiCad's model so we round-trip losslessly. Core entities + relationships:

```
Board 1─* Layer        Board 1─1 Stackup        Board 1─* NetClass
Board 1─* Component     Component 1─* Pad        Component *─1 Footprint
Net 1─* Pad (membership)                          Net *─1 NetClass
Net 1─* Track          Net 1─* Via               DiffPair 1─2 Net
Board 1─* Zone(Polygon) Zone *─1 Net             Board 1─* Constraint
Board 1─* DrcViolation  DrcViolation *─* {Pad|Track|Via|Component|Zone}
```

**JSON schema (abridged — the load-bearing types):**
```jsonc
Board   { id, name, size_mm:[w,h], outline:[[x,y]...], layers:[LayerId], stackup:StackupId,
          units:"mm", origin:[x,y] }
Layer   { id, name, type:"copper|silk|mask|paste|outline|drill|doc", side:"top|bottom|inner", order:int }
Stackup { layers:[{layer, material, thickness_mm, er}], copper_oz:1, finished_mm:1.6 }
Component { ref:"U5", value, footprint:FootprintId, x, y, rot, layer:"top|bottom",
            locked:bool, region:"A".."G"|null, pads:[PadId] }
Pad     { id, component, number:"1", net:NetId|null, pos:[x,y], size:[w,h],
          shape:"rect|oval|circle|roundrect", drill_mm:0|d, layers:["1","2"|"*"], type:"smd|tht" }
Net     { id, name:"USB_DP", class:NetClassId, pads:[PadId], diffpair:DiffPairId|null }
NetClass{ id, name:"power|signal|usb|motor", track_w_mm, clearance_mm, via:{d,drill},
          diff:{w,gap} }
Track   { id, net, layer, width_mm, points:[[x,y]...] }
Via     { id, net, pos:[x,y], drill_mm, diameter_mm, from:"1", to:"2", type:"through|blind|buried" }
Zone    { id, net, layer, outline:[[x,y]...], clearance_mm, thermal:bool, priority:int, filled:[[poly]] }
DiffPair{ id, p:NetId, n:NetId, target_z:90, max_skew_mm:0.5 }
Constraint { id, scope, rule:"clearance|width|length|matched|keepout", value, severity }
DrcViolation { id, type, severity:"error|warn", message, items:[Ref], location:[x,y] }
```
*(UML class diagram = the entities above with their multiplicities; ER diagram = the relationship block; both render 1:1 from this schema. Net-class–driven widths/clearances come straight from `docs/22`.)*

---

## 4. AI Agent Architecture (multi-agent, blackboard + coordinator)

| Agent | Owns | Inputs → Outputs |
|---|---|---|
| **Senior Engineer (Coordinator)** | requirements→spec, region floorplan (`docs/21`), net-class policy (`docs/22`), reviews & gates, human dialog | NL brief → constraints + task delegation + accept/reject |
| **Schematic Agent** | symbol capture, connectivity, ERC fixes, part selection hooks | spec/netlist → schematic + ERC-clean netlist |
| **Placement Agent** | functional grouping, region-constrained SA/force-directed placement, courtyard/thermal | netlist + regions → placed board (pad-DRC clean) |
| **Routing Agent** | layer/escape strategy, diff-pairs, high-speed length/skew, freerouting/RL driver, rip-up-reroute | placed board + net-classes → routed board |
| **Verification Agent** | DRC, ERC, DFM/manufacturability, SI sanity | board → violation list + severity + suggested fixes |
| **BOM/Sourcing Agent** | part availability, lifecycle, cost, alternates | BOM → sourced BOM + risk flags |

**Collaboration model — blackboard + coordinator (not a chat free-for-all):**
- Shared **board-state blackboard** (the KiCad IR + DRC results) is the single truth.
- **Senior Engineer** decomposes the goal, assigns tasks, and **reviews each agent's diff before commit** (every action is a reversible command → safe rollback).
- Agents act **only via MCP tools** (§6) — never edit raw geometry — so all changes are validated + logged.
- **Human-in-the-loop gates** at: spec sign-off, post-placement, post-route, pre-manufacture. The human can accept/redirect at any gate; the agent explains *why* (trace widths, loops, EMI — the reasoning shown this session).
- **Convergence loop** (proven this session): act → `run_drc()` → Verification Agent evaluates → Senior Engineer decides targeted fix vs re-plan → repeat to clean. *Surgical fixes, not global re-tuning* (the lesson from v7→v21).

---

## 5. Canvas Architecture
- **Engine:** WebGL via PixiJS (MVP) → custom instanced WebGL for scale. **Scene graph = layered render groups** (one per copper/silk/mask + an overlay group for selection/DRC), each a batched instanced draw.
- **Primitives:** pads (instanced quads/SDF for rounded), tracks (line geometry / triangulated polylines), vias (instanced circles), zones (triangulated fills + outlines), text (MSDF).
- **Interaction:** **command pattern** — every edit (place/move/route/via) is a `Command` with do/undo → unlimited undo/redo **and replayable by the AI** (agent and human share the same command stream). **Spatial index (R-tree)** for selection, snapping (pad/grid/track), and live DRC. **DRC highlighting** as an overlay layer fed by the Verification Agent.
- **Why this scales:** culling + LOD + instancing keep 60 fps at 100k objects; the command stream unifies human + agent edits and makes the whole session auditable.

---

## 6. AI Tool-Calling Architecture (MCP) — the "hands"
`AI → MCP tool call → PCB engine (KiCad IR) → canvas re-render + structured result`. Every tool returns `{ok, result, drc_delta, render_token}` so the agent always sees consequences. **~110 tools, grouped:**

**Project/File (10):** `new_board, open_board, import_easyeda, import_kicad, import_eagle, import_altium, export_kicad, export_gerber, export_ipc2581, export_odbpp`
**Schematic (12):** `add_symbol, connect_pins, add_net_label, add_power_port, add_bus, place_decoupling, run_erc, get_netlist, annotate, assign_footprint, update_from_schematic, sync_schematic_pcb`
**Components/Placement (16):** `place_component, move_component, rotate_component, flip_component, lock_component, align_components, distribute_components, group_components, set_region, auto_place_region, swap_gates, get_component, list_components, get_courtyard, check_overlap, push_aside`
**Nets/Routing (18):** `route_track, route_net, route_diff_pair, auto_route, auto_route_net, rip_up, rip_up_net, set_track_width, add_meander, length_tune, fanout, escape_route, route_bus, get_ratsnest, get_net_length, set_layer, change_via_at, optimize_track`
**Vias/Copper/Zones (12):** `create_via, create_via_stitching, delete_via, create_zone, fill_zone, refill_all_zones, create_keepout, set_zone_priority, pour_gnd, pour_power, add_thermal_relief, split_plane`
**Rules/Stackup (10):** `set_stackup, set_layer_count, define_net_class, assign_net_class, set_clearance, set_track_width_rule, set_diffpair_rule, set_length_match, add_constraint, get_design_rules`
**Verify (10):** `run_drc, run_erc, run_dfm, get_violations, clear_violation, check_clearance, check_unrouted, check_courtyards, check_silk_overlap, verify_manufacturability`
**Query/State (12):** `get_board_state, render_board, render_layer, screenshot_region, get_bbox, measure, find_component, find_net, get_layer_stats, get_density, hit_test, get_selection`
**BOM/Sourcing/Mfg (12):** `generate_bom, source_parts, check_availability, suggest_alternate, optimize_cost, get_lead_time, generate_drill, generate_pick_place, generate_assembly, generate_3d, panelize, generate_mfg_package`
**Agent/UX (8):** `explain_decision, propose_plan, request_human_review, undo, redo, snapshot, diff_snapshots, commit`

*(Representative full spec — the pattern for all 110:)*
```jsonc
route_diff_pair { net_p, net_n, layer?, width_mm?, gap_mm?, target_z?=90,
                  max_skew_mm?=0.5, style?:"45|curve" }
  → { ok, tracks:[TrackId], vias:[ViaId], length_p, length_n, skew, drc_delta:[Violation] }
run_drc { scope?:"all|region|net", rules?:NetClass } → { ok, violations:[DrcViolation], counts:{error,warn} }
place_component { ref, x, y, rot?=0, layer?="top" } → { ok, drc_delta:[...], render_token }
```

---

## 7. File Compatibility — universal pipeline
**KiCad's IR is the hub** (it already imports EasyEDA Pro/Std, Eagle, Altium-ish, and exports the standards). Pipeline:
```
EasyEDA/.epro · KiCad · Eagle · Altium  ──importers──▶  KiCad IR (our object model)
                                                            │  edit / place / route / verify
KiCad IR  ──kicad-cli──▶  Gerber RS-274X · Excellon drill · IPC-2581 · ODB++ · pick&place · BOM · STEP/3D
```
Build: thin adapters where KiCad's importer is weak (footprint/symbol mapping), a `.epro` ZIP+JSONL parser as fallback, and an **IPC-2581 path as the long-term neutral interchange**.

---

## 8. Autonomy — what's real today vs human
**Autonomous *now* (proven by Quilter/DeepPCB/freerouting + this session):**
- Schematic-from-netlist, net-class derivation, ERC.
- **Placement** of 2–4 layer boards via SA + region constraints (LLM supplies the floorplan).
- **Routing** of 2–4 layer, moderate density (≤~1000 nets) via RL/geometric engines + diff-pairs.
- DRC/ERC/DFM checking; BOM sourcing; Gerber/mfg generation.

**Still needs humans (2025/26):**
- High-speed/RF/impedance-critical, dense HDI/>6-layer, mechanical/thermal/enclosure trade-offs, ambiguous/underspecified intent, novel topologies, **final sign-off & liability**.

**The decisive insight (from research): the LLM is NOT the router.** RL/geometric engines route; **the LLM is the senior-engineer brain** — turns intent into constraints, plans regions/net-classes, *evaluates and explains* results, decides fixes, and runs the human dialog. Architect for **"LLM proposes & critiques, engines execute, human approves"** — never "LLM draws copper."

---

## 9. MVP (≤90 days) — validate the wedge
**Scope:** *Import an EasyEDA/KiCad design → natural-language + autonomous place → freerouting auto-route → KiCad DRC → Gerber, inside a web canvas with a command palette.* One real board (this Light Dome) is the demo.
- **Features:** import; board-state JSON + WebGL viewer (pan/zoom/layers/select); MCP tools (`import, place, auto_place_region, set_net_class, auto_route, run_drc, render, export_gerber`); Claude agent loop with the `docs/21`/`docs/22` rules; human-in-loop gates; pad-level + KiCad DRC as verifier.
- **Milestones:** **M1 (wk2)** Phase-0 spine runs (import→place→DSN→freerouting→SES→DRC→Gerber, manual glue). **M2 (wk5)** MCP server + agent does autonomous place on a real board. **M3 (wk8)** auto-route + DRC-fix loop converges. **M4 (wk12)** web canvas + NL command palette + one-click Gerber; demo.
- **Team:** 1 EDA/backend (KiCad+freerouting), 1 frontend/canvas (WebGL/React), 1 AI/agent (MCP+orchestration), + you (PM/HW domain/QA). ~3 FTE.
- **Cost (90 days):** ~$90–150k loaded (3 FTE) + ~$2–5k infra/LLM. Lean if part-time.
- **Risks:** routing quality on dense boards (mitigate: scope to ≤4-layer/≤moderate density); EasyEDA import fidelity (mitigate: KiCad importer + fallback parser); canvas perf (mitigate: WebGL instancing early); agent loop convergence (mitigate: surgical-fix discipline).
- **Deliberate tech debt (OK for MVP):** PixiJS not custom WebGL; freerouting not a bespoke router; KiCad-headless not embedded kernel; single-board; English-only NL.

---

## 10. Final deliverables (index — each expandable on request)
- **PRD:** *AI-native, open, local-capable interactive PCB editor where an LLM agent autonomously places/routes/verifies on demand with human-in-the-loop, importing existing designs and exporting manufacturing files.* Users: hardware startups, indie/maker pros, teams wanting speed without black-box cloud. Success = "NL brief → DRC-clean 2–4 layer Gerber, human-reviewed, in <1 hr."
- **Software Architecture:** §2 (Tauri+web / WebGL / FastAPI-Python orchestrator / KiCad-C++ core / freerouting / Rust-WASM geometry / MCP bus).
- **Database / IR:** §3 (KiCad-mirrored object model; Postgres for project/version metadata, the `.kicad_pcb` as board truth, board-state JSON for the client).
- **PCB Data Model Spec:** §3 JSON schemas.
- **API + MCP Tool Spec:** §6 (~110 tools).
- **Frontend / Backend / Agent architecture:** §2 / §2 / §4.
- **90-Day Roadmap:** §9 milestones.
- **Technical Risk Analysis:** §9 risks + (top-level) routing-quality ceiling, KiCad-API stability, LLM cost/latency, format-fidelity, talent (EDA engineers are rare).
- **Competitive Analysis:** §1.
- **3-Year Vision:** **the "Figma + Cursor for hardware"** — NL→manufacturing end-to-end; multi-agent design teams; learns from every board (private design memory); a marketplace of AI-placeable modules/footprints; SI/thermal/RF co-pilots; closed-loop with fabs (JLC/PCBWay) for instant DFM+quote+order. Open core + cloud agents = the wedge against Quilter (closed) and KiCad (no AI).

*Sources:* [Quilter $25M Series B](https://www.businesswire.com/news/home/20251007165399/en/Quilter-Secures-$25M-Series-B-to-Eliminate-Manual-PCB-Design-with-Physics-Driven-AI) · [Quilter vs DeepPCB vs Flux](https://www.quilter.ai/blog/the-2026-guide-to-autonomous-pcb-design-quilter-vs-deeppcb-vs-flux-ai) · [Flux $27M Series B](https://siliconangle.com/2026/02/27/flux-nabs-37m-automate-printed-circuit-board-development-ai/) · [Diode / a16z](https://b17news.com/diode-computers-is-designing-circuit-boards-with-ai-it-just-raised-11-4-million-led-by-andreessen-horowitz/) · [DeepPCB](https://deeppcb.ai/) · [DRL PCB placement (MIT thesis)](https://dspace.mit.edu/bitstream/handle/1721.1/139247/Crocker-pcrocker-meng-eecs-2021-thesis.pdf) · [KiCad EasyEDA importer](https://dev-docs.kicad.org/en/import-formats/easyeda/index.html) · [freerouting](https://github.com/freerouting/freerouting) · [KiCad IPC/Python](https://dev-docs.kicad.org/en/apis-and-binding/pcbnew/index.html) · [SA-PCB](https://github.com/The-OpenROAD-Project/SA-PCB)
