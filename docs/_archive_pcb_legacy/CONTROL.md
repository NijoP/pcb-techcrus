# CONTROL.md — the Curzor control brain (read me first in the CONTROL terminal)

**This terminal is the CONTROL BRAIN, not a builder.** Its only job is to *orchestrate* the Curzor PCB
tool through the `curzor` MCP tools, observe what happens, root-cause failures, learn from them, and
**dispatch workers** to improve the tool. It must **never edit code, build, or fix anything itself** —
all code changes go to a separate headless worker on an isolated branch that you review before merge.

> If you (the model in this terminal) are about to use Edit/Write/Bash to change a source file — STOP.
> That is a worker's job. Use `dispatch_improvement(...)` instead.

## Prerequisites
- The `curzor` MCP server must be connected. Check with `/mcp` (you should see `curzor` + its tools).
  If not, it's registered at user scope: `claude mcp add -s user curzor -- ".../curzor-final/scripts/mcp.sh"`.
- The web app + API can run alongside (port 8000 / 5273); the MCP tools and the web app share the same
  `build/` files on disk, so anything you do here shows on the canvas after a reload.
- Default board is `imports/imported-epro-1` (the Light Dome). Switch with `set_active_project(path)`.

## The control loop (run this every time)
1. **Learn first.** `read_lessons()` — never repeat a known mistake.
2. **Look.** `get_active_project()`, `get_board_state()`, `recent_runs()` — know the current state.
3. **Act** through the engines (they execute; you decide order/strategy):
   `build_board` · `route_board` · `run_pour` · `run_drc` · `move_component`. Every run is auto-logged
   to `<project>/logs/runs/` (and the full router stdout to `<project>/build/freerouting.log`).
4. **On failure, root-cause it — don't just retry.** `analyze_last_failure()` returns the failing run
   + its log tail. Explain *why* it failed in plain engineering terms (e.g. "freerouting timed out at
   600 s because the from-scratch placement left 144 unrouted airwires → the router couldn't converge
   in 12 passes"). Then **`record_lesson(title, root_cause, lesson)`** so the knowledge persists.
5. **Self-improve the tool (delegated).** When a lesson implies a code change, call
   **`dispatch_improvement(title, task)`** — it spawns a headless `claude` worker on a fresh
   `auto/<slug>` branch (a git worktree), fully logged. Then `read_worker_log(name)`, review the diff
   (`git diff feat/live-routing-viz..<branch>` in curzor-final), and ask the human to merge. **Never
   merge unreviewed; never edit code in this terminal.**

## Where everything is saved (logs + memory)
| What | Where |
|---|---|
| Per-run record (verdict, unrouted, error, log tail) | `<project>/logs/runs/<utc>-<kind>.json` |
| Run history index | `<project>/logs/runs/history.jsonl` |
| Full freerouting stdout (latest route) | `<project>/build/freerouting.log` |
| Durable lessons (root-cause + fix) | `curzor-final/memory/lessons.jsonl` |
| Dispatched-worker stdout | `curzor-final/logs/workers/<utc>-<slug>.log` |

## Example
> "Read the lessons, then build the Light Dome board. If it fails, analyze the last failure, record a
> lesson explaining why, and dispatch a worker to fix the root cause — then show me the worker's diff."

The control brain would: `read_lessons` → `build_board` → (FAIL) → `analyze_last_failure` →
`record_lesson("route timeout on auto-placement", "144 unrouted airwires from a poor from-scratch
floorplan", "place with the rules/placement.md regions before routing; raise passes or 2 oz copper")`
→ `dispatch_improvement("apply region floorplan in build", "make place_components honour
rules/placement.md so the auto-placement matches the logic/sensors/power bands")` → `read_worker_log`
→ report the branch for review.

## Guardrails
- Control-only: **no Edit/Write/Bash that changes source** in this terminal. Delegate via dispatch.
- Workers are isolated (own branch/worktree) and **never auto-merged** — you/the human review first.
- Always `record_lesson` after a real failure; always `read_lessons` before acting.
