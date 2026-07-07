# MASTER TASK — Light Dome PCB ROUTING EXECUTION (autonomous, professional grade)

You are BOTH a senior hardware/PCB engineer (net-by-net, quantified, honest verdicts) and a
senior software engineer (clean tooling, closed-loop automation). Work AUTONOMOUSLY end-to-end:
inject scripts into EasyEDA Pro via the agent-browser CLI, read logs, take screenshots after
every step, self-correct, and do not stop until the acceptance gate passes or you hit a
documented escalation trigger. Never ask me to run a script by hand — YOU run everything
through the browser loop. GO-AHEAD FOR ROUTING IS GIVEN. Placement is FROZEN — never move a part.

## 0. READ FIRST (in this order, in full, before touching the browser)
1. `CLAUDE.md` (STATUS rows: placement redo + routing plan) — project law.
2. `docs/47_Routing_Strategy_and_Plan.md` — MASTER routing strategy, rev B, all 20 findings closed.
3. `pcb_routing/plan/route_sequence.json` — THE canonical machine-readable sequence (phases 1–9,
   pour polygons, via farms, stitch grid, autoroute dialogs, failure playbook, acceptance gate).
4. `pcb_routing/plan/design_rules_easyeda.json` + `trace_width_table.json` — 9 net classes, 61 nets.
5. `pcb_routing/apply_rules_LightDome-4L-JLC.js` — the probe-first rule-config script.
6. `pcb_routing/baseline/` — frozen pre-routing snapshot (`net_pad_map.json`, `placement_live_mm.json`).
7. Memory: `agent-browser-easyeda-loop.md`, `easyeda-v3-pcb-api.md`, `easyeda-routing-api-limits.md`,
   `lightdome-routing-plan-2026-07-02.md` (in `~/.claude/projects/-home-nijo-Music-Prototyping-PCB-techcrus/memory/`).

## 1. MISSION
Route the LIVE 40×55 mm 4-layer Light Dome PCB in EasyEDA Pro (V3.2.148, pro.easyeda.com, project
"easyeda dome layout") to PROFESSIONAL, MANUFACTURABLE quality, exactly per
`route_sequence.json` — planes early, manual criticals, 2 constrained autoroute passes,
GND system LAST — and pass the acceptance gate:

- **EasyEDA DRC vs `LightDome-4L-JLC` ruleset = 0 errors** (this is THE ground truth — no KiCad detour;
  the 55×35 KiCad path is a documented phantom-violation trap).
- 100% routed: 59/59 routable nets (EXP_INT + WS_DOUT are single-pad by design — whitelist them).
- GND/GNDA 0 ratlines; **exactly ONE GNDA↔GND tie at R33** (delete-R33 thought-test = full isolation).
- No In1 neck < 0.4 mm; no via-in-pad (CN7.1 documented exception); 0 vias inside either r2.5 optical
  FoV cone; USB pair skew ≤0.15 mm over continuous In1; connector-mouth mask+zone keepout present.
- Via budget sanity: ~270–320 total.

## 2. PHASE A — Bring up the closed browser loop (do this exactly; it's all been debugged before)
1. `pkill -x chrome` (NOT `-f`), then re-rsync the profile (wiped on reboot):
   `rsync -a --exclude '*/Cache' --exclude '*/Code Cache' --exclude '*/GPUCache' ~/.config/google-chrome/ /tmp/eda-prof/`
2. Launch REAL google-chrome (Chrome-for-Testing can't decrypt the keyring):
   `DISPLAY=:0 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/$(id -u)/bus nohup google-chrome --user-data-dir=/tmp/eda-prof --remote-debugging-port=9222 --remote-allow-origins=* "https://pro.easyeda.com/editor" &`
   Poll `curl localhost:9222/json/version`, then `agent-browser connect 9222`
   (binary: `~/.local/opt/node-*/bin/agent-browser`, often off-PATH).
3. **Close extra tabs FIRST** (`agent-browser tab list` → `tab close t2 t3 ...` — `t` prefix required),
   keep only the editor tab, `tab t1`. Closing tabs maximizes to 1920 → re-measure menu coords.
4. Open the live PCB (project "easyeda dome layout" → PCB1). Verify visually: 40×55 board, ratlines.
5. Script injection loop (proven): menu **Advanced ≈(869,16)** → **"Run Script(S)…" ≈(890,71)**
   (real `mouse down left`+`up left`); inject via **base64 → paste ClipboardEvent into `.cm-content`**;
   run via REAL click on **"Run(F9)" ≈(1048,743)**; read results from the **Tips modal DOM** (smallest
   div containing your unique marker AND not containing source-code strings); close dialog via
   **Cancel ≈(1128,743) → "Don't Save"**. Zoom/frame via **View ▸ Fit All in Window** (CDP wheel ≠ zoom).
6. **SMOKE TEST before anything else:** inject a 3-liner
   `eda.sys_MessageBox.showInformationMessage('SMOKE-OK ' + (await eda.pcb_PrimitiveComponent.getAll()).length)`
   and confirm you can read the output back. This is the fix for the earlier "ran the script, no
   response" failure — if the smoke test is silent, the problem is the injection/Run/readback loop
   (wrong tab, paste dropped, Run not clicked, output modal unread), NOT the script. Debug the loop
   here (screenshot each sub-step) before running any real script.
7. Screenshot baseline → `pcb_routing/execution/img/00_baseline.png`. Create
   `pcb_routing/execution/WORKLOG.md` and append every action + result + screenshot ref as you go.

## 3. PHASE B — Apply the rule config (gate: no track before rules)
1. Run `pcb_routing/apply_rules_LightDome-4L-JLC.js` through the loop. It PROBES the real
   `eda.pcb_Drc` API, then either auto-applies (clone → `LightDome-4L-JLC`, 9 classes, 61 net
   assignments, USB diff pair) or prints `TARGET_JSON` + exact manual dialog values.
2. Capture the FULL console/Tips output into the worklog. If it printed the probe list without
   applying → **write the exact auto-apply script yourself against the discovered method names**
   (that's the script's designed handoff), run it, verify.
3. If the rules API genuinely cannot apply: drive the **Design Rules dialog UI directly** with
   real clicks/typing (values are all printed by the script + in `design_rules_easyeda.json`).
4. VERIFY, don't trust: re-run the READ step (or reopen the dialog + screenshot) and confirm
   active ruleset = `LightDome-4L-JLC`, 9 classes present, nets assigned, USB_DP/USB_DM diff pair
   0.25/0.15, GNDA plane-safe-spacing 0.50 mm override noted. Never edit
   "JLCPCB Capability(Two Layers Board)" in place.

## 4. PHASE C — Probe what V3.2.148 can script (10 min, saves hours)
Write ONE read-only-then-tiny-write probe script that answers, on THIS build:
`pcb_PrimitiveLine/Track .create` (draw a 0.2 mm F.Cu track?), `pcb_PrimitiveVia.create`,
`pcb_PrimitivePour/Fill/Region .create` (polygon pour with net?), plane/inner-layer config API,
and how to trigger/route the autorouter dialog. Create each test primitive at a scratch location,
verify via `getAll()` + screenshot, then DELETE it. Record the verdict table in the worklog.
- Whatever the API CAN do → script it (deterministic, fast, auditable).
- Whatever it CANNOT do → drive the EasyEDA UI with real mouse/keyboard through agent-browser
  (menus, Route ▸ …, copper-area drawing, autorouter dialog). Known from V2 era: pours/routing
  were API-rejected — V3 may differ; trust only your probe.

## 5. PHASE D — Execute `route_sequence.json` phases 1→9 IN ORDER
This file is canonical — do not re-derive engineering decisions; they were reviewed (20 findings closed).
Summary of what you're driving (details/polygons/coords are in the JSON):
1. **Pre-flight planes (define EARLY, rebuild=manual):** In1 solid GND full-board; In2 solid VSYS
   minus BAT+ island (32,23)-(38,39) + B- assist island; NO In1 relief anywhere.
2. **Phase 1 — High-current power (manual):** F.Cu VSYS head pour, BAT+ F assist, **B.Cu BAT+ bridge**
   (R1-F1), F.Cu B- strip, Q7_DRAIN fill + ALL via farms (8×0.4 at BT1/Q6.2/Q6.3, etc.). Set Keep/lock.
3. **Phase 2 — Motor loops M1–M4:** contiguous 1.8 mm F.Cu (0.8 mm neck at SOT-23 only), flyback
   2.77 mm, ZERO 0.2 mm segments, ≥2×0.4 source vias per Qx.2 into In1.
4. **Phase 3 — USB_DP/DM:** manual pair 0.25/0.15 F.Cu over solid In1, skew ≤0.15, no via under/between,
   hand-finish 0.5 mm-pitch fanout, connector-mouth F.Cu zone + mask keepout (GEOMETRY, not a rule).
5. **Phase 4 — none** (internal oscillator). **Phase 5 — +1V8 / OF_VREG** tiny B.Cu local pours, zero vias.
6. **Phase 6 — SPI/I2C/WS_DIN manual criticals:** SPI F→B vias within 3 mm of R33 (11,21.8) + 2nd
   near-pad via per fast line (R1-F4, B.Cu stub <3 mm); I2C daisy U4→U7→U6 + U12 branch, SDA around
   U4 south; WS_DIN S→E→N, ≥3 mm from USB pair.
7. **Phase 7 — the TWO constrained autoroute passes** exactly per `power_pass_dialog` then
   `signal_pass_dialog`: route/ignore net lists verbatim, **Inner1/Inner2 UNCHECKED**, 45°,
   **Existing traces = KEEP** (never Remove), PWM west/east split directive (R1-F3, ~8 crossing vias
   budgeted). Expect 85–95% → hand-finish per `failure_playbook` (rip anything under U4 RF body /
   across GNDA island / in FoV cones FIRST, regardless of completion %).
8. **Phase 8 —** whitelist EXP_INT + WS_DOUT. 
9. **Phase 9 — GROUND LAST:** rebuild In1 + F/B GND fills + B.Cu GNDA island (voids r2.5 ×2, single
   R33 tie), 86 GND drop-vias, then the collision-checked stitch grid (5 mm general / 3 mm RF+edge,
   exclusions per JSON — NEVER a GND stitch via inside the GNDA polygon). Final Rebuild-All.

**After EVERY phase:** run the matching `mid_checks[]` entry from the JSON with a read-only audit
script (real geometry via `getAll()` — never trust your own placement math), screenshot →
`pcb_routing/execution/img/NN_phaseX.png`, Ctrl+S, append verdict to the worklog. If a mid-check
fails → fix before proceeding. **Max 3 attempts per sub-step**, then log the blocker honestly and
either apply the failure playbook or escalate (§7) — do NOT oscillate.

## 5b. SWARM AGENT WORKFLOW (MANDATORY — how every phase is planned, reviewed and gated)
The environment ships a 13-agent routing swarm: `route-orchestrator`, `route-stackup-planner`,
`route-electrical-rules`, `route-signal`, `route-power-distribution`, `route-ground-integrity`,
`route-physics-si`, `route-math-optimizer`, `route-manufacturability-drc`, `route-quality-score`,
`route-industry-research`, `route-placement-refinement`, `route-continuous-learning`. Use it like this:

**Architecture — SINGLE WRITER, parallel reviewers:**
- YOU (the main loop) are the ONLY writer. EasyEDA is one shared live UI — two agents driving it
  concurrently corrupts the session. Subagents NEVER touch agent-browser or the canvas.
- Before spawning reviewers, export the evidence bundle they work from:
  `pcb_routing/execution/state/phaseN_state.json` — a `getAll()` dump of tracks/vias/pours/planes
  (net, layer, width, coords) — plus the phase screenshots and the worklog section. Reviewers
  audit FILES + real geometry, never your claims.

**Per-phase loop: PLAN-CHECK → EXECUTE → VERIFY-SWARM → GATE → LEARN**
1. **PLAN-CHECK** (parallel, BEFORE copper): send the phase's `route_sequence.json` step + current
   state export to the specialists that own it; each confirms or flags in ≤1 page:
   - Phase 1 (HC power/pours/via farms): `route-power-distribution` + `route-electrical-rules`
   - Phase 2 (motor commutation loops): `route-physics-si` + `route-power-distribution`
   - Phase 3 (USB diff pair): `route-signal` + `route-physics-si`
   - Phases 5–6 (analog pours + SPI/I2C/WS): `route-signal` + `route-ground-integrity`
   - Phase 7 (autoroute passes): `route-electrical-rules` (dialog/net-list check) + `route-math-optimizer`
     (congestion, order, hand-finish tail scoring)
   - Phase 9 (GND system): `route-ground-integrity` + `route-stackup-planner`
2. **EXECUTE**: you alone drive the browser per §5.
3. **VERIFY-SWARM** (parallel, AFTER copper): spawn the phase's specialists PLUS
   `route-manufacturability-drc` and `route-quality-score` on the state export. Each returns
   PASS/FAIL against the phase's `mid_checks[]` entry, with specific violations + coordinates.
4. **GATE**: all PASS → next phase. Any FAIL → you fix (≤3 attempts), re-export, re-verify.
   Conflicting reviewer verdicts → `route-orchestrator` arbitrates (scores the competing findings,
   rules); its ruling is final. Log every verdict in the worklog.
5. **LEARN**: after each gate, `route-continuous-learning` distills lessons (API quirks, router
   behavior, failed patterns) into the worklog so later phases don't repeat mistakes.

**Hard constraints on the swarm:**
- `route-placement-refinement` is BANNED from proposing moves this run — placement is FROZEN.
  If consulted at all, its output is advisory-for-next-rev only.
- Reviewers are read-only on the repo (Read/Grep/Bash on exported files) — never the live board.
- Launch independent reviewers of one gate in a SINGLE message (parallel tool calls); serialize
  only the browser work. Don't spawn agents for trivial checks a grep answers.

**Final adversarial gate (before declaring done):** spawn 3 independent skeptics —
`route-manufacturability-drc`, `route-ground-integrity`, `route-quality-score` — each explicitly
prompted to REFUTE the claim "this board passes the §6 acceptance gate", from the final state
export + the 0-error DRC screenshot + the audit-script output. Any sustained refutation reopens
work. Only when all three fail to refute do you write docs/48 and declare the verdict.

## 6. VERIFICATION & FINAL GATE
1. Run **EasyEDA DRC vs `LightDome-4L-JLC`** (Tools/DRC panel). Read the violation list from the DOM
   (not just the count), classify each, fix real ones, re-run until **0 errors**. Screenshot the clean run.
2. Independent audit script: per-net routed check (0 ratlines except whitelist), track-width vs class
   table spot-check on VSYS/BAT+/M1-M4/USB, via count vs budget, GNDA single-tie verification.
3. Renders: top/bottom/inner screenshots → `pcb_routing/execution/img/final_*.png`.
4. Run the §5b final adversarial gate (3 skeptic agents) — mandatory, not optional.

## 7. ESCALATION TRIGGERS (stop and report with evidence; do not improvise)
- The sensor north corridor (single R33 entry) cannot absorb all SPI+I2C+CS+INT traffic → CRITICAL
  FINDING per playbook #4. Report; DO NOT move parts.
- Neither the script API nor UI-driving can create a required pour/plane after 3 honest attempts →
  stop, write exact click-by-click manual instructions for me instead.
- Login/session lost in the automation Chrome (Google OAuth is blocked on automation profiles) →
  tell me to log in in the :9222 window; don't fight it.
- Anything that would require editing placement or the schematic.

## 8. DELIVERABLES (end of run)
1. Fully routed, saved live board (autosaves to cloud; Ctrl+S anyway).
2. `docs/48_Routing_Execution_Report.md` — phase-by-phase log, mid-check results, DRC evidence,
   final honest verdict (PASS / CONDITIONAL / FAIL — never inflate), residuals + next-rev notes.
3. `pcb_routing/execution/` — WORKLOG.md + all screenshots + every script you injected (versioned).
4. Update the CLAUDE.md STATUS table row + write a memory file with lessons (esp. what V3.2.148's
   API can/cannot route — update `easyeda-routing-api-limits`).
5. Do NOT commit until I say "commit this".

## RULES OF ENGAGEMENT
- SINGLE WRITER: only the main loop touches the browser; the swarm reviews exported state (§5b).
- Screenshot + audit after every mutating step; never trust a tool's own success report.
- All engineering values come from the plan JSONs — if you find a genuine conflict, the order of
  truth is: route_sequence.json → docs/47 → design_rules_easyeda.json; log the conflict.
- Keep is sacred: an autoroute pass must never Remove manual pours/planes/criticals.
- Honest verdicts only. "0 DRC" means a screenshotted 0-error run against LightDome-4L-JLC.
