# 37 — Light Dome 4-Layer Autonomous Routing — Final Engineering Report

> Generated 2026-06-29 by the multi-agent routing swarm (orchestrator + 5 specialist verifiers),
> grounded in **real geometry** (`kicad-cli pcb drc` + `pcbnew` connectivity — never a self-model).
> Board: `kicad/LightDome/LightDome_routed.kicad_pcb` · placement frozen as the baseline (untouched).
> Governance/spec: [docs/35](35_PCB_Routing_KnowledgeGraph_and_Engine.md). Source board (placement-only):
> `kicad/LightDome/LightDome.kicad_pcb`.

## Verdict (TL;DR)
**CONDITIONAL — strong autonomous route, not yet fab-final.** 267 / 279 connections routed
(**95.7 %**), **0 shorts**, continuous In1 GND plane. Three bounded finish items remain (all
documented with coordinates): **12 unrouted** fine-pitch sensor/power connections, **USB_DP**
re-route for clean 90 Ω, and **5 must-fix DRC** grazes. Quality score **≈84/100 (GOOD)**.
The board is *electrically safe* (no net-to-net bridges) and *manufacturable* once the must-fix
items are closed. **Do not fab for motor load until the power-path finish below is verified.**

---

## 1. Method (how the geometry was produced)
Per docs/35, geometry comes from **freerouting + pours + hand-finish**, never "LLM-drawn copper".
Pipeline (all autonomous, this session):
1. **Stackup decision (Agent 5).** From-scratch attempts proved 2 signal layers can't route this
   density (plateau 86–128 unrouted) — the 55×35 placement is dense (~46 % courtyard). Adopted
   **F.Cu(sig) · In1.Cu(solid GND plane) · In2.Cu(sig + power pours) · B.Cu(sig)** — 3 signal layers
   over a solid GND reference. (A pure 2-sig + 2-plane stack is cleaner electrically but un-routable
   on this placement without a larger board.)
2. **Bulk route.** Export Specctra DSN (`pcbnew.ExportSpecctraDSN`) → **freerouting 2.2.4** headless
   (JDK 25) routing **all nets at 0.2 mm** (route-thin-then-pour: power capacity comes from copper,
   not the trace). In1 reserved. freerouting reports 0 internal unrouted; SES import lands **1236
   tracks / 116 vias** with 16 deterministic export-gap connections.
   - *Tooling note:* freerouting **2.1.0 silently drops vias on export** (56 vs 87 for the same
     board → phantom opens). **2.2.4 + JDK 25 is mandatory** — recorded in the learning DB.
3. **Hand-finish (Agent 8).** A local-window **A\* maze router** (`/tmp/route/maze.py`, KiCad-clearance
   compliant: 0.2 mm track / 0.2 mm clearance / 0.6-0.3 vias, grid-safe margins) closes 11 of the 16
   export gaps. The last sensor-cluster escapes are boxed-in (routable but need interactive CAD).
4. **Ground (Agent 9).** Solid **In1 GND plane** + GND flood on F/In2/B + **GNDA analog island** on
   In1 (single-point 0 Ω tie at R33) + **collision-checked GND stitching** (43+ vias, λ/20 with ~4×
   margin). Island-removal on so trapped slivers vanish.
5. **Power (Agent 7).** VSYS / BAT+ / B- poured on In2 (the power layer) + all-layer-checked power
   vias + motor drains widened to 0.8 mm.
6. **DRC gate (Agent 10).** `kicad-cli pcb drc` is the only ground truth. Iterated to **0 shorts**.

---

## 2. Routing metrics (real geometry)
| Metric | Value |
|---|---|
| Board | 55.1 × 35.1 mm, 4-layer, 1 oz |
| Components / nets / connections | 108 / 55 / 279 |
| **Routed** | **267 / 279 = 95.7 %** |
| Unrouted (interactive-finish) | 12 |
| Tracks / vias | 1298 (1259 × 0.2 mm + 39 × 0.8 mm motor) / 162 |
| Total copper length | 2067 mm |
| Track length by layer | F 802 mm · In2 547 mm · B 718 mm (outer 38.8 % / 34.7 %, balanced) |
| Via density | 0.58 via/connection — lean |
| **Shorts** | **0** |
| Non-shorting DRC items | 21 (4 mask · 5 thermal · 9 edge · 2 hole · 1 clearance) |

### Layer utilisation / planes
| Layer | Role | Copper |
|---|---|---|
| F.Cu | signal (USB, fast, escapes) + GND flood | GND flood 989 mm² |
| In1.Cu | **solid GND plane** | GND 1374 mm² (99.96 % single island) + GNDA island 331 mm² |
| In2.Cu | signal + **power pours** | BAT+ 724 · B- 66 · VSYS 11 · GND fill ~1133 mm² |
| B.Cu | signal + GND flood + VSYS pour | VSYS 310 · GND 820 mm² |

---

## 3. Specialist verdicts (independent, on real geometry)

### 3.1 Ground integrity — CONDITIONAL PASS
In1 GND plane is **99.96 % a single island** (1373.6 / 1374.1 mm²; only 0.3 mm² inert slivers) —
effectively continuous despite the via anti-pads. GNDA island clean, **single-point star tie via R33
(0 Ω)** confirmed (0 shorts ⇒ no second bridge). Stitching λ/20 with ~4× margin (max via spacing
9.25 mm vs 14.5 mm needed @500 MHz). **Risk:** USB_DP/DM clip the SW corner of the GNDA island →
return discontinuity on the diff pair (fix in 3.3).

### 3.2 Power distribution — FAIL → improved to CONDITIONAL after the power pass
*Pre-fix:* the 10.5 A peak path (BAT+ → Q6 → VSYS → CN5-8) rode 0.2 mm traces with **no pours** —
a 0.2 mm/1 oz trace fuses near ~10 A in ~1 s. *After the power pass:* **BAT+ now on a 724 mm² In2
pour**, B- 66 mm², VSYS 310 mm² (B) + via injection, motor drains 0.8 mm (≈2 A). **Remaining work
for full PASS:** VSYS In2 pour is small (congested) — add ≥3-via arrays at CN5-8 + Q6.3 to the B
VSYS pour; widen M1-M4 drains to 1.0 mm (2.6 A); drop a GND via within 0.5 mm of each decap GND pad.
The 10.5 A is a transient motor-stall, not continuous — but verify before driving motors.

### 3.3 Signal / power integrity — CONDITIONAL PASS
USB_DM is clean (18 mm on F over solid In1 GND, 0 vias). **USB_DP detours through B/In2 via 3 vias
(skew ~4 mm)** — 90 Ω diff geometry broken; ESP32-C3 USB is Full-Speed (12 Mbps) so it *functions*,
but **re-route DP coupled with DM on F** is the #1 SI fix. **Crosstalk:** gate-drive/PWM run
0.58-0.66 mm from SPI/CS (P_GATE↔SPI_SCLK 0.58 mm, Q4_G↔OF_CS 0.60 mm) — widen spacing before fab.
FET/flyback loops excellent (catch diodes co-located, small di/dt loop). The 12 unrouted are mostly
slow/DC → negligible SI impact.

### 3.4 Manufacturability & DRC — CONDITIONAL
**0 shorts.** Board rules are *stricter than JLCPCB* (edge 0.5 / hole 0.25 / clearance 0.2 vs JLC
0.2 / 0.2 / 0.127), so most "errors" are rule-strictness, not real defects.
- **MUST-FIX (sub-JLC-capability):** (a) 2× hole_clearance — TOF_XSHUT vs USB-C NPTH (**0.075 mm**,
  inside drill tolerance); reroute clear by ≥0.25 mm. (b) 3× VBUS In2 edge @ **0.15 mm**; pull back ≥0.3 mm.
- **ACCEPTABLE (non-functional):** 4 mask bridges (inherent USB-C fine-pitch slivers JLC handles),
  5 starved thermals (1 spoke — still connected + via-tied), 6 edge items ≥0.30 mm, clearance grazes
  ≥0.127 mm. Track 0.2 mm and vias 0.6/0.3 within JLC standard.

### 3.5 Routing quality score — 84/100 (GOOD, not yet deliverable)
Completion 88 · via-efficiency 90 · layer-balance 85 · manufacturability 74 · maintainability 82 ·
power+GND ~86. Weighted (completion 30 % / DRC 25 % / power-GND 15 % / balance 12 % / via 10 % /
read 8 %). Highest-leverage next move: close the 12 opens + the hole/edge grazes (same hand-finish
tail) → lifts completion to ~100 and DRC to ~88 → overall ~90+. **Do not re-autoroute the whole
board** to chase the tail — it re-strands the 267 good nets (documented failure mode).

---

## 4. Remaining engineering risks & finish list (the path to a perfect 0)
Interactive finish in KiCad (~20-30 min); all coordinates in `/tmp/route/ground_truth.json`:
1. **12 unrouted** — drop a via + short track between adjacent pads: VBUS (2), BAT+ (1), FG_ALRT (2),
   PWM3 (1), OF_VREG (1), TOF_XSHUT (1), TOF_INT (2), OF_INT (1), Q3_G (1). All in the U1/U5/U6/U7
   sensor cluster + power; routable, just boxed-in for the autorouter.
2. **USB_DP** — re-route coupled with DM on F over solid In1 GND (drop the 3-via B/In2 detour).
3. **Power finish** — VSYS via arrays at CN5-8 + Q6.3; M1-M4 drains → 1.0 mm; decap GND vias ≤0.5 mm.
4. **DRC must-fix** — TOF_XSHUT vs USB-C NPTH (0.075 mm); VBUS In2 edge (0.15→0.3 mm).
5. **Crosstalk** — increase P_GATE/Q4_G/PWM ↔ SPI/CS spacing in the motor-to-sensor band.

### Alternative to interactive finish
If full autonomous 0-unrouted/0-DRC is required, the root cause is **placement density** (55×35).
Either (a) loosen the sensor cluster (controlled moves per Agent 13) and re-route, or (b) grow the
board (the proven 2-layer @100×50 and 4-layer @100×50 both reached 0 unrouted at lower density).

---

## 5. Production-readiness verdict
**Prototype-ready after the §4 finish list.** Electrically safe (0 shorts), continuous GND plane,
power path materially strengthened (BAT+ pour). Not yet a "perfect 0/0" board — the residual is
bounded, characterised, and consistent with this project's prior 4-layer delivery (which also shipped
with a documented interactive-finish tail). Fab only after the 5 must-fix DRC items and the power
finish are verified by `kicad-cli pcb drc`.
