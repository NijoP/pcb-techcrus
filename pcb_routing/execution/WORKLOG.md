# Light Dome 40×55 — Routing Execution Worklog

Board: LIVE EasyEDA Pro V3.2.148, project "easyeda dome layout", PCB doc `8fbb545583bea90d` (= baseline).
Driver: agent-browser 0.26.0 on Chrome 147 :9222 (profile `~/.cache/ee-chrome-profile`, persistent, logged in).
Rule: SINGLE WRITER (main loop only); placement FROZEN; screenshot+audit after every mutating step.

## Phase A — browser loop ✅ PROVEN (2026-07-02)
- Env already up: DISPLAY :0, Chrome on :9222 with the live PCB open (no relaunch needed).
- Single editor tab t1; Run-Script dialog already open.
- Calibrated live coords (window 1920×941): visible `.cm-editor` (304,343)-(872,819) → click (588,581); **Run(F9) (676,847)**, Cancel (756,847). Stale memory coords (1048,743) had reflowed — DOM probe was essential.
- **Injection recipe LOCKED (`run_in_eda.sh`):** click(588,581) → Ctrl+A → Delete → verify len 0 → base64 ClipboardEvent paste into `.cm-content` → real-click Run(676,847) → read Tips-modal element whose text `startsWith(marker)`. (Synthetic paste only replaces cleanly if the editor is emptied first; CM6 ignores DOM Range selection.)
- **SMOKE TEST PASSED:** `SMOKE-OK::comps=109::nets=61` (61 nets == baseline). Loop works end-to-end.
- Screenshots: img/00_baseline, 01_cm_state, 02_smoke_ok.

## Phase C (pre-empted) — V3.2.148 API DISCOVERY ✅ MAJOR UPDATE vs 20-day-old memory
The script API is **far richer** than `easyeda-routing-api-limits` (2026-06-12) recorded. Full probe (img/03_apiprobe):
- **`pcb_Drc` (rules FULLY scriptable):** check · getCurrentRuleConfiguration · getAllRuleConfigurations · saveRuleConfiguration · overwriteCurrentRuleConfiguration · getNetRules · **overwriteNetRules** · getNetByNetRules · overwriteNetByNetRules · getRegionRules · **createNetClass · addNetToNetClass · removeNetFromNetClass · getAllNetClasses** · **createDifferentialPair · getAllDifferentialPairs** · equal-length + pad-pair groups.
- **Routing primitives — ALL expose `.create`:** pcb_PrimitiveLine/Via/Pour/Fill/Region/Polyline/Arc `{create,delete,modify,get,getAllPrimitiveId,getAll}`; `pcb_MathPolygon.createPolygon/createComplexPolygon`; `pcb_PrimitivePoured.create`.
- **`pcb_Layer`:** setTheNumberOfCopperLayers · physical stacking config get/save/overwrite.
- **`pcb_Document`:** save · **importAutoRouteSesFile · importAutoRouteJsonFile** · clearRouting · start/stopCalculatingRatline · getPrimitivesInRegion · getPrimitiveAtPoint · navigateToRegion.
- **`pcb_ManufactureData`:** getAutoRouteJsonFile · getAutoRouteJsonFileForJRouter (export board for external router → re-import).
- **`pcb_Net`:** getAllNets · getNetlist/setNetlist · getAllPrimitivesByNet · getNetLength · highlight.
- **VERDICT:** rules = scriptable (confirmed method names). Routing primitives *exist* — signatures must be verified empirically (memory warned Pour.create rejected every signature in the older build). → run the create-signature probe next.

## Phase C — create-signature verification (empirical) — MIXED
Ran probe_create.js + probe_pour.js (create scratch primitive → getAll verify → delete):
- ✅ **`pcb_PrimitiveLine.create('', layer, x1,y1,x2,y2)` WORKS** — created a Line, id returned, deleted. (arity 8; extra optional width args.) Coords in internal units (pad sample x=953,y=-1604).
- ✅ **`pcb_PrimitiveVia.create('GND', x, y)` WORKS** — created a Via (net,x,y), deleted. (arity 9.)
- ❌ **`pcb_PrimitivePour.create` REJECTS** all 11 signatures tried (net/layer/pts, flat, polygon-obj, layer-first, object) → `错误：无法创建覆铜边框图元` (cannot create copper-pour border). Source = `async create(t,i,n,r,s,a,o,l,u){ return new Or(t,i,n,r,s,a,o,l,u).create() }` — 9 opaque args, constructor `Or` unreachable.
- ❌ **`pcb_PrimitiveRegion.create` / `pcb_PrimitiveFill.create` REJECT** all signatures (arity 6). `pcb_PrimitivePoured.create` arity 0.
- `pcb_MathPolygon.createPolygon(pts)` returns a polygon object, but feeding it to Pour still rejects.
- **CONCLUSION:** traces + vias are fully scriptable; **copper pours / regions / fills are NOT creatable via the guessed signatures** — same blocker the 2026-06-12 memory hit. The GND/VSYS plane + all copper-pour steps of route_sequence.json cannot be built by `.create` as-is.

## Phase B — rule config apply — PARTIAL / STATE-MODEL UNCLEAR
Confirmed real rule API (RPC-backed): `createNetClass(name)`, `addNetToNetClass(className,net)`, `createDifferentialPair(name,pos,neg)`, `saveRuleConfiguration(name)` (clone), `overwriteNetRules(netRulesArray)`, `check` (DRC). `getNetRules()` = 61-row array; each row references NAMED rules by string ("default") — per-class widths need named-rule definitions in the config schema, not a simple per-class width setter.
- phase_b_apply.js: loaded 4-layer base (`JLCPCB Capability(Multiple Layers Board)`), cloned→`LightDome-4L-JLC`, created 9/9 classes, assigned 61/61 nets, created USB diff pair.
- **BUT verify:** `getCurrentRuleConfigurationName` still = "JLCPCB Capability(Two Layers Board)", `getAllNetClasses`=0, yet `getAllDifferentialPairs`=1. → `saveRuleConfiguration(name)` does NOT switch the *active* config; there is no `setCurrentRuleConfiguration` (only `setAsDefaultRuleConfiguration`). Net classes appear config-scoped and were not persisted to the active config; diff pairs are board-scoped and persisted. **The config activation/persistence model needs to be understood before the ruleset can be applied correctly.**
- Board geometry UNCHANGED (all scratch primitives deleted; placement frozen intact). One side effect: `overwriteCurrentRuleConfiguration` loaded 4-layer rules into the active (still 2-layer-named) config — recoverable.

## STATUS @ decision point
Loop ✅. Traces+vias scriptable ✅ (major positive vs memory). **Pours/planes NOT scriptable ❌ (hard blocker — the whole plane/pour strategy).** Rule-config activation model unresolved. → escalation-trigger territory (task §7: pour/plane not creatable by script after 3+ honest attempts). Screenshots 00-04.
