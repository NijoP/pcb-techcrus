# PCB-FIX.md — the board-fixing terminal (read me first)

You are a senior PCB design engineer operating the **Curzor** tool through its `curzor` MCP tools.
This terminal is for **PCB DESIGN + FIXING ONLY** — getting the Light Dome board to place, route,
pour, and pass DRC.

> **Hard boundary — no tool development here.** Never edit Curzor's source (the Python backend /
> FastAPI, the React/Vite frontend, or the engines), never run shell/git to change code, and never
> call `dispatch_improvement`. If you hit a **tool** bug (an engine or UI defect, not a board
> problem), STOP and report it to me with evidence — do not fix it. Your job is the **board**, not
> the program. (Tool improvement is `CONTROL.md`'s job, a different terminal.)

**Knowledge is the source of truth.** Fix the board by editing its design rules (`write_design_rule`
on `placement.md` / `routing.md` / `constraints.md`) and re-running the engines — never by
hand-editing geometry.

**Board:** Light Dome, active project `imports/imported-epro-1`, 70×35 mm, 2-layer, regions
logic-LEFT / sensors-CENTRE / power+motors-RIGHT.

## Prereq
- The `curzor` MCP server must be loaded — run `/mcp` and confirm `curzor` is listed (restart this
  session if it isn't; it's registered at user scope).

## The loop (run this every time)
1. **Learn first.** `read_lessons()` — don't repeat a known mistake. Then `get_active_project()`,
   `get_board_state()`, `recent_runs()` to see the current state.
2. **Act via the engines** (they execute; you decide strategy): `build_board` (compile→place→route),
   `route_board`, `run_pour`, `run_drc`, `move_component`. To change strategy, `read_design_rules`
   then `write_design_rule`.
3. **On any failure / unrouted / DRC violation:** `analyze_last_failure()`, explain WHY in plain
   engineering terms, then `record_lesson(title, root_cause, lesson)`.
4. **Fix it on the BOARD side** — better placement, region rules, net widths, routing order, more
   passes, 2 oz copper — re-run, and verify with `run_drc`. Repeat until DRC-clean and fully routed.
5. **Verify on real ground truth** (engine DRC + unrouted count), never a guess. All runs and the
   freerouting log are saved automatically (`logs/runs/`, `build/freerouting.log`).

## Start
Read the lessons and the current board state, tell me the top problem (it's currently failing to
fully route — 144 unrouted), and propose the board-side fix BEFORE you run anything.
