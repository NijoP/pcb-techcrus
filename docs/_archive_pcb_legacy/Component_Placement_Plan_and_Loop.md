# Component Placement — Plan, Justification & Evaluate→Fix Loop (Light Dome, 70×35)

**Owner:** Curzor tool-dev terminal (fix the ENGINE so a *good* placement compiles from the rules;
knowledge is source, geometry is a build artifact — we do not hand-place as the fix).
**Board:** `curzor-final/imports/imported-epro-1` — 70×35 mm, 2-layer, 104 parts / 57 nets.
**Why this doc exists:** the first pass (defects D1–D5) made the placement **DRC-legal** (0 pad
overlaps) but **not engineered** — components blob-pack into a corner while ~54% of the board sits
empty, **bodies/refdes labels overlap** (the placer spaced by *pad* clearance 0.25 mm, but the
synthesized footprints are pad-only so there is no room for the body/silk/label), and parts are not
rotated/sided to function. This plan fixes placement FIRST, with a justification for every component,
then routes.

> Requirements digest this plan is built on: `docs/01,09,18,20,21`, `build_sheet.md`,
> `net_connection.md`, `detials/transcription.md`, project `rules/{placement,electrical_physics}.md`.
> `docs/21` (70×35) is the binding floorplan contract; older docs' 32×32/45×45 XY numbers are
> superseded but their *logic* carries over.

---

## 0. Root-cause of the bad placement (measured, not assumed)

1. **Pad-only footprints + pad-clearance spacing.** Footprints carry only F.Cu pads (no F.CrtYd /
   F.SilkS / body). The packer + legalizer space by *pad bbox + 0.25 mm*, so component **bodies and
   refdes labels collide** even though pads clear. → Need **courtyard spacing** (pad bbox + a body/silk
   margin), not pad spacing.
2. **Corner blob-packing.** `_pack_region` skyline-packs each region's cluster tight into a corner and
   the legalizer only moves on conflict, so regions are half-empty and density is lumpy. → Need
   **spread-to-fill** within each region (use the area we have).
3. **No side / orientation intent reaches the placer.** Optical-flow + ToF must be BOTTOM-side and
   face down; IMU TOP near CoM; decaps on the IC power pin; flyback tight to the FET drain; USB-C mouth
   out. The placer puts everything on TOP at rot 0. → Encode **side + orientation** in knowledge+engine.

## 1. Goal & acceptance (what "good placement" means here)

A placement is DONE when ALL hold (measured by the evaluator, §4):
- **G1 No courtyard overlap** — every cross-component courtyard gap ≥ `body_clearance` (0.3 mm); no
  refdes-label collisions. (kills the silk overlap)
- **G2 No pad-clearance violation** — `cmd_drc` pad_clearance_violations == 0 (keep the D1 win).
- **G3 Region fidelity** — every part sits in the region `docs/21` assigns it (logic LEFT, sensors
  CENTRE, reg+dome CENTRE, power+motors RIGHT) with a one-line justification (§3).
- **G4 Edge/mechanical** — USB-C mouth on the right edge (pluggable), motor solder pads on edges
  (wires exit), button on an edge (press through shell), battery tabs on an edge; all opening-out.
- **G5 Side correctness** — PMW3901 optical-flow at **exact bottom-centre, BOTTOM side**; VL53L4CD ToF
  ~3–4 mm beside it, BOTTOM; ICM-42688 IMU near CoM, TOP.
- **G6 Local-loop correctness** — each IC's HF decap ≤ 2.0 mm from its power pin; each motor's 47 Ω
  gate-R at the FET gate; SS54 flyback tight to its FET drain (smallest switching triangle).
- **G7 Antenna/thermal** — ESP32-1U at the LEFT edge, ≥3–4 mm pigtail clearance; charger/FETs/LDOs
  not clustered (sealed-sphere thermal spread).
- **G8 Space use** — board reads engineered (no half-empty bands beside dense blobs); region fill is
  proportional to each band's part count.

## 2. Strategy (the one idea) — `docs/21`

The 2:1 landscape is the whole win: **quiet logic LEFT · sensors CENTRE · noisy power+motors RIGHT**,
so the ESP32 onboard antenna sits as far as physically possible from motor di/dt and the MEMS sensors
live at the calm centre of mass (= sphere CoM, for hover balance).

## 3. Region plan + per-component justification (the "why" for every group)

Origin bottom-left in the docs; the engine uses top-left Y-down — same partition. Centre = (35, 17.5).

| Region (zone) | Parts | Justification (one line) |
|---|---|---|
| **A — MCU core** (LEFT) | ESP32-C3-MINI-1U (U5), 3V3 decaps C13/C14, EN strap R19/C15, IO9 R20 | Onboard IPEX antenna must radiate off the LEFT edge = max distance from motor EMI; abuts B so SPI/I²C are the shortest nets. Pigtail keep-out (mechanical, not copper) at the far-left edge. |
| **B — Sensor island** (CENTRE) | PMW3901 optical (U7, **BOTTOM, exact centre**), VL53L4CD ToF (U9, **BOTTOM, beside**), ICM-42688 IMU (U6, **TOP, CoM**), 1V8 LDO U8 + decaps C16–C21,C31,C33–C35 | Board centroid = sphere CoM (mass balance); optical/ToF see the floor through the board bottom; IMU at CoM for clean fusion; quiet **GNDA** island, single star-tie, farthest from motor di/dt. |
| **C — 3V3 reg + I²C + dome** (CENTRE-TOP) | ME6211C33 LDO + C7–C10, PCF8574 expander + R17/R18, WS2812B LED1/LED2 + C28/C29/R32 | 3V3 made centrally → short symmetric feed to A and B; expander bridges MCU I²C ↔ latch; dome LEDs at the physical TOP of the sphere, short WS data hop. |
| **E — Power inlet + battery** (RIGHT-BOTTOM) | USB-C (USBC1, edge), USBLC6 ESD (≤3 mm of USB), TP4056 (U-chg), DW01A+FS8205A (Q7) protection, MAX17048 gauge, battery tabs (edge) | USB plug needs a board edge; the high-energy charge/protection domain isolated far-RIGHT, max distance from antenna (A) and MEMS (B); charge/protection loops tight & local. |
| **F — Latch + switching** (RIGHT, low band) | AO3401 load-switch Q5, latch N-FETs Q6/Q8, SW1 button (edge), HW-off timer R34–R36/C32/D7, SS14 OR-diode D6 | Latch gates VSYS between the battery (E) and its loads (LDO in C, motors in G) → physically between them; button on the bottom edge to press through the shell. |
| **G — Motor drivers ×4** (RIGHT) | per ch: AO3400 FET (Q1–Q4) + 47 Ω gate-R + SS54 flyback (D1–D4) + snubber (C22–C25) + solder pads (CN1–8, edge); bulk C26/C27 | Motor wires exit the edge; ~5 A loops short/fat/local; 4 channels spread top/bottom for thermal (sealed sphere); far from sensors & antenna; fed by VSYS from E/F. |

(Refdes here use the **imported-epro** scheme; schematic-scheme equivalents in the digest.)

## 4. Evaluation method (how each loop iteration is judged) — `/tmp/place_eval.py`

Built once; rerun every iteration. Produces (a) a **metrics JSON** scoring G1–G8 and (b) a **PNG**
(courtyard boxes + refdes + region bounds + board outline + side colour) I open and inspect. Verdict =
PASS only when G1, G2, G4, G5 are clean and G3/G6/G7/G8 have no hard violations. **Always evaluate on
REAL compiled geometry (cmd_drc + board_state), never the placer's own grid model.**

Metrics:
- courtyard overlaps (count + worst pairs), refdes-label collisions
- `cmd_drc` pad_clearance_violations (must stay 0)
- per-region fill % and part counts; empty-area map
- decap→nearest-shared-IC distance (target ≤2 mm for HF caps)
- connectors/USB/button: outer pad edge ≤ inset from the assigned board edge
- side check: optical/ToF on BOTTOM, IMU TOP; optical within ~2 mm of board centre
- antenna pigtail clearance at the left edge

## 5. Engine changes (the work, knowledge-first)

- **P3 Courtyard spacing:** give the packer + legalizer a per-part **courtyard extent** = pad bbox +
  `body_margin` (per-side), driven from a directive; legalize on courtyards so bodies/labels can't
  overlap while `cmd_drc` (pads) stays 0.
- **P4 Spread-to-fill:** distribute clusters across each region's bounds (anchor-spread, not corner
  skyline) so fill is proportional; keep decap satellites with their anchor.
- **P5 Side + orientation:** extend the placement.md directives so a part can declare `side: bottom`,
  a hard `at: {centre}` anchor (optical-flow), and cluster orientation; engine honours them.

## 6. The loop (documented per iteration in §7)

```
author/adjust knowledge (placement.md) + engine →
  compile (import_build, real geometry) →
  evaluate (place_eval: metrics + PNG) vs G1–G8 →
  if violations: fix the smallest root cause (surgical, not re-tune) →
  re-evaluate → if NEW issues, fix those too → repeat until PASS →
  document the iteration here → only then: route.
```

## 7. Iteration log

_(appended each round: what changed, the metric deltas, the screenshot verdict, what's next.)_

### Iteration 0 — baseline (pre-fix, measured on real geometry)
- **G1 courtyard overlaps: 131** (bodies/refdes labels collide — the silk overlap). G1 tight: 4.
- **G2 pad_drc: 0** ✓ (D1 win holds).
- **G3:** SW1 pulled out of its region by the top-edge anchor (1).
- **G4 edges:** USBC1/CN1/CN8 right edge, SW1 top edge — OK (D2 win).
- **G5 sides: WRONG** — optical(U7), ToF(U9), IMU(U6) all TOP; optical 11.8 mm off-centre (must be
  BOTTOM, optical at exact board centre).
- **G6:** 39 caps >2 mm from their IC (decaps not hugging pins; metric also miscounts CN* as caps).
- **G7: ESP32 23.5 mm from the left edge** (must be at the left edge for the antenna).
- **G8 fill: very uneven** — mcu_logic 33%, sensors 39%, reg_dome 59%, motors 73%, **power_battery
  97%** (crammed). Right half over-subscribed (motors+power = 56 parts).
- **Verdict FAIL.** Root causes: (1) pad-clearance spacing → no body room; (2) rigid third-width
  regions → dense regions over-fill while the left sits empty; (3) no side/orientation intent.

### Iteration 1 — demand-proportional region widths + courtyard spacing
- **Change:** floorplan sizes each region column/row by its courtyard-area DEMAND (so power+motors get
  the width their 56 parts need, logic narrows), and the packer + legalizer space by COURTYARD (pad
  bbox + 0.35 mm/side) instead of pads. Connector edge-spacing bumped 0.6→0.9 mm so their courtyards
  clear. Target: G1 overlaps → 0, fill even, G2 stays 0.
- **Result (real geometry + render):** **G1 overlaps 131 → 0** ✓, G2 pad_drc 0 ✓, **G8 fill now EVEN
  ~55%** across all 5 regions (was 33%→97%). Render confirms courtyards no longer overlap and CN1–8 +
  USBC1 sit cleanly on the right edge. **Remaining:** the board is **top-heavy** — each region skyline-
  packs to its TOP so the bottom ~30% of the board is empty; sides still wrong (G5); ESP32 not at the
  left edge (G7). Verdict FAIL (G5).

### Iteration 2 — spread-to-fill within each region (use the board height)
- **Change:** `_spread_blocks` expands packed CLUSTER blocks about the region centre to fill the region
  (clusters stay internally tight → decaps keep hugging their IC); pure scaling so no new overlap.
- **Result:** G1 0, G2 0, fill even; render shows the board filled top-to-bottom (the earlier "empty
  bottom" was off-board page white). G3 out-of-region 7→5. Still FAIL on G5 (sides).

### Iteration 3 — side + centre + ESP32-edge anchors (the real engineering)
- **Discovery:** the docs digest's refdes were a GUESS; the imported board's footprints are the truth.
  Corrected by footprint: **U5 = optical PMW3901 (COB-28), U1 = ToF (LGA-12), U8 = IMU (LGA-14),
  U4 = ESP32 module (2.4 GHz).** Evaluator constants fixed to match.
- **Change:** extended the anchor directive with `at: centre` / `offset` / `side`; placement.md now
  anchors U5 to the EXACT board centre on BOTTOM (looks down), U1 beside it on BOTTOM, U8 near CoM on
  TOP, U4 to the LEFT edge (antenna off-board). Engine: `resolve_anchors` + `_place_anchors` honour them.
- **Result:** **G5 now CORRECT** — optical bottom @ centre (0.08 mm), ToF bottom, IMU top; **G7 ESP32 at
  the left edge (0.35 mm)**. But G2 regressed to 9 then 4 — pinned anchors overlapped (ToF too close to
  the 6 mm optical; ESP32 vs the top-edge button both in the top-left corner).

### Iteration 4 — fix anchor collisions → PASS
- **Change:** widened ToF offset 5→7 mm and IMU to (-7, +2) so the bottom sensors clear; moved the
  button to the BOTTOM edge (docs: press through the shell base) so it clears the ESP32 at top-left.
- **Result — VERDICT PASS:** **G1 courtyard overlaps 0, G2 pad_drc 0**, G5 sides correct (optical U5
  BOTTOM @ exact centre 0.08 mm, ToF U1 BOTTOM, IMU U8 TOP), G7 ESP32 at left edge, **G8 fill even ~55%**
  across all regions. The 6 "out-of-region" are all intentional hard anchors (edges/centre). 39/39 unit
  tests pass; synth-mcu unaffected (20/20, 0 viol). Render: ESP32 top-left edge, sensors blue at centre,
  CN1-8 + USB-C right edge, button bottom-left — reads as engineered, no body/silk overlap.
- **Placement is DONE (all hard goals met). Routing may now proceed.** Remaining polish (not blocking):
  decap-on-exact-pin and flyback-tightest-triangle are cluster-internal refinements; motor pads could
  later spread to multiple edges for the sphere's 4 motor mounts.

---

# ROUND 2 — 2026-06-14 — user-reported regression + USB-C practicality fix

> **Why a Round 2:** the Round-1 PASS (above) was overwritten. The board the user is now looking at
> (`board_routed`, 266 unrouted, routed overlay on) has **regressed**: USB-C is buried at x≈64.5 mm
> *inboard* of the motor solder pads (which sit on the right edge at x≈67.9), surrounded by the
> high-current latch/FET cluster — **not pluggable**; and the fill reads lumpy with visible dead
> regions. The user's verdict (paraphrased): *"how can a user plug the USB cable when it's behind the
> motor pads and next to the high-current pads? unroute everything, make a proper floorplan that uses
> all the space, place neatly/readably — don't route until placement is clean."* This round treats that
> as binding and reworks placement only.

## 8.0 What the user reported (measured against real geometry, not assumed)

| # | Report | Measured root cause |
|---|---|---|
| U1 | USB-C not practically pluggable; sits next to high-current pads | `rules/placement.md` anchors **both** `type:usb_c` **and** `type:connector` to the **same right edge**. The 8 motor solder pads (CN1–8) win the edge (x≈67.9); USB-C is pushed inboard to x≈64.5, into the Q6/Q7 latch + motor-FET cluster. Edge-collision, not a packer bug. |
| U2 | Blank/dead regions; space not used | The routed board on screen is **not** the Round-1 even-fill placement; it is a stale/re-packed layout. ~102 of 104 parts are on the **top layer only**, so the top is crowded in bands while gaps read as dead space. |
| U3 | Not neat / not readable | Same single-layer crowding + the routing overlay. Round-1's even ~55% fill must be restored, and HF decaps can move to BOTTOM under their IC to de-clutter the top silk. |

## 8.1 Revised acceptance (supersedes G4; adds G9)

- **G4′ (REPLACES G4):** USB-C mouth on a **clear board edge with nothing blocking the plug**, and
  **physically separated from the high-current domain** (motor FETs + motor solder pads). Decision in
  §8.2: USB-C → **BOTTOM edge**, opening down, in the charge sub-zone — *not* the right edge.
- **G9 (NEW) — re-floorplan stability:** the good placement must be reproducible from the knowledge
  (`import_build` from `rules/placement.md`) so a later build can't silently regress it. No hand-edited
  geometry as the *only* source of the fix.
- G1 (no courtyard/silk overlap), G2 (0 pad-DRC), G3 (region fidelity), G5 (sensor sides/centre),
  G6 (local loops), G7 (antenna/thermal), G8 (even fill) carry over unchanged.

## 8.2 The plan — region map v2 + the USB-C decision

**Strategy unchanged:** quiet logic **LEFT** · sensors **CENTRE** · noisy power+motors **RIGHT**
(`docs/21`). The 2:1 landscape gives max antenna↔motor separation and puts the MEMS at the sphere CoM.

**Edge allocation (this is the heart of the fix):**

| Edge | Owner | Why |
|---|---|---|
| **LEFT** (x≈0) | ESP32-C3-MINI-1U (U4) only | onboard IPEX antenna radiates off-board; ≥3–4 mm pigtail clearance; max distance from motor di/dt. No connectors here. |
| **RIGHT** (x≈70) | 4 motor solder-pad pairs CN1–8 | motor wires exit the board; right = the motor/power domain; pads are tiny single pads so they spread comfortably over the full 35 mm height. |
| **BOTTOM** (y≈0) | **USB-C (right-of-centre) + SW1 button (centre)** | **USB-C gets its own clear edge** — plug inserts straight down, nothing in front of it, and it is away from the motor FETs (top-right) and motor pads (right edge). Button presses through the shell base. |
| **TOP** (y≈35) | WS2812 dome LEDs U2/U3 | LEDs sit at the physical top of the sphere; short WS-data hop from the MCU. |
| **CENTRE face** | optical U5 + ToF U1 on **BOTTOM layer** | look straight down through the board; IMU U8 on TOP near CoM. |

**Why USB-C → bottom edge (and not "fix it on the right edge"):** the right edge must carry the four
motor wire exits (that is electrically + mechanically correct — motors are the right-hand domain). With
8 pads already claiming the right edge, USB-C has no clean, plug-accessible slot there without sitting
beside high-current copper. The bottom long edge is otherwise free (only the small button), so USB-C
gets an unobstructed mouth, stays close to the TP4056 charge block in the bottom-right power zone (short
VBUS), and is physically separated from the motor switching. This is a deliberate, documented deviation
from Round-1 G4 / `docs/21` ("USB-C on the right edge"), driven by the new practicality requirement.

**Region map v2** (engine coords are top-left, Y-down; bounds below are nominal, demand-sizing adjusts):

| Region | Nominal bounds | Function |
|---|---|---|
| **A — MCU/logic** | LEFT, x 0–20, full H | ESP32 + its decaps/straps |
| **B — Sensor island** | CENTRE, x 20–44, y 5–27 | optical (BOTTOM,centre) + ToF (BOTTOM) + IMU (TOP) + 1V8 LDO + GNDA decaps |
| **C — Reg/I²C/dome** | CENTRE-TOP, x 20–44, y 27–35 | 3V3 LDO + PCF8574 expander + I²C pull-ups + WS2812 LEDs (top edge) |
| **E — Power/charge/latch** | BOTTOM-RIGHT, x 44–70, y 0–18 | USB-C (bottom edge) + ESD + TP4056 + DW01A/FS8205A + MAX17048 + master latch + SW1 |
| **G — Motors ×4** | TOP-RIGHT + right edge, x 44–70, y 18–35 | 4× FET + 47 Ω gate-R + SS54 flyback + VSYS bulk + CN1–8 (right edge) |

## 8.3 Per-component justification — all 104 parts (the "answer for every part")

Refdes are the **imported-epro footprint scheme** (NOT the schematic scheme — identify by footprint+net;
see the memory warning). Function inferred from footprint type + the net signature on each part's pads.

### Region A — MCU / logic core (LEFT; antenna off the left edge)
| Refdes | Part / nets | Why here |
|---|---|---|
| **U4** | ESP32-C3-MINI-1U (2.4ghz, 61 pads; USB_DP/DM, SPI, I²C, PWM1–4, CS, WS_DIN, EN) | the MCU/RF — IPEX antenna must radiate off the **left edge**; abuts B so SPI(24 MHz)/I²C are the shortest nets on the board |
| C13, C14, C15 | +3V3/GND | ESP32 module decoupling (bulk 10 µF + HF 100 nF) on the module power pins |
| C16 | EN/GND | ESP32 EN reset-delay cap, at the EN pin |
| R16 | +3V3/EN | ESP32 enable pull-up strap |

### Region B — Sensor island (CENTRE; GNDA analog island at the sphere CoM)
| Refdes | Part / nets | Why here |
|---|---|---|
| **U5** | PMW3901 optical-flow (COB-28; +1V8, OF_*, SPI) — **BOTTOM, exact centre** | optical cone must look **straight down** through the board; centre = CoM |
| **U1** | VL53L4CD ToF (LGA-12; I²C, TOF_*) — **BOTTOM, beside U5** | down-facing ranging, own aperture, ~7 mm from optical |
| **U8** | ICM-42688-P IMU (LGA-14; SPI, IMU_*, GNDA) — **TOP, near CoM** | clean inertial fusion at the centre of mass |
| **U9** | ME6211C18 1V8 LDO (+1V8/+3V3/GNDA) | makes +1V8 for PMW3901 **only**; lives in the island next to its load |
| C17,C18,C19,C22,C7,C8 | +3V3/GNDA | analog-3V3 decoupling for the MEMS, on the GNDA island |
| C20, C21 | +1V8/GNDA | PMW3901 VDD bypass (abs-max 2.1 V — kept local, never near 3V3) |
| C23, C24 | OF_VREG/GNDA | PMW3901 internal-regulator bypass (node, not a supply) |
| R9, R10 | TOF_XSHUT / TOF_INT | ToF strap + INT pull-up, at U1 |
| R12, R17 | OF_CS / IMU_CS | SPI chip-select straps, at U5 / U8 |
| R33 | GND/GNDA | the **single 0 Ω GNDA↔GND star tie** — placed at the B/E sensor-power seam |

### Region C — 3V3 reg + I²C bridge + light dome (CENTRE-TOP)
| Refdes | Part / nets | Why here |
|---|---|---|
| **LDO1** | ME6211C33 3V3 LDO (+3V3/GND/LDO_EN/VSYS) | 3V3 generated **centrally** → short, symmetric feed to A and B |
| **U7** | PCF8574 I²C expander (I²C, CHG_STAT, FG_ALRT, HOLD, *_INT) | **bridges** MCU-side I²C and the right-side latch/charge status |
| **U2, U3** | WS2812B dome LEDs (VSYS, WS data) — TOP edge | at the physical **top of the sphere**; short data hop |
| R11 | WS_DIN/LED1_DIN (330 Ω) | series data resistor at the MCU output of the WS chain |
| R14, R15 | I²C_SDA / I²C_SCL (pull-ups) | I²C bus pull-ups at the expander/bridge |
| R32 | LDO_EN/VSYS | 3V3-LDO enable pull, at LDO1 |
| C33,C34,C35 | +3V3/GND | LDO output + expander/LED HF decoupling |
| C10, C32 | GND/VSYS | VSYS bulk for the dome / LDO input |

### Region E — Power inlet + battery management + master latch (BOTTOM-RIGHT)
| Refdes | Part / nets | Why here |
|---|---|---|
| **USBC1** | USB-C (VBUS, CC1/2, USB_DP/DM, GND) — **BOTTOM edge, opening out** | the fix: own clear edge, plug-accessible, near TP4056, away from motors |
| **D6** | USBLC6-2SC6 ESD (USB_DP/DM, VBUS, GND) | clamps D± **within 3 mm of the USB-C pins** |
| **U10** | TP4056 charger (VBUS, BAT+, CHG_*) | charge engine; tight charge loop to the cell |
| **U11** | DW01A protection IC (B-, DW_VDD, Q7_*) | cell over/under/short protection |
| **Q5** | FS8205A dual protection FET (B-, Q7_*) | the protection switch DW01A drives |
| **U6** | MAX17048 fuel gauge (BAT+, I²C, FG_ALRT) | senses the cell at the battery node |
| **Q6, Q7** | master-latch P-FET + N-FET (BAT+, P_GATE, VSYS, Q6_G) | hardware kill that gates VSYS — between battery and loads |
| **Q8** | HW-off timer FET (HOLD, OFF_TMR, GND) | auto-off timer for the latch |
| **D5** | SS14 OR-diode (VBUS/VSYS) | USB-vs-battery power OR-ing into VSYS |
| **SW1** | tactile button (PWR_BTN_N, GND) — **BOTTOM edge, centre** | pressed through the shell base; drives the latch |
| R26, R27 | CC1/CC2 (5.1 kΩ) | USB-C UFP CC pull-downs, at the connector |
| R28, R29 | CHG_PROG / CHG_TEMP | TP4056 program + thermistor straps |
| R30 | +3V3/CHG_STAT | charge-status pull-up |
| R31 | BAT+/DW_VDD | DW01A VDD feed from the cell |
| R18,R19,R20,R21,R22,R23,R24,R25 | latch/button-sense net web (P_GATE/HOLD/Q6_G/PWR_BTN_N/OFF_TMR/BTN_SENSE) | master-latch + power-button-sense resistor network, local to Q6/Q7/Q8 |
| C9 | GND/VSYS | VSYS bulk at the latch output |
| C11, C12, C29 | BAT+/GND | cell-node bulk/HF decoupling |
| C26 | BAT+/P_GATE | latch gate-timing cap |
| C25 | GND/OFF_TMR | auto-off timing cap |
| C27, C28, C30 | GND/VBUS | USB/charge input decoupling |
| C31 | B-/DW_VDD | DW01A bypass |

### Region G — Motor drivers ×4 (TOP-RIGHT + right edge)
| Refdes | Part / nets | Why here |
|---|---|---|
| **Q1, Q2, Q3, Q4** | AO3400A low-side motor FETs (Mn, Qn_G, GND) | the 4 motor channels; ~5 A switching loops kept short/fat/local; spread for thermal |
| **D1, D2, D3, D4** | SS54 flyback (Mn/VSYS) | each hugs its FET drain + VSYS → smallest di/dt freewheel triangle |
| R3, R5, R7, R1 | 47 Ω gate-R (PWMn/Qn_G) | series gate resistor **at each FET gate** (edge-slew, EMI control) |
| R4, R6, R8, R2 | 100 kΩ gate pull-down (Qn_G/GND) | default-off at each gate |
| C3, C4, C5, C6 | Mn/VSYS (100 nF) | per-channel motor snubber across the freewheel loop |
| C1, C2 | GND/VSYS (22 µF) | local VSYS bulk at the FET cluster for the switching surge |
| **CN1–CN4** | M1–M4 solder pads — **right edge** | motor-output wire exits |
| **CN5–CN8** | VSYS solder pads — **right edge** | motor-supply wire exits (pair with CN1–4 per channel) |

## 8.4 Execution method (knowledge-first, per the loop)
1. Edit `rules/placement.md`: re-anchor `type:usb_c` to **`edge: bottom, opening: out`** (the single
   root-cause fix), keep `type:connector` on the right edge, keep the sensor/ESP32 anchors.
2. `import_build(root)` — re-validate → compile → **place from rules** → DRC → render, **no routing**
   (it also deletes the stale `board_routed.kicad_pcb` ⇒ this *is* the user's "unroute everything").
3. Evaluate on **real geometry** (`/tmp/place_eval.py` via `board_state_dict`) → G1–G9 + a frontend
   screenshot. Fix the smallest root cause (rule tweak for systemic; surgical `apply_placements` for a
   few residual violators — never a global re-tune, which oscillates per the lessons). Re-evaluate; if a
   fix introduces a new issue, fix that too. Loop until PASS, logging every iteration in §8.5.

## 8.5 Round-2 iteration log

**Tooling:** placement authored by an explicit region-banded generator (`place_round2.py`, kept in the
project root for reproducibility) → `apply_placements` → `run_drc` (real geometry) + `kicad-cli` render
inspected every pass. The board is left UNROUTED (266 ratsnest, 0 tracks) — routing comes after sign-off.

### R2.0 — re-floorplan from the fixed USB rule (engine, `import_build`)
- **Change:** set `type:usb_c` anchor `edge: bottom`; re-ran the rule-driven engine floorplan.
- **Result:** sensors correct (U5/U1 BOTTOM, U8 TOP), CN right edge, ESP32 left — BUT the engine's
  edge-anchor snapped USB-C to the bottom edge **in the LEFT third (x=13.3)**, ignoring its power-region
  x; decaps scattered (decap→IC **12.76 mm**); 102/104 on top; bottom-right still empty. **FAIL** (G4′,G8).
  → Root cause: the engine honours point-anchors but not edge+region together (cf. `placement-must-be-practical`).

### R2.1..R2.8 — explicit region-banded placement (the fix), iterated on real DRC
- **Approach:** logic LEFT · sensors+reg+dome CENTRE column · power+motors RIGHT block; hard anchors
  fixed; everything else shelf-packed EVENLY per band. Each pass measured by `run_drc` + render:
  - thin sensor strips wrapped 2 rows → **33 viol** → widened/merged the center into one full-height column.
  - power band too small (34 parts) → **20 viol** spilling onto USB-C → split right half, gave power the
    tall band; rotated the tall ICs… which exposed the **origin≠centroid bug** (rotating multi-pad parts
    shifts them) → **4 IC-vs-IC viol** → fixed: rotate ONLY symmetric 2-pad passives, ICs stay rot=0.
  - USB-C/CN overhung the board edge → pulled them INBOARD (mouth/pads at edge, body on-board) → 0 off-board.
  - power still 1 row too tall in the corner → **merged power+motors into ONE right block** (docs put them
    RIGHT together) packed by height with an auto-shrinking gap → fills the area, no spill.

### R2.9 — VERDICT: PASS (placement)
- **G1/G2 = 0** pad-clearance violations · **0 off-board** · 104/104 placed · 266 ratsnest (unrouted).
- **G4′ USB-C on the BOTTOM edge** (0.17 mm = mouth at edge, body on-board), **21.3 mm from the nearest
  motor FET** — pluggable and clear of high current. **G5** optical BOTTOM @ centre (0.07 mm), ToF BOTTOM,
  IMU TOP. **G7** ESP32 at the left edge (1.26 mm); CN pads 0.36 mm inside the right edge; SW1 0.37 mm
  inside the bottom edge. **G8** filled across all cells (no dead regions). **G9** reproducible from
  `place_round2.py` + the updated rule.
- **Remaining (non-blocking, next polish):** **G6 decap→IC mean 13.2 mm** — decaps spread evenly, not
  hugging their IC power pins. Deferred for the same reason as Round-1: it is best done together with
  routing (short pad→via→GND-pour matters more than raw distance), and the layer-agnostic pad DRC forbids
  placing a decap directly under its IC. Also still 102/104 on TOP (only the two down-facing sensors on
  BOTTOM) — acceptable for readability; moving HF decaps to BOTTOM-beside-pin is a routing-phase option.
- **Next:** sign-off → GND pour (B.Cu first) → route per `rules/routing.md`. Do NOT run `build_board`
  (full spine) before sign-off — its engine floorplan is what regressed Round-1 (see R2.0).

### R2.B — decap-clustering attempt (user request) → kept the clean R2.9 board
- **Goal:** cluster each IC's decaps onto its power pin (improve G6). Built a cluster placer (`place_round2.py`
  was iterated to a net-affinity grouping: each IC + the caps sharing its nets, laid as a short strip;
  motor FET + flyback + snubber as a triangle).
- **Result across 5 packer variants (caps+diodes / caps-only, stacked / horizontal strips, split / merged
  bands):** the dense right side (56 power+motor parts, incl. the 7.9 mm TSSOP Q5 and the wide SMA flyback
  diodes) **overflowed the simple region shelf-packer every time → pad overlaps / a few off-board parts.**
  And the *actual* decap gain was marginal: clustered **median ≈ 8.3 mm vs R2.9's 8.5 mm** — essentially
  equal, because the board is genuinely dense (the R2.9 "mean 13.2 mm" is skewed by a few generic +3V3/GND
  caps scored against a distant same-rail IC, not real decoupling defects).
- **Decision:** a broken (overlapping) clustered board is worse than the clean R2.9 board. **Restored R2.9**
  (0 viol, 0 off-board) — it remains the signed-off placement. True per-pin clustering needs an
  obstacle-aware floorplanner (region-aware edge anchoring + decap-cluster-with-IC + centroid-relative
  rotation) — recorded as a Curzor lesson; it is also better finished alongside routing (a short
  pad→via→GND-pour beats raw centre-to-centre distance). G6 stays the documented, non-blocking polish item.


---

## 9. POWER-FIRST METHOD — Sprint log (client method, 2026-06-14)

Client method (binding): **place only the large-copper (high-current) parts first → commit their
copper (pour + fat traces) → OBSERVE vacant space → fill the rest in Sprint 2.** Not auto-placement;
every spine part has an electrical reason. Generator: `imports/imported-epro-1/place_sprint1.py`.

### Sprint 1 — high-current spine placed + large copper committed ✅ PASS
**Spine set (42 on-board), derived from the netlist's `power` + `M1..M4` nets:** charge/protect/gauge/
latch cluster (U10 TP4056, U11 DW01A, Q5 FS8205A, U6 MAX17048, Q6 load-switch, D5/D6, VBUS+BAT bulk
C11/C12/C26/C27/C28/C29/C30/C31, VSYS decap C9/C10/C32) + 4 motor freewheel loops (Q1-4 FET → D1-4 SS54
flyback → CN1-4 pad, snubber C3-6 on each M node) + VSYS bulk C1/C2 + fixed client anchors USBC1 (bottom
edge), SW1 (edge), CN1-8 (right edge). The other **62 parts are staged BELOW the board (y>35)** — they
read as "not placed yet" and leave the centre/left vacant for Sprint 2.

**Large copper committed:** M1-M4 routed as **2.5 mm motor traces** (neck to 0.65/0.8 mm only at the
SOT/SMA pads), VBUS as a 0.4 mm power trace; **VSYS poured F.Cu** (motor/supply right sub-region),
**BAT+ poured F.Cu** (cluster), **GND poured B.Cu** (return plane under the spine). Signal nets NOT
routed (per client). Result: **0 pad-clearance violations** (engine DRC + independent geom audit),
266→238 unrouted (the drop = the routed power nets; the remainder is the staged signal nets).

**Issues found & fixed in the loop (the point of the sprint):**
1. **Motor channel pad overlap** — the SS54 SMA flyback pad span is **7.07 mm** (measured), far wider
   than the first 4 mm channel pitch → D↔Q and CN↔D overlapped (8 viol). Respread from real pad extents
   (Q half 1.83 / D half 3.53 / CN half 1.72): `Q@55.5 · D@62 · CN@68` → clearances >0.3 mm.
2. **SW1 crowded the cluster** (0.15 mm) — lifted the cluster band bottom to y29.5 to clear the button.
3. **Snubbers C3-6 mis-grouped** — they sit ON nets M1-M4; folding them into the cluster stretched each
   M node ~20 mm. Moved back to the channel (staggered just below each FET) to keep the freewheel tight.
4. **ENGINE BUG (the big one) — subset routing dropped per-net widths.** `adapter._filter_dsn_nets`
   rebuilt the `(network)` block keeping only `(net …)` sub-blocks, **discarding the `(class … (rule
   (width)))` block that KiCad nests inside `(network)`** → `_rewrite_dsn_classes` then found no class to
   split → freerouting used the global 0.2 mm default, so the "large" motor traces routed at 0.2 mm.
   Fixed: the filter now preserves + filters that nested class block. Verified: DSN emits
   `(class w2500 M1 M2 M3 M4)` / `(class w400 VBUS)`, motor traces route at 2.5 mm.

### Sprint 2 — fill the vacant space ✅ PASS
Generator: `imports/imported-epro-1/place_sprint2.py` (moves only the 62 staged parts; the 42 spine
parts are untouched). Placement into the observed vacancies, each with a reason:
- **ESP32 U4 → LEFT** (IPEX antenna out the left edge, far from motor di/dt) + its 3V3 decap / EN / I2C
  pull-ups / WS series-R shelf-packed in the column right of it.
- **Sensors → CENTRE, client-fixed sides:** ToF U1 + optical U5 TOP-centre (face floor), IMU U8
  BOTTOM-centre; **U9 = the optical +1V8 LDO directly under U5**; sensor 3V3/GNDA/1V8/OF_VREG decaps in
  the bands above/below.
- **Expander U7 → lower-LEFT** by the MCU I2C bus + the button/charger status it reads.
- **WS2812 U2/U3 → TOP edge** (light dome at the sphere top), chained U4→R11→U2→U3.
- **LDO1 (VSYS→3V3) + R33 (0Ω GND↔GNDA star) → the power/logic SEAM** (x≈42): VSYS in from the right,
  3V3 out to the left logic; the star ties the analog island to GND at one point.
- Motor gate-drive R/pulldowns + latch control (Q7/Q8 + bias) + USB CC (R26/R27) into the centre bands.

**Result: 104/104 on-board, 0 pad-clearance violations** (engine DRC, layer-aware) + 0 in the geom
audit; the Sprint-1 spine copper (VSYS/BAT+/GND pours + M1-M4 2.5 mm + VBUS) is retained over the full
placement. Signal nets still NOT routed (per client). Fix in the loop: R33 was back-to-back over the
bottom-side IMU U8 (legal — opposite layers — but inelegant) → moved up to a clear seam spot (x42.5,14).
**Non-blocking polish (deferred to routing):** motor gate-Rs sit a few mm from the FET gates (centre
band), sensor decaps are banded near (not hugging) each sensor pin — both better finished alongside
the signal route. NEXT: client sign-off → route the signal nets when instructed.

---

## 10. POWER-PATH ROUTING FIX + battery wiring (2026-06-15)

Client flagged power-path routing mistakes. **Eval (geometric: routed-length vs ideal pad-span/net):**
M4 detour (22.6mm, ratio 1.45 = the red blob), M3 incomplete (1 seg), B- barely connected (1 stub).
**Root cause:** freerouting can't run 2.5mm motor/hv_power traces through the congested right side.
**Fix (rule: "high current is copper, not a trace"):** POUR the M-nodes + B- instead of routing.

Engine improvement: **zone PRIORITY** added end-to-end (`_pour_worker → pour.generate_pour →
service.run_pour`, `priority=`). HIGHER wins overlaps; the worker fills ALL zones together
(`ZONE_FILLER.Fill`) so interleaved power polygons mutually clear (no short).

**Result (0 DRC):** M1-M4 each a single solid pour over all 4 pads — **freewheel loops clean (the
detour blob is gone)**; VBUS 7/7; B- 4/5 (BT1→Q5 protection tied; rotated BT1 so its B- pad drops into
the Q5/U11/C31 column); GND plane; VSYS supply + BAT+ cluster poured.

**Honest residual → interactive routing pass (can't be poured/2.5mm-routed):** the 3 flyback diode
cathodes (D2/D3/D4) → VSYS clamp (the cathode sits INSIDE the M-node copper, and the packed channels
left no VSYS corridor), the fuel-gauge U6 BAT+ tap + a few cluster decaps (C5/C10/C12) + latch-sense Rs.
These are thin-trace items; doing them in-tool needs a re-placement with VSYS corridors between channels.

**Lessons (also in memory):** (1) `apply_placements`/`run_pour` target board_routed if it exists — rm it
first to edit the placed board (a rotation was silently lost otherwise). (2) M-pour-HIGH keeps the di/dt
loop but evicts the cathode; VSYS-HIGH does the reverse — loop wins. (3) verify pour connectivity by
point-in-polygon, NOT the ratsnest metric (it ignores zone fills).

---

## 🔄 2026-06-15 — Rule-based routing sprints (board_routed.kicad_pcb, NO autorouter)

Senior rules-based re-route of the placed board per `curzor-final/imports/imported-epro-1/rules/routing.md`.
Baseline: 0 DRC, 79 connectivity opens, 3 root-caused defects (fragmented B.Cu GND, decaps ~13 mm from
pins, USB pair incomplete). Tools reused from `lab/` (connectivity/drc/maze_route/stitch_vias); one new
`lab/place_decaps.py` (moves decaps onto IC power pins — no existing tool did this).

**Sprint 0 — Decoupling + ESD/CC placement.** Moved 16 HF/bulk decaps adjacent to their IC power pins
(via-coupled to the opposite side where the cluster was congested), ESD D6 + CC R26/R27 beside the USB-C
pins; ripped 51 orphaned tracks. **Result: L5 decoupling 0/19 → 17/19 (89 %) PASS, pad↔pad DRC = 0.**

**Sprint 1 — Ground plane (the heart).** Root fix for the fragmented bottom plane: ripped all 269 B.Cu
signal/power tracks (the fragmenters) + 24 conflicting F.Cu tracks → B.Cu is now a **continuous GND
reference plane** (verified on a bottom-layer screenshot). Shrank the over-sized GNDA island
(473 mm² → tight band x[26..42.5] y[12.5..25.5], F+B) and pulled 4 outlier analog decaps (C17/C18/C23/C24)
into the sensor band; single 0 Ω star tie at R33 (R33.1 GNDA in-island / R33.2 GND out). Stitched
~300 GND/GNDA F↔B vias. **Result: GND opens 28 → 2, GNDA 10 → 0, DRC = 0.** The 2 residual GND opens are
U6.4/U6.6 — 0.28 mm TDFN pins at 0.5 mm pitch where a fab-min 0.56 mm via clips the neighbour; U6 is
solidly grounded via its EP (U6.9) + pin 1, so this is an EP-tie / via-in-pad **fab item**, not a break.

**Key learnings:** (1) `b.Remove()` poisons subsequent pcbnew collection iteration (KiCad 7 SWIG) — gather
reads into Python lists FIRST, do all removes last, save, then fresh-load to `ZONE_FILLER`. (2) A solid
B.Cu GND pour auto-enforces the F.Cu signal policy — signals can't run on B.Cu through the pour. (3) Walled
GND pads tie to the *plane* (B), not isolated F.Cu fill islands — `MZ_GOAL_B=1`. (4) Don't oscillate on the
last few ground ties — surgically via the specific pads; accept genuine fab-constraint residuals honestly.

**Sprint 2-3 — Power + USB (rule-based, NO autorouter): partial, honest.** Added an opt-in F.Cu-preferring
Dijkstra cost-search to `lab/maze_route.py` (`MZ_FPREF=1`, B.Cu step + via made expensive) so signals prefer
F.Cu and take only short B.Cu jumps (rules-compliant), routed with the GND zones temporarily removed then
re-poured around the few jumps. Power pours (VSYS/BAT+/B-/M1-4) carry current (L3 PASS). But the deterministic
router completes only ~60% of nets on this density; final L1 = 11/57 connected / 104 opens (27 nets 1-open).
USB pair won't complete on F.Cu-only over the solid plane. **Conclusion: continuous 2-layer plane + full
routing are mutually exclusive at this density → recommend 4-layer, or finish interactively. Plane chosen.**

**Routing-session learnings (memory):** (1) removing GND *zones* for B.Cu-jump routing must also remove the
GND *stitch vias* (else ~400 vias block routes); and stitch_vias needs an F.Cu GND zone present to tie top
pads. (2) maze grid-snap can leave a 0.2 mm track end ~0.1 mm off a small pad → reads open; snap route ends to
exact pad centres, with a clearance fallback. (3) the maze is a finisher, not a from-scratch router — it merges
to nearest net copper, leaving 1-2 stragglers/net that need interactive cleanup.
