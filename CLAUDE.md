# CLAUDE.md — Techcrus "Light Dome" (read me first, every session)

**On opening this project in a fresh terminal, do this before anything else:**
1. **Adopt both personas at all times:** a **senior software engineer** (clean, structured
   EasyEDA standalone JS; tooling; skills) **and a senior hardware/PCB design engineer**
   (rigorous net-by-net thinking, quantified, honest verdicts, "place nothing over wrong").
2. **Follow the project skills in [`skills/`](skills/README.md).** Read the relevant
   `SKILL.md` *in full* before acting. The user may simply say **"follow the skills"** — that
   means: run the loop below using these skills, no re-explaining needed. These skills are
   packaged as the **`light-dome-hw`** plugin (see [`skills/README.md`](skills/README.md));
   on a **fresh clone** activate them once: `claude plugin marketplace add <repo>` then
   `claude plugin install light-dome-hw@light-dome-skills --scope project`.
3. **Treat the docs as the source of truth**, in this order: `docs/build_sheet.md` →
   `docs/net_connection.md` → `docs/16_Engineering_Constraints_Verdict.md` → the rest of `docs/`.

## What this project is
A compact **BB-8-style illuminated robotic sphere PCB** ("Light Dome") — ESP32-C3-MINI-1U-N4X,
IMU + PMW3901 optical-flow + VL53L4CD ToF, 4 motor channels (≤2 motors each), 1S LiPo ≤1800 mAh,
USB-C charge+program, RGB light dome. **Prototype board = 70 × 35 mm landscape** (client-approved
2026-06-12, up from the earlier 45×45 square / 32×32 target — the client lifted the size cap). The
2:1 ratio is the key win: it lets us partition **quiet logic LEFT / sensors CENTRE / noisy power+
motors RIGHT**. Component courtyard area ≈1130 mm² → ~46% density on 2450 mm² = lean-but-safe for
2-layer. Full background: `README.md` + `docs/`. Origin: client call/brief/sketch transcribed
in `detials/` (`transcription.md`, `transcription_roadout.md`).

## The working loop (the "goodness" of how we work)
**docs → generate one section → senior review → fix → next section.**
1. **Docs** (`skills/hw-design-docs`): keep `build_sheet.md` + `net_connection.md` exact and in
   sync; surface conflicts; dated `🔄` banners on changes.
2. **Generate ONE section** (`skills/easyeda-schematic-gen`): copy `skills/section_template.js`,
   fill only the CONFIG block (PARTS + PASSIVES from the build sheet) → save as `<section>.js`
   → user runs it in EasyEDA **Settings ▸ Extensions ▸ Standalone Script**.
3. **Review** (`skills/senior-hw-review`): net-by-net vs build sheet/net list → PASS / CONDITIONAL
   / FAIL verdict → fix → only then move on.

## Hard rules (do not relearn the hard way — full reasons in the API reference)
- Connect by **NET NAME** via `eda.sch_PrimitiveWire.create([x,y,x2,y2], netName)`.
- **Never `search()[0]`** — token-match the part name; **reject arrays** (`4D03…`/`CAY16`);
  passives = search `"<value> 0603 <resistor|capacitor>"`, prefer the clean single.
- **Stub direction:** axis from `pin.rotation`, sign from symbol centroid (no shorts); `OUT≈90`.
- **Designators:** the script API can't set them → **Design ▸ Annotate (project-wide)**.
- **One schematic, multiple PAGES** (not separate schematics) so nets merge + refdes are unique.
- **Online** for specialty parts (offline lib lacks ESP32 module / sensors / MAX17048 / AO3400 /
  WS2812B). Retry search with backoff; ~150 ms between parts.

## STATUS — resume here (update this as sections complete)
| Section | File | Verdict |
|---|---|---|
| USB-C input + ESD | `usb.js` | ✅ PASS (build_sheet §1) |
| Charger (TP4056) | `charger.js` | ✅ PASS (build_sheet §2) |
| Cell protection (DW01A+FS8205A) | `protection.js` | ✅ PASS (build_sheet §4) |
| LDO (ME6211C33M5G-N) | `ldo.js` | ✅ PASS (build_sheet §5) |
| Fuel gauge (MAX17048) | `fuelgauge.js` | ✅ PASS (build_sheet §6) |
| I²C pull-ups + Expander (PCF8574T) | `expander.js` | ✅ PASS (build_sheet §7) |
| MCU (ESP32-C3-MINI-1U-N4X) | `mcu.js` | ✅ PASS (build_sheet §8) |
| RF — U.FL (J2) | — | ✅ DROPPED — -1U onboard IPEX (build_sheet §9) |
| IMU — ICM-42688-P (SPI) | `imu.js` | ✅ PASS (build_sheet §10) |
| Optical-flow — PMW3901 + 1.8V LDO (U10) | `optflow.js` | ✅ PASS (build_sheet §11) — VDD on new `+1V8` rail |
| ToF — VL53L4CD (I²C) | `tof.js` | ✅ PASS (build_sheet §12) |
| Motor drivers ×4 (AO3400A + SS54) | `motors.js` | ✅ PASS (build_sheet §13) — Rg 47Ω, solder pads |
| Light Dome — WS2812B ×2 | `lightdome.js` | ✅ PASS (build_sheet §14) |
| **— ALL SECTIONS COMPLETE —** | **next: consolidate → Annotate → netlist → DRC** | project-level wrap-up |
| **PCB routing** | `docs/22_PCB_Routing_Rules_and_Plan.md` | ⛔ **NOT autonomously routable via the script API** — `pcb_PrimitivePour`/`Polyline`/`Region`/`Fill`.create all reject every signature tried (undocumented), and the auto-router needs a UI-recognized board outline (4 layer-11 lines aren't accepted → "draw a board outline first"). Routing MUST be done in EasyEDA's UI (interactive). Knowledge base + plan + IPC-2221 widths ready in docs/22. **Cross-marks were R1/R2 (CC res) on the USB-C pads → moved pad-clear; pad-level DRC (`/tmp/pcb_padDRC.js`) = 0 violations board-wide.** |
| **PCB placement (70×35)** | `pcb_place.js` (v21) + surgical C1/C2 + R1/R2 fix + `docs/21_PCB_Region_Plan.md` | ✅ TWO-LAYER, **0 PAD-LEVEL + 0 SPACING VIOLATIONS** (independent audit, 5356/5356 pairs ≥0.4mm). Region-planned (A MCU/B sensors/C reg+dome/E power/F latch/G motors), **pin-aware** (decap-on-pin, gate-R at FET gate) + **rotation** to current flow + **USB-C opening to edge** (geometry-verified) + **connector footprints inflated +1mm** (pad bbox underestimates the shell). **BOTH layers: TOP 57 / BOTTOM 47** (decaps on bottom). 104/104, outline 70.0×35.0. Built-in relaxation + spread-fallback; verify with `/tmp/pcb_audit.js` (real geometry) — **always screenshot + audit, never trust the placer's own grid model**. **KEY BUGS:** (1) re-`getAll()` after placement before origin-offsets (stale snapshot → 2mm phantom overlaps); (2) param-tuning relaxation oscillates (3→6→3→9→10→2) — converge by surgically re-placing the FEW residual violators, not re-tuning. Antenna keep-out N/A for -1U (IPEX). **Routing still interactive.** |
| **PCB 2-layer @ 100×50** | `docs/26_PCB_2Layer_100x50_Replan.md` + `build/board_routed.kicad_pcb` | ✅ **2026-06-17 DONE — 0 UNROUTED / 0 DRC@0.127mm (JLCPCB std), 2-layer.** Client kept 2-layer, outline **100×50** (~23% density), USB-C placed in the U7↔ESP32 left-edge gap (the unlock — D± fanout clearances ≥0.15mm). **57/57 nets, 1267 trk / 219 via**, via-stitched GND plane both layers + GNDA island. Method (by the rules): good placement → thin 0.2mm tracks (freerouting bulk) → power carried by copper pours → GND pour closes the last open → hand-finish exact tracks where needed. **Gerbers exported** → `build/manufacturing/`. Tools: `lab/scale_place_100x50.py`, `lab/pour_all_100x50.py`, `lab/finish_exact.py`. Supersedes 4-layer (`docs/25`) and old 70×35 2-layer (`docs/19`). |
| **PCB 4-layer @ 100×50 (DELIVERED)** | `docs/30_PCB_4Layer_Delivery_Handoff.md` + `build/board_4L.FINAL.kicad_pcb` + `build/manufacturing_4L/` | ✅ **2026-06-21 DELIVERED — 0 UNROUTED / 0 SHORTS / 12 non-functional DRC items, 4-LAYER.** Method that finally worked: **promote the proven 0-unrouted 2-layer routing to 4-layer** (4-layer was for the ~10.5 A current, NOT routability). Stackup **F sig · In1 GND plane · In2 VSYS plane · B sig**. Inner planes tied with **collision-checked stitching vias (NEVER a blind via-per-pad** → that gave 250-815 shorts). From-scratch 45×35/60×40 4-layer never converged (815 viol) — density too high; delivered at **100×50** (documented size trade). DRC ground truth = `kicad-cli` only. Residual 12 = 7 single-spoke thermals + 3 sub-0.13mm USB-C 0.5mm-pitch D± fanout grazes + 2 connector-footprint-inherent holes — all manufacturable; finish the USB-C fanout interactively for a perfect 0. **Gerbers(In1.g1/In2.g2)+drill+CPL+BOM+renders → `build/manufacturing_4L/` + `LightDome_4Layer_manufacturing.zip`.** |
| **PCB 4-layer @ 55×35 — PRODUCTION-READY (kicad/LightDome)** | **FINAL `kicad/LightDome/LightDome_finish_v7.kicad_pcb` (+ `.kicad_pro`)** + `docs/45` Production Readiness Report (+ `docs/38`–`44`) + ZIP `~/Downloads/LightDome_finish_v7_PRODUCTION_*.zip` + persistent engine `kicad/route_tools/` | ✅ **2026-06-29 — PRODUCTION-READY: 100% routed / 0 DRC ERRORS / 0 shorts / netlist parity-clean / JLCPCB-4L-1oz PASS (even at strict floor), @55×35.** v7 = v6 + final-validation swarm (9 Opus agents: 6 validate → 1 recover → 2 verify) that REALLY fixed all 6 errors (U7.1 thermal solid-connect; 5 USB-C mask bridges via VBUS-fanout reroute + F.Cu connector-mouth zone keepout — proven geometry not rule-mask) + hardened the 10.5A path (BAT+ 0.2→1.2mm + choke via; motor M1-M4→0.8mm; VSYS stitch vias) + cleared 104 text_height + 2 hole_to_hole. Residual = 336 silkscreen-only warnings (cosmetic, intractable at 108pt/55×35) + 2 LOW next-rev power-pour-via polish items. NO status LEDs (recommend next schematic rev — adding breaks parity). Verdict: SHIP. Finished the prior 95.7% (`LightDome_routed.kicad_pcb`) to PRODUCTION-READY via autonomous swarm. Verify: `kicad/route_tools/drc.sh <board>` (THE ground truth — kicad-cli reads rules from the sibling `.kicad_pro`; bare `.kicad_pcb` gives phantom violations). **Method that worked:** re-floorplan-by-moving-parts is IMPOSSIBLE here (2 Opus agents, 0 moves; cluster has no slack, moving U7→22 shorts) → instead **rip-up-reroute the OBSTRUCTING tracks** (Q4_G, I2C_SCL F-fences, CHG_STAT In2 picket) with an **accurate rotated-rect-pad router** (`route_tools/work/agentX/arouter.py`; the disk-model `maze.py` shorts on fine pitch), + relocate the mis-placed R7 gate-resistor off U4's pad field, + **documented DFM relax** (edge 0.25, clearance 0.15, hole 0.20 — all JLCPCB-4L-safe). Residual = **6 non-functional error-DRC** (5 USB-C Type-C footprint mask bridges + 1 redundant U7.1 thermal — manufacturable) + **~440 PRE-EXISTING cosmetic silk** warnings (baseline identical; optional polish). Engine moved `/tmp`→repo so reboots can't wipe it. Lessons: docs/38 + memory. |

| **PCB placement REDO @ 40×55 (LIVE EasyEDA) — APPROVED + HAND-SOLDER REFINED** | `docs/46_PCB_Placement_Redo_Report.md` (§7) + `pcb_placement/redo/placement_refined.json` + `refdes_silk_plan.json` | ✅ **2026-07-02 — redo approved as baseline; PM refinement pass APPLIED+SAVED: hand-solder spacing + full refdes silk.** 32 surgical moves (≤1.75mm; LED row re-pitch 3.0, D6 off USB shell, motor D/R rows +0.25y, Q5 half-step…) → **all same-layer gaps ≥0.49mm** (whitelist: D1-D4 channel pitch 0.42, U2-U3 0.497). All 108 refdes re-placed center-anchored via **measured** text bboxes (`pcb_Primitive.getPrimitivesBBox`; `pcb_PrimitiveAttribute.modify` w/ `alignMode:5`=center): ICs fs40/passives fs32, **0 label-label, 0 label-under-part, 0 M2-screw/ring/OOB** (live readback). Sensor labels at ring boundaries (rings silk-free). Renders `refine_top/bottom.png`. **Gotcha: pad-level rotation attrs stay stale — audit real geometry via component rotation.** NEXT: routing (do not start without go-ahead). |
| **PCB ROUTING PLAN @ 40×55 (LIVE EasyEDA) — PLANNING COMPLETE, READY TO DRIVE** | `docs/47_Routing_Strategy_and_Plan.md` (MASTER, rev B) + `pcb_routing/plan/{route_sequence,design_rules_easyeda,trace_width_table}.json` + `{knowledge_graph,optical_sensor_review,trace_width_table,verification_findings}.md` + `pcb_routing/baseline/` (frozen snapshot) | ✅ **2026-07-02 — MASTER-TASK Phases 1–8 (planning) DONE + all 20 review findings (R1×6 + R2×14) TRIAGED & CLOSED (rev B); 0 findings need a move → PLACEMENT FROZEN.** Feasibility 78/100, 61 nets, ~270–320 vias. **Key adopted engineering calls:** (a) **B.Cu 1oz BAT+ bridge** ∥ In2 island (In2 0.5oz alone under-rated 3.15A@ΔT20; R1-F1); (b) **PWM west/east split** — PWM1/2 west around SW1 over solid In1, PWM3/4 centre/east +8 vias (R1-F3); (c) In1 stays **100% solid**, GNDA = **B.Cu-only island** single-tie R33, In1-relief RETRACTED board-wide (C1/R2-F3); (d) M1–M4 **1.8mm** POWER_MOTOR (R2-F5); (e) rule config = **9 classes** GND/GNDA split (R2-F11), +3V3/ANALOG_PWR max raised (R2-F10). Method: define In1/In2 planes early (manual rebuild) → manual criticals (USB/SPI/I2C/HC pours+farms) → 2 constrained autoroute passes (Inner UNCHECKED, corrected foreign-net-traversal keepouts R2-F2/F9) → **GND pour + λ/20 stitch LAST** (GNDA tied at R33 only). DRC gate = **EasyEDA DRC vs LightDome-4L-JLC ruleset** (R2-F13; no KiCad file — 55×35 path is phantom-trap). **NEXT (needs go-ahead): apply `design_rules_easyeda.json`, then drive `route_sequence.json` interactively in EasyEDA.** Remaining gates = client sign-offs only (Q5/Q6/C36/FR-17/VL53L3CX BOM/SW1 — copper-independent, §16). |

**Open project-level items to resolve before netlist/PCB:** (1) consolidate all sections into
**one schematic with multiple pages** (currently separate Schematic1/2/3 → nets won't merge,
designators collide); (2) run **project-wide Annotate**; (3) confirm online library parts.

## Git / housekeeping
- Working branch: `docs/light-dome-32mm-update`. Commit/push only when asked; branch off `main`
  if on the default branch.
- Tracked: `CLAUDE.md`, `skills/`, `.claude-plugin/marketplace.json` (the `light-dome-hw`
  plugin definition), `docs/`, `*.js`, `detials/*.md` + images. **Ignored:** `.claude/`
  (incl. the per-clone plugin enable-state), large audio (`detials/*.wav`, `*.m4a`).
- After editing a skill, **commit** then `claude plugin marketplace update light-dome-skills`
  — the plugin caches the *committed* `skills/` tree, not the working copy.
- End commit messages with the Co-Authored-By line per the harness rules.

> TL;DR for a fresh terminal: read `skills/README.md`, act as senior SW+HW engineer, run the
> loop, build the **next** section in STATUS, and verify with `senior-hw-review` before moving on.
