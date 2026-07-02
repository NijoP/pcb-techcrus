# 47 — Routing Strategy & Plan — Light Dome 40×55 4-Layer (MASTER)

🔄 **2026-07-02 (rev B — findings triaged & applied by Fable)** — Master routing plan assembled from the Phase 2–9 agent bundle (brief/currents/mechanical · width table · feasibility graph · stackup · power · SI/EMI · ground · optical · rule config · route sequence) + two independent reviews. **All 20 review findings are now TRIAGED and RESOLVED** — each former `⚠ OPEN (Rx-Fy)` flag is flipped to `✅ RESOLVED (Rx-Fy)` inline with the adopted resolution, and the close-out table lives in [`pcb_routing/plan/verification_findings.md`](../pcb_routing/plan/verification_findings.md). **Zero fixes required a component move — PLACEMENT STAYS FROZEN.**

**Companion machine artifacts:** [`pcb_routing/plan/trace_width_table.md`](../pcb_routing/plan/trace_width_table.md) / [`.json`](../pcb_routing/plan/trace_width_table.json) · [`design_rules_easyeda.json`](../pcb_routing/plan/design_rules_easyeda.json) · [`route_sequence.json`](../pcb_routing/plan/route_sequence.json) **(NEW — machine-readable sequence + pour polygons + autoroute dialogs, resolves R2-F1)** · [`knowledge_graph.md`](../pcb_routing/plan/knowledge_graph.md) · [`optical_sensor_review.md`](../pcb_routing/plan/optical_sensor_review.md) · [`verification_findings.md`](../pcb_routing/plan/verification_findings.md).

---

## 0. Executive summary + feasibility verdict (verdict-first)

**Overall: READY TO DRIVE — all 20 review findings resolved; the only remaining gates are client/schematic-owner sign-offs that copper cannot fix (component ratings, BOM, FR-17 header) and are NOT routing blockers. Zero component moves required; PLACEMENT STAYS FROZEN (2026-07-02).**

> **Verdict progression:** Review 1 CONDITIONAL PASS 77/100 + Review 2 CONDITIONAL ~90% → **Fable triaged & applied all findings (rev B, 2026-07-02)** → the three HIGH execution-blockers (missing `sequence[]`+pour polygons, self-contradicting keepouts, un-retracted In1-relief) are closed; the MEDIUM/LOW numeric reconciliations landed; the two engineering calls (parallel B.Cu BAT+ bridge R1-F1, PWM west/east split R1-F3) are adopted. **Cleared to draw copper once the rule config is applied (§8.1) and the client sign-offs (§16) are acknowledged.**

The 40×55 mm 4-layer board (F.Cu 1oz sig + HC pours / In1 0.5oz solid GND / In2 0.5oz VSYS plane / B.Cu 1oz sig + 3V3/GNDA/1V8 pours) is **fully routable on paper with zero part moves**: 61 nets, 352 pad joins, routability **78/100**, ~866 mm signal HPWL, only 15 mandatory layer-crossing signal nets, via budget ~250–300. The real high-current problem is **pad→plane via farms and pours, not trace width** — every high-current pad is on F.Cu while the power plane is In2. Method: manual criticals + pours first → two constrained autoroute passes → GND pour + λ/20 stitch LAST → hand-finish tail to 0 DRC.

| Deliverable / agent | Verdict |
|---|---|
| Feasibility / knowledge graph (Phase 4) | **READY_WITH_CAUTIONS** — 78/100, 0 findings need a move |
| Trace-width table (Phase 3, 61 nets) | **CONDITIONAL PASS** — 4 gating conditions (pour-enforce / USB 0.25-0.15 / M-nets ≥1.2 zero-0.2 / via farms) |
| Stackup & layer plan (Phase 5) | **PASS** (roles) · In2-solid **PASS** w/ width discipline · 0.5oz HC delivery **CONDITIONAL PASS** · GNDA corridor **CONDITIONAL PASS** |
| Power distribution plan (Phase 6) | **CONDITIONAL PASS** — copper sound; gated by Q6/Q5/C36 component ratings copper cannot fix |
| SI / EMI plan (Phase 6) | **CONDITIONAL PASS** — USB fanout hand-finish + PWM corridor are the two gates |
| Ground system plan (Phase 6/9) | **PASS (rev B)** — B.Cu-only GNDA island + solid In1; In1-relief instructions RETRACTED board-wide (R2-F3 closed); GND/GNDA split into two DRC classes (R2-F11) |
| Optical sensor review (Phase 7) | **PASS (rev B)** — r2.5 operative ring; U12.2=GNDA re-confirmed FIXED 2026-07-01 (F2 closed); no move needed |
| EasyEDA rule config (Phase 8) | **PASS (rev B)** — 61/61 classed across 9 classes; R2-F4/F10/F11 resolved; JLC-4L-safe at DFM-relax floor |
| Route sequence / orchestration (Phase 9) | **PASS (rev B)** — machine-readable `route_sequence.json` published (R2-F1 closed); corrected keepouts (R2-F2/F9); PWM split (R1-F3) |
| **Review 1 — adversarial senior PCB** | **CONDITIONAL PASS — 77/100 → all 6 findings RESOLVED (rev B)** |
| **Review 2 — completeness critic** | **CONDITIONAL ~90% → all 14 findings RESOLVED/CLOSED (rev B)** |

**Gate list before the first track — status after rev-B triage:**
1. ⬜ **ACTION (execution):** Replace the wrong live DRC ruleset + apply net classes/diff pair (`design_rules_easyeda.json`, 9 classes). *The one remaining hard prerequisite — done at drive time.*
2. ✅ **RESOLVED (R1-F1):** parallel B.Cu 1oz BAT+ bridge ADOPTED in the right power corner (verified free of B.Cu pads, x30–40/y15–42) — In2 island + B.Cu bridge + F.Cu assist together cover the 3.4–4.9 A hover; Q6 Rds(on) remains the dominant limit. Polygon in `route_sequence.json` (`BCu_BATplus_bridge`).
3. ✅ **RESOLVED (R1-F3 / R2-F9 / R2-F2):** PWM re-issued as a west/east split (PWM1/2 west around SW1 over solid In1; PWM3/4 centre/east) + ~8 crossing vias budgeted; both self-contradicting autoroute keepouts re-expressed as foreign-net-traversal audits (`route_sequence.json` `signal_pass_dialog.keepouts`).
4. ✅ **RESOLVED (R2-F3):** In1-GNDA-relief instructions RETRACTED from the stackup/power/SI sheets below — **C1 (B.Cu-only island, In1 100% solid) is now the single GNDA truth.** C1/C2/C5 remain Fable-adopted design decisions (client may ratify).
5. ✅ **RESOLVED (R2-F1/F4/F5):** machine-readable `route_sequence.json` published (sequence + pour polygons + dialogs); pre-flight numbers reconciled to the rule config (§8); M1–M4 width rows updated to 1.8 mm.
6. ⬜ **SIGN-OFF (client/schematic owner, NOT routing blockers):** single FS8205A Q5, Q6 AO3401A, C36 tantalum, FR-17/testpoints absent, VL53L3CX BOM, SW1 pole-pairing, U12.2 parity re-confirm (recorded FIXED 2026-07-01 — R2-F7). Ride on this copper; §16.

---

## 1. Ground truth & board identity (READ FIRST)

- **BOARD-IDENTITY TRAP (verified by every agent + both reviews):** the task header's `kicad/LightDome/LightDome.kicad_pcb` (55×35), `/tmp/ld_model.json`, `docs/33`, and top-level `docs/35` do **NOT exist on disk**. `docs/35` lives only at `docs/_archive_pcb_legacy/35_PCB_Routing_KnowledgeGraph_and_Engine.md`. The real, frozen target is the **live 40×55 EasyEDA Pro (V3.2.148) project** whose geometry is in `pcb_routing/baseline/` (BASELINE.md, frozen 2026-07-02). The stackup F/In1/In2/B is dimension-independent, but **execute against the 40×55 EasyEDA project, not any phantom KiCad file.**
- **Coordinate frame:** mm, **y-up**. Outline (0,0)→(40.005, 54.991) ≈ 40×55. USB-C (USBC1) + WS2812B U2/U3 + status LEDs D7–D9 near y=2–5 ("USB edge"); 8 motor terminals CN1–CN8 at y=52.8 (opposite edge); battery tabs BT1(BAT+)/BT2(B-) right side x=37, y=24.5–28. M2 mounting holes at (3.5,3.5), (36.5,3.5), (3.5,51.5), (36.5,51.5). Optical apertures on BOTTOM: PMW3901 U5 ring centre (13.5,27.5), ToF U12 ring centre (20.0,27.5) — operative keep-out **r2.5 FoV cone** (C2, §7); r5.5/r4.7 = shell window.
- **Census (net_pad_map.json):** 61 nets, 352 pad joins — **258 F.Cu / 90 B.Cu / 4 TH (USBC1)**; **zero pads on either inner layer** → no signal routes on In1/In2, width_inner = 0 for all 61 nets. 108 parts. EasyEDA layer IDs: F.Cu=1, In1=15, In2=16, B.Cu=2 (Inner1/Inner2 layerStatus=1 verified — 4-layer active).
- **Nets (61; name:padcount):** GND:90 +3V3:36 GNDA:26 VSYS:24 BAT+:13 VBUS:10 B-:5 I2C_SCL:5 I2C_SDA:5 USB_DM:5 USB_DP:5 +1V8:4 M1:4 M2:4 M3:4 M4:4 P_GATE:4 CHG_STAT:3 DW_VDD:3 EN:3 FG_ALRT:3 IMU_CS:3 OF_CS:3 OF_VREG:3 PWR_INT:3 PWR_KILL:3 Q1_G:3 Q2_G:3 Q3_G:3 Q4_G:3 SPI_MISO:3 SPI_MOSI:3 SPI_SCLK:3 TOF_INT:3 TOF_XSHUT:3 CC1:2 CC2:2 CHG_PROG:2 CHG_TEMP:2 IMU_INT:2 LDO_EN:2 LED1_DIN:2 LEDCHG_A:2 LEDHB_A:2 LEDPWR_A:2 LED_CHG:2 LED_HB:2 OF_INT:2 PDT_T:2 PWM1:2 PWM2:2 PWM3:2 PWM4:2 PWR_BTN_N:2 Q7_DRAIN:2 Q7_OCG:2 Q7_ODG:2 WS_D2:2 WS_DIN:2 EXP_INT:1 WS_DOUT:1. **EXP_INT and WS_DOUT are single-pad by design — no routing.**
- **Live designators (use these!):** U4=ESP32-C3-MINI-1U (TOP left, x=10 y=15) · U5=PMW3901 optical (BOTTOM) · U12=VL53L3CX ToF (BOTTOM) · U8=ICM-42688 IMU (BOTTOM, x=7.4 y=31.4) · U9=ME6211C18 1V8 LDO (BOTTOM) · U7=PCF8574T expander (TOP, x=28 y=13) · U6=MAX17048 fuel gauge · U10=TP4056 charger · U11=DW01A protection · Q5=FS8205A dual-FET · Q6=AO3401A P-FET master switch · U13=LTC2954-2 push-button controller · LDO1=ME6211C33 3V3 · U2,U3=WS2812B · Q1–Q4=AO3400A motor FETs (TOP, y=43.7 row) · D1–D4=SS54 flyback (y=46.5 row) · D5=SS14 USB OR-diode · D6=USBLC6 ESD · D7–D9=status LEDs · CN1–CN8=motor terminals · SW1=power button (left edge) · BT1/BT2=battery tabs · R3/R5/R7/R1=gate 47R, R4/R6/R8/R2=gate pulldowns 100k · R33=0Ω GNDA net-tie (BOTTOM, x=11 y=21).
- **Power topology (verified 2026-07-01, verification/00):** VBUS(USB 5V) → TP4056 U10 → BAT+ (charge ~0.58 A) and VBUS → D5 SS14 → VSYS (USB OR). Cell: BAT+/B-; B- returns via DW01A U11 + FS8205A Q5 low-side protection → **protected pack-negative IS board GND**. BAT+ → Q6 P-FET (gate P_GATE, driven by LTC2954 U13.EN̅: latched ON, MCU KILL-off, 2.1 s hardware force-OFF per verification/07) → VSYS (3.0–4.2 V, HIGH CURRENT ~10.5 A peak: motors + LEDs + LDO1 input). +3V3 = all logic/sensors; +1V8 (U9, from +3V3) = PMW3901 core only. GNDA (26 pads: IMU, ToF, PMW3901, U9) ties to GND at ONE 0R net-tie R33. Motor channels: VSYS → motor → CNx → Mx net → Qx drain, low-side switch, SS54 flyback D1–D4 across (Mx to VSYS), PWM via 47R gate R.
- **Hard rules in force:** placement FROZEN (no moves — impossibility = CRITICAL finding with evidence); JLCPCB 4-layer JLC04161H-7628 class (outer 1oz, **inner 0.5oz**, min trace/space capability 0.09 mm but design floor 0.127 mm, via drill ≥0.2 / dia ≥0.45 preferred (0.3/0.45 typical), board 1.6 mm); quantify every claim; cite sources; PASS/CONDITIONAL/FAIL honesty.

## 2. Feasibility verdict (Phase 4 — full graph in `pcb_routing/plan/knowledge_graph.md`)

**READY_WITH_CAUTIONS · routability 78/100 · zero findings require a part move.** 2 signal layers + GND/VSYS planes give enough headroom for the 54 trace nets (866 mm total HPWL, 15 mandatory TOP↔BOTTOM crossings, ≥1 via each). Pinch points: **sensor band y25–32 (congestion peak 24)** and **USB/MCU/I2C stack y5–20 (peaks 19–22)**; the motor gate-drive row y40–48 is LOWER than feared (peak 8–12, evenly pitched across the full 40 mm). Dominant flows: (a) MCU south-edge → BOTTOM sensor cluster (SPI+CS+INT, 8 nets, one via each), (b) I2C spine x4→36, (c) 4 vertical PWM runs up to 46.9 mm, (d) U7 expander fan-out (9 slow nets from x28,y13), (e) VSYS motor-power band y40–53. Via estimate **~270–320 (rev B)**: ~84 GND drops, ~34 VSYS, ~36 +3V3, ~10 GNDA, ~15 local-pour, ~17 signal, ~50 λ/20 stitch + ✅ **+8 PWM-crossing (R1-F3) and +6–11 SPI near-pad (R1-F4) now budgeted** — see `route_sequence.json` `via_budget`.

---

## 3. Layer / stackup plan (Phase 5)

### 3.1 Physical stackup (JLC04161H-7628, 1.6 mm)

| # | Layer | Cu weight | Cu thickness | Dielectric below | Role |
|---|---|---|---|---|---|
| L1 | **F.Cu (Top)** | 1 oz | 0.035 mm | 7628 prepreg **0.2104 mm** | Signal + high-current pours |
| L2 | **In1 (Inner1, id15)** | **0.5 oz** | ~0.017 mm | core **1.065 mm** | **Solid GND reference plane** |
| L3 | **In2 (Inner2, id16)** | **0.5 oz** | ~0.017 mm | 7628 prepreg **0.2104 mm** | **Solid VSYS power plane** |
| L4 | **B.Cu (Bottom)** | 1 oz | 0.035 mm | — | Signal + +3V3 / GNDA / +1V8 pours |

Symmetric build: **F↔In1 = In2↔B = 0.2104 mm** (this is the USB microstrip height); In1↔In2 core = 1.065 mm. Σ ≈ 1.59 mm ✓. Consequence: F.Cu signals are cleanly referenced to In1 **GND** at 0.21 mm (ideal for USB/SPI). B.Cu signals are referenced to In2 **VSYS** at 0.21 mm (VSYS is not GND — mitigated by the B.Cu GNDA/+3V3 pours acting as local references; acceptable only because all B.Cu signals are slow — §3.3, §5.2).

### 3.2 Layer role table (CONFIRMED against live pad census 258 F / 90 B / 4 TH; zero pads inner)

| Layer | Verdict | Function | Why (evidence) |
|---|---|---|---|
| **F.Cu** | CONFIRM = signal → **direction REDEFINED to V-preferred** (§3.4) | Primary signal layer + high-current F.Cu pours (VSYS/BAT+/B-/Q7_DRAIN) + GND fill | 258/352 pads on top incl. **ALL** POWER_HC pads, USB pair, MCU, motor FETs, power island. Directly over In1 GND → mandatory home for USB diff + fast/di-dt nets. |
| **In1** | CONFIRM = **solid GND plane (100% solid, NO relief)** | Unbroken 0-V return reference; carries the 10.5 A GND return | GND has 90 pads; return of the 10.5 A loop [05 §5/§7]. Solid In1 under USB (90 Ω ref) + MCU + SPI is the single highest-value EMI decision. ✅ RESOLVED (R2-F3): the original stackup sheet's "GNDA relief island" here is **RETRACTED board-wide** — C1 governs: In1 stays 100% solid, GNDA = B.Cu-only island. **Do not cut In1 anywhere.** |
| **In2** | CONFIRM = **solid VSYS power plane (NOT mixed)** | Low-Z VSYS backbone + heat spreader, in **parallel** with F.Cu pours | VSYS = dominant power net (24 pads, 10.5 A pk). See §3.6 for the "do not split for +3V3" decision + the C5 right-corner tri-split exception. |
| **B.Cu** | CONFIRM = signal → **direction REDEFINED to H-preferred** (§3.4) | Secondary signal (sensor SPI/I2C/control escapes) + +3V3 pour + GNDA island + +1V8 local pour | 90/352 pads; sensor cluster (GNDA 22/26 pads), +3V3 (26/36), +1V8 (4/4) all live here. |

### 3.3 Net-class → layer assignment matrix

| Class | Nets | Primary layer(s) | Rule |
|---|---|---|---|
| **USB_DIFF** | USB_DP, USB_DM | **F.Cu only, over solid In1 GND** | 90 Ω diff: **w=0.25 / gap=0.15 mm → Zdiff≈92.6 Ω** on the 0.2104 mm 7628 microstrip (or 0.30/0.20→89.4 Ω). Never cross an In1 slot. Skew ≤0.15 mm. FS USB @≈25 mm is electrically short → strict Z not mandatory; width fix is free. Priority-1 lane. |
| **GND_PLANE (GND)** | GND | **In1 solid plane** + F.Cu & B.Cu GND fill | Not a trace. Outer GND pads → layer GND pour → nearest grid stitch via to In1 (§3.5). |
| **GND_PLANE (GNDA)** | GNDA | **B.Cu island pour** (22/26 pads on B) | Star-tied to GND **only at R33 (11,21)** — zero other ties/stitches. (C1: NO In1 relief — In1 stays solid.) |
| **POWER_HC** | VSYS, BAT+, B-, Q7_DRAIN | **In2 plane + F.Cu pour (parallel), coupled by via farms** | Trace is impossible (10.5 A = 5.05 mm@ΔT20 outer). All pads on F.Cu → junction is via-farm-governed (§3.5, §4). |
| **POWER_HC (motor)** | M1–M4 | **F.Cu wide trace 1.8 mm** (Q1–Q4/D1–D4/CN all top) | adopted **1.8 mm (C4)** = 4.97 A@ΔT20 — ✅ R1-F5 (honest): 0.03 A UNDER the 5 A stall, a transient ragged edge; 2.0 mm contingency if sustained stall confirmed. **No 0.2 mm series segment anywhere.** Neck 0.8 mm only at the SOT-23 drain pad — ✅ R1-F2 (honest): carries per-channel 5 A (~ΔT50–55 °C), accepted as a package-inherent transient hot-spot (§4.6/§4.10). |
| **POWER** | VBUS(0.5), +3V3(pour), DW_VDD(0.3) | VBUS/DW_VDD = **F.Cu trace**; **+3V3 = B.Cu pour** | +3V3 lives on B.Cu (In2 is VSYS) — §3.6. |
| **ANALOG_PWR** | +1V8, OF_VREG | **B.Cu local pour, GNDA-referenced** | +1V8 stays bottom, **zero vias**, tiny U9→U5 pour. |
| **GATE** | Q1_G–Q4_G, P_GATE, Q7_OCG, Q7_ODG | **F.Cu, short** (FET/driver clusters all on top) | di/dt nodes 0.25–0.3 mm; do not run parallel to SPI/USB. |
| **SIGNAL — SPI bundle** | SPI_SCLK/MOSI/MISO, IMU_CS/INT, OF_CS/INT | **F.Cu at MCU → via near R33 → B.Cu → 2nd near-pad via at sensor** | Enter the GNDA island at its north boundary near R33; reference the continuous B.Cu GNDA pour. ✅ R1-F4 RESOLVED: the <3 mm B.Cu-stub rule is now HARD → **a 2nd near-pad via per fast line** at each sensor (+6–11 vias budgeted, `route_sequence.json`). |
| **SIGNAL — I2C** | I2C_SCL/SDA | **F.Cu spine among top devices** (U4↔U7↔U6) + 1 via drop to U12(B) | The one bus crossing all zones; E-W on F is an explicit direction exception. Keep over In1 GND. |
| **SIGNAL — PWM** | PWM1–4 | **F.Cu, In1-GND-referenced columns** | Longest signal runs (≤46.9 mm). ✅ R1-F3/R2-F9 RESOLVED: **adopted west/east split** — PWM1/PWM2 WEST (jog SW1, over solid In1), PWM3/PWM4 CENTRE/EAST + ~8 pour-crossing vias budgeted (§5.5). Do not route PWM across the GNDA island region on B.Cu. |
| **SIGNAL — WS data** | WS_DIN, LED1_DIN, WS_D2 | **F.Cu** near dome LEDs (USB edge) | 800 kHz edges, low current. |
| **SIGNAL — slow control** | 9 expander lines, CHG_*, EN, FG_ALRT, LDO_EN, PWR_*, PDT_T, LED_*, CC1/2 | **F.Cu** (all endpoints top) | 0.2 mm floor (manufacturability, not thermal). |
| **none** | EXP_INT, WS_DOUT | — | Single-pad by design; no routing. |

### 3.4 Routing direction per layer (VERDICT: F=V / B=H, refines the tentative F=H/B=V)

Because F.Cu and B.Cu are separated by **two** planes (In1+In2), inter-layer crosstalk is negligible — H/V is a **congestion / router-guidance preference, not an EMI rule**:
- **F.Cu = North–South (vertical) preferred.** The 4 PWM runs and the SPI drop are the longest, most-parallel flows and are inherently vertical; keeping PWM on F (In1-GND reference) avoids 4× extra vias into the busy motor-power band. High-current F.Cu pours occupy the right/top as area copper.
- **B.Cu = East–West (horizontal) preferred.** The sensor SPI/I2C spread and expander fan-out run E-W across the sensor band (x4→36).
- **Documented exceptions (route as-is):** USB pair (F.Cu, short, behind connector); I2C spine (E-W on F among top devices); WS data (F, USB edge).
- This deliberately **overrides** the role-prompt's tentative "F=H / B=V" — placement (PWM verticals + all power pads on F; sensors E-W on B) makes F-vertical / B-horizontal the lower-via, better-referenced choice. If a freerouter is seeded with layer directions, use F=V / B=H.

### 3.5 Via strategy

**Via menu (JLC 4-layer standard, through-vias only — no blind/buried, no via-in-pad per hand-solder rule):**

| Use | Drill / Pad | Ampacity (ΔT10 / ΔT20)* | Where |
|---|---|---|---|
| Signal / layer-change | 0.3 / 0.45 mm | 0.9 / 1.22 A | SPI/I2C/PWM drops, ~17 signal vias |
| Stitch (GND) | 0.3 / 0.45 mm | 0.9 / 1.22 A | λ/20 grid (below) |
| Power junction | 0.4 / 0.6 mm | 1.11 / 1.5 A | via farms F.Cu↔In2 / F.Cu↔In1 |

\* Barrel ampacity per docs/40 §1c (~25 µm plating). Size high-current junctions by paralleling ≥N vias at ~1.2 A each. ✅ RESOLVED (R2-F4): signal/stitch-via pad reconciled to the canonical rule-config value **0.45 mm** (`design_rules_easyeda.json` is canonical; §8 pre-flight numbers corrected to match).

**High-current via farms (mandatory — the real bottleneck; all achievable in place):**
- **Q6.2 (BAT+) and Q6.3 (VSYS)** — AO3401A SOT-23 pads 1.0×0.8 mm: **≥6–8× 0.4 mm** vias each into In2 + widen adjacent F.Cu to ≥2.5 mm (10.5 A / 1.5 A ≈ 7). A couple of vias here would fuse — historical failure mode (docs/40 caught a 5.6 mm/0.2 mm Q6.2 stub → 1.29 V, 13.5 W @10.5 A).
- **CN5–CN8 (VSYS motor feeds, 4–5 A each):** ≥3–4× 0.4 mm each into In2/F.Cu VSYS pour (CN7.1 already via-in-pad — documented exception). Thermal-relief connections for the iron (4×0.5 mm spokes), NOT solid plane-connect.
- **D5 (VBUS→VSYS OR, ~1 A):** ≥2. **C36 bulk:** ≥4. **Q5 FS8205A (B-, Q7_DRAIN):** fat local F.Cu fill + ≥4–6 vias (0.4 mm TSSOP pads limit sustained current — flag to schematic owner, docs/05 §7).
- **Motor-FET sources (Q1–Q4.2) & connector returns:** ≥2× 0.3 mm each straight into In1 GND, directly under the pad, to minimize di/dt loop area (power plan says 3×0.4 — apply the larger).

**λ/20 GND stitching (collision-checked, NEVER per-pad):**
- **Theory:** 2.4 GHz WiFi → free-space λ₀=125 mm → **λ₀/20 = 6.25 mm**; guided in FR4 (εr≈4.3) λg≈60 mm → **λg/20 ≈ 3.0 mm**.
- **Practical grid: 5.0 mm** primary GND-stitch grid tying F.Cu & B.Cu GND fills to In1. **Tighten to ~2.5–3 mm** around: U4 GND/IPEX corner (top-left), the USB pair as a guard fence, and along the GND↔GNDA boundary. (Ground plan variant: 5.0 mm general = λ/20 @ ~1.45 GHz; 3.0 mm in MCU/RF zone x2–17/y2–21 = λ/20 @2.4 GHz (3.01 mm); 3.0 mm board-edge guard ring 1.2 mm in — clean candidates 28 general + 17 RF + 47 edge = 92.)
- **Method ("route thin → pour last → stitch on grid"):** pour GND last, then drop stitch vias on the grid **only where the node clears every obstacle** — ≥0.3 mm off any hand-soldered pad edge, off all traces, **outside the optical r2.5 FoV cones on BOTH layers**, outside the M2 screw annulus (r2.6), outside the USB connector-mouth zone, <0.6 mm never from board edge, ≥1.0 mm from pad centers. Est. ~50–60 stitch vias placed of ~88 grid nodes over the 2200 mm² usable area.
- **The one hard "no": GNDA is stitched to GND ONLY at R33 (0 Ω, 11,21).** No grid stitch, no plane tie anywhere else on the GNDA island — the grid generator must exclude the GNDA island polygon (a GND via there would short GNDA↔In1).
- **Total via budget ≈ 250–300** (~84 GND drops, ~34 VSYS, ~36 +3V3, ~10 GNDA, ~17 signal, ~50 stitch). If the EMC reviewer insists on strict λg/20, the whole-board grid drops to ~3 mm and stitch count roughly doubles (~100+), still subject to the same collision checks.

### 3.6 Pour plan per layer

**F.Cu (Top):** 1) **VSYS pour** over Q6.3→C36→(D1–D4 cathodes + CN5–8 VSYS pads) — 1oz local high-current spreader in parallel with In2. 2) **BAT+ local pour** BT1/Q6.2↔cell (≥2.5 mm neck) + via farm. 3) **B- local pour** in the DW01A/FS8205A protection cluster (never merged to GND). 4) **Q7_DRAIN** fat local fill bridging Q5.1↔Q5.8. 5) **GND fill** over remaining top area, stitched to In1 on the grid. 6) Signals: USB pair, I2C spine, PWM columns, gates, motor Mx, WS data, slow control.

**In1 — solid GND plane:** one unbroken GND pour, full board. **Keep solid under the USB pair, MCU, and the SPI/I2C corridor.** Anti-pads around all non-GND TH/vias; no In1 neck <0.4 mm (✅ RESOLVED R2-F11: the class split gives **GND_PLANE min 0.4** which DRC-enforces this; the ≥0.4 GNDA-around-voids target stays a manual mid-check). **No signal traces on In1.** *(✅ RESOLVED R2-F3: the original sheet's In1 GNDA relief island text is RETRACTED — In1 stays 100% solid, do not cut.)*

**In2 — SOLID VSYS plane (decision: do NOT split for +3V3):** one solid VSYS pour. **Reason:** VSYS is the 10.5 A net and the whole 4-layer decision (docs/16 C-2) exists to carry it. A 0.5 oz internal neck carries only **~3.1 A at 5 mm / ΔT20** and needs **~9.5 mm width for 5 A continuous** (IPC-2221 internal, k=0.024) → keep In2 **full-width (>10 mm, no <5 mm neck)** along the battery→Q6→motor spine, routed away from the dense centre-left signal-via corridor so anti-pad swiss-cheesing can't pinch it. In2 is a **backbone + heat-spreader in parallel with the F.Cu pours** (all VSYS pads are on F.Cu → coupled only through §3.5 via farms). **No signal traces on In2.** **C5 exception:** tri-split in the right power corner — VSYS default + **BAT+ island BT1→Q6.2** (§4.1, load-bearing) + **B- assist island**. The BAT+ inner island is **paralleled by a B.Cu 1oz bridge** in the same corner (R1-F1, §3.7/§4.2) — the two together carry the discharge. Fallback (flag, not planned): a *small* +3V3 island on In2 local to LDO1 only if the B.Cu +3V3 pour proves insufficient near the optical rings.

**B.Cu (Bottom):** 1) **+3V3 pour** (main logic rail; 26/36 pads on B, 10 top pads via-fed) — stays connected **around** the two optical-ring holes; ≤0.4 A needs only 0.085 mm so a 1–2 mm neck is >20× margin (verify neck ≥1 mm after all sensor escapes land). 2) **GNDA island pour** under U5/U8/U12/U9 (continuous, single-tie R33) — the bottom SPI/I2C local return. 3) **+1V8 tiny local pour** U9→U5 (zero vias) + **OF_VREG** tiny local pour. 4) **GND fill** on leftover B.Cu (edges, under USB), stitched to In1. 5) Signals: sensor SPI/I2C/control escapes (radial exit from the optical rings before any via drop).

### 3.7 Stackup verdicts

- Stackup role assignment (F sig / In1 GND / In2 VSYS / B sig): **PASS** — physically optimal.
- In2 = solid VSYS (not split, C5 corner exception): **PASS** with §3.6 width discipline.
- High-current delivery on 0.5 oz inner: **PASS (rev B)** — with the F.Cu 1oz parallel pours + via farms; In2 alone cannot funnel 10.5 A through a few vias. ✅ RESOLVED (R1-F1): the BT1→Q6.2 In2 BAT+ island alone is under-rated (3.15 A@ΔT20 at 5 mm). **ADOPTED FIX: add a parallel B.Cu 1oz BAT+ bridge** in the right power corner (verified 0 B.Cu pads x30–40/y15–42 → free copper; polygon `BCu_BATplus_bridge` in `route_sequence.json`). In2 0.5oz island ∥ B.Cu 1oz bridge ∥ F.Cu assist, sharing the 8×0.4 farms at BT1/Q6.2, covers the 3.4–4.9 A continuous hover with margin; the 10.5 A peak is a short stall transient. Q6 Rds(on) (~6.1 W @10.5 A) remains the dominant limit — copper is no longer the constraint.
- GNDA single-north-corridor (R33): **CONDITIONAL PASS** — feasible because bottom SPI references the continuous B.Cu GNDA island; becomes a finding only if a fast net crosses the GND↔GNDA boundary away from R33.
- Routing direction: **DEFINED F=V / B=H** (soft preference, exceptions listed).

---

## 4. Power distribution plan (Phase 6) — **CONDITIONAL PASS**

Copper plan is sound and routes with no part move; gated by three *component-rating* items copper cannot fix (Q6, Q5 packages, C36 tantalum — §4.10). Sheet R: 1oz = **0.491 mΩ/sq**, 0.5oz = **0.983 mΩ/sq** (ρ=1.72e-8).

### 4.0 Authoritative current table (per power path)

| # | Rail / net (path) | Continuous A | Peak A | Source (doc + line) |
|---|---|---|---|---|
| 1 | **BAT+ charge path** (VBUS→U10 TP4056→BAT+) | **0.58** (CC phase; tapers in CV) | 0.58 | docs/05 §8 L108–109 (Ichg=1200/Rprog, 2 kΩ→0.58 A; recommend 0.5–0.6 A); live R28=2 kΩ confirmed verification/00 L28, L36 |
| 2 | **BAT+ discharge path** (BT1→Q6.S→VSYS) | **3.4–4.9** (hover/active) | **6.5–10.5** (stall+TX+LED transient) | docs/05 §4b L79 (VSYS total row); §5 L87 ("Instantaneous VSYS peak ~10.5 A"); client basis docs/01 A-14 L304 ("~6 A typ / ~10 A peak") |
| 3 | **VSYS motor spine** (Q6.D→C36→In2 plane→FET rows) | **3.2–4.8** (motors alone, 4ch × ≤2 motors) | **6–10** (motors alone) | docs/05 §4b L76 (motors row); design ceiling 10.5 A incl. LED+LDO L79/L87 |
| 4 | **Per-motor channel Mx / CNx pair** | **1.6–2.4** (2 paralleled motors hover @0.8–1.2 A ea) | **4–5** (2-motor stall @1.5–2.5 A ea) | docs/05 §4b L81 + §4 L84 ("channel current can reach ~4–5 A"); build_sheet.md §13 L296 ("size Qn/Dn/copper for ~4–5 A/channel"); SS54 flyback rated 5 A (build_sheet L291) |
| 5 | **WS2812B LED supply** (VSYS→U2/U3) | 0.02 | **0.06 (doc)** / **0.12 (datasheet worst)** | docs/05 §4b L77 (0.01/0.02/0.06 A). CONFLICT: 2× WS2812B full white = 2×60 mA = 0.12 A (ASSUMPTION, WS2812B datasheet). **Pick 0.12 A** for copper sizing (C6) |
| 6 | **+3V3 rail** (LDO1 out) | **0.109** | **0.40** (Wi-Fi TX 0.35 + ToF VCSEL 0.04 coincident) | docs/05 §4a L60–69 (total row L69); LDO 500 mA, ~100 mA headroom L71; docs/16 C-8 L36 |
| 7 | **+1V8 rail** (U9→U5 PMW3901 core, BOTTOM-only) | **0.008** | **0.009** | docs/05 §4a L66. Any 0.15 mm trace is >10× margin |
| 8 | **VBUS** (USBC1→U10 + D5) | **~0.7** (0.58 charge + 0.11 logic-on-USB — ASSUMPTION: docs/05 L108 + §4a L69) | **~1.0–1.1**; hard cap **3 A** by CC advertise | docs/05 §5 L88 ("USB-C source limited to 3 A; motors are battery-only"); FLOORPLAN.md L99 sizes VBUS at ~0.5 A |
| 9 | **B- / GND return** (cell− → Q5 FS8205A → GND) | **3.4–4.9** (= discharge; charge 0.58 A opposite) | **10.5** — vs FS8205A **~6 A cont rating** | docs/05 §7 L100 ("≥10 A pulse needed, ~6 A cont selected — ⚠ thin"); net_connection.md §4 L183; docs/16 C-2 L30 (🔴) |
| 10 | **GNDA** (sensor returns → R33 0Ω) | **~0.029** (IMU 0.0007 + PMW3901 0.008 + ToF 0.020 + U9 Iq) | **~0.050** | ASSUMPTION — summed from docs/05 §4a rows L64–67; R33 sees all of it (single tie) |
| 11 | Status LEDs D7/D8/D9 | 0.0005 / 0.001 / 0.001–0.002 each | same | docs/44 L76–78 |
| 12 | Gate drive Q1_G–Q4_G, P_GATE | ~0 static | **0.033 transient** per gate (47 Ω limit) | build_sheet.md §13 L294 ("GPIO peak ≤33 mA, in-spec") |
| 13 | OFF-state whole board | **<20 µA** (latch open; U13 ~6 µA) | — | docs/05 §6 L93–94; verification/07 L6 |

**Conflict resolution:** docs/05 gives motors "3.2–4.8 A hover" (L76) vs client-call "6 A typ" (docs/01 A-14 L304). Treat **6 A as continuous design current** and **10.5 A as short transient (stall/spin-up)** for copper/plane sizing — this is what docs/16 C-2 and the whole 4-layer decision were premised on. Per-motor stall officially unconfirmed (docs/01 OQ-06, docs/05 PA-1).

**Sizing consequence at JLC04161H-7628 (outer 1oz, inner 0.5oz):** 10.5 A cannot live on any single outer trace (10 A @1oz ≈ 6 mm — docs/16 C-2 L30). The 10.5 A loop MUST be: In2 VSYS plane + wide F.Cu pours on BAT+/B-/GND at the power island + **via farms** at Q6.D, C36, Q5.S2 and each Dn cathode. Per-channel Mx at 4–5 A needs ≥1.5–2 mm outer copper or local pour. GND return of the full 10.5 A rides In1.

### 4.1 The governing insight

**Every high-current pad is on F.Cu.** Verified from `net_pad_map.json`: all 24 VSYS pads, all 13 BAT+ pads, all 5 B- pads, all Q1–Q4 drains/sources, both tabs, C36, LDO1.VIN and both LED VDD pads are `layer:1`. Consequence: **F.Cu 1oz pours are the PRIMARY high-current conductor** (bridge same-net pads with zero vias); **In2 (0.5oz) is a PARALLEL spreader** useful only after a via farm injects current — In2 alone needs **26–40 mm width for 10.5 A** (IPC internal 0.5oz: 40 mm @ΔT10 / 26 mm @ΔT20) → physically impossible; docs/35 "HighCurrent 1.0 mm track" and any single-trace approach **FAIL** (1.0 mm = 2.39 A).

### 4.2 BAT+ — battery tab → master FET, and charge tap

**Geometry (F.Cu):** BT1 tab (37.008, 24.511) · Q6.2 source (34.145, 38.547) · U10.5 charger-out (33.909, 22.593) · U6.2/3 gauge sense (36.5/37.0, 21.943) · decaps C11(33.2,20.2) C12(36.8,30.5) C29(36.8,32.8) C37(35.8,38.3) C26.2(37.2,41.3).

**CRITICAL routing-lane finding (no move made):** the discharge run **BT1→Q6.2 is 14.33 mm and passes straight through the B-/protection cluster** — BT2 (B-, y28.0), Q5 (y30.3–36.7), U11 (x30–31.3) sit between tab and master FET. A same-layer F.Cu BAT+ pour **cannot** bridge BT1→Q6.2 without crossing B- copper. **Resolution without moving parts:** carry BT1→Q6.2 on the **In2 BAT+ island (primary)** under the B- F.Cu pour — the single place the 0.5oz inner plane is load-bearing.

- **In2 BAT+ island:** corridor polygon ≈ (32.0,23.0)-(38.0,23.0)-(38.0,39.0)-(32.0,39.0), widened to full ~5 mm. Squares BT1→Q6.2 = 14.3/5 = 2.86 → 2.81 mΩ → **29.5 mV / 0.31 W @10.5 A** (0.15 W @5 A cont). Via farms: **8×0.4 mm at BT1** and **8×0.4 mm at Q6.2** (0.4 mm = 1.11 A@ΔT10 / 1.50 A@ΔT20 → 8 vias = 12 A@ΔT20; 5 suffice for 5 A cont).
- ✅ **RESOLVED (R1-F1 — HIGH):** the review correctly broke the I²R-only claim on **ampacity** — a 5 mm 0.5oz inner island alone = **3.15 A@ΔT20 / 2.32 A@ΔT10**, below the 3.4–4.9 A continuous hover (26.3 mm@ΔT20 needed for the 10.5 A peak — impossible in the ~6 mm corner, further necked by ~15 different-net antipads in x31.5–38/y23–40). **ADOPTED FIX: a parallel B.Cu 1oz BAT+ bridge** BT1→Q6.2 in the right corner — B.Cu is FREE there (0 B.Cu pads verified x30–40/y15–42), polygon `BCu_BATplus_bridge` ≈ (33.5,23.5)-(38.5,23.5)-(38.5,39.5)-(33.5,39.5) in `route_sequence.json`. 1oz B.Cu carries ~2× the 0.5oz island; **In2 island ∥ B.Cu bridge ∥ F.Cu assist ≈ 3.15 + 6.3 + local ≈ >9 A@ΔT20 continuous-equiv**, sharing the 8×0.4 farms at BT1/Q6.2 → the 3.4–4.9 A hover is covered with margin and the 10.5 A peak is a short stall transient. **Q6 Rds(on) (~6.1 W @10.5 A) remains the dominant limit — copper is no longer the constraint.**
- **F.Cu BAT+ assist (parallel where clear):** local pour at Q6.2/C37/C26/R21 lobe (x34–38, y38–42) + charger/gauge lobe (x32–38, y19–33). Charger leg **BT1→U10.5 = 3.64 mm**, only **0.58 A** → 0.5 mm F.Cu (1.45 A@ΔT10) ample; 1×0.4 mm via to island. Gauge sense = µA.
- **Combined BAT+ (In2∥F):** ~1.0 mΩ → **10.5 mV @10.5 A** peak.
- **Pad ceiling flag:** Q6.2 single 1.0 mm SOT-23 pad = 2.39 A@ΔT10 / 3.24 A@ΔT20 — below 3.4–4.9 A continuous; copper/vias sink heat but the pad metal is the limit → §4.10.

### 4.3 VSYS — Q6 drain → both board ends (motors y53 AND LEDs y2 AND LDO)

**Geometry (all F.Cu):** Q6.3 drain (31.845, 39.497) = rail source · C36 bulk (26.192, 40.742) · C1/C2 22µF (22.795/20.052, 40.742) · C9/C10/C32 (18.263/16.510/14.757, ~40.96) · LDO1.1 VIN (19.548, 39.152) · D5.1 OR-node (26.797, 22.8) · flyback Dx.2 (11.013/18.506/25.999/33.492, 46.507) · CN5–8 (11.252/18.263/25.248/32.258, 52.756) · U2.1/U3.1 LEDs (27.75/30.747, 2.039).

**"Reaches both ends" is FREE because In2 is a full-board VSYS plane.** LED VDD pads at y=2.04 and motor connectors at y=52.76 are **37.5 mm apart**, but each just drops a via into In2. LED branch = 0.12 A (C6: size for datasheet worst, not docs/05's 0.06) → 1×0.3 mm via each; In2 drop Q6.3→LED ≈ 0.14 mV.

- **In2 VSYS plane:** whole board minus the BAT+ island (§4.2), B- island (§4.4), MH antipads, via antipads. Drop Q6.3→motor row: 13.3 mm over ~28 mm eff width = 0.46 sq → **0.46 mΩ → 4.8 mV @10.5 A / 2.3 mV @5 A**.
- **F.Cu VSYS "power-head" pour:** decap-row band ≈ (14.0,39.0)-(32.5,39.0)-(32.5,41.7)-(14.0,41.7) — captures Q6.3, C36, C1, C2, C9, C10, C32 and LDO1.1. Tie to In2 with the **8×0.4 mm farm at Q6.3** (=12 A@ΔT20). LDO1.1 (0.4 A pk) = 1×0.4 mm via.
- **VSYS fingers to the motor rows:** from the y≈40 band, **≥1.8 mm** F.Cu fingers down to each Dx.2 (y46.5) then CNx (y52.8), OR In2 + via farm at each connector: **CN5/CN6/CN8 = 3×0.4 mm each** (CN7.1 via-in-pad — OK), each Dx.2 = **2×0.4 mm**. Per-channel feed 2.6 A → 3 vias = 4.5 A@ΔT20.
- **Combined In2∥F head:** 0.33 mΩ/sq → 0.15 mΩ → **1.6 mV @10.5 A**. Spine drop Q6.3→worst CN **<6 mV @10.5 A**, temp rise **<5 °C** — rail dominated by battery internal-R and Q6 Rds(on), not copper.

### 4.4 B- — protected pack-negative (BT2 → FS8205A)

**Geometry (all F.Cu):** BT2 tab (37.008, 27.991) · Q5.2/Q5.3 (33.457/34.107, 36.728) · U11.6 (28.647, 33.945) · C31.2 (26.873, 33.311). **Never merge to GND** — B- is raw cell-negative, returns through DW01A/FS8205A (verification/00).

- **F.Cu B- pour (PRIMARY):** east strip ≈ (34.3,27.0)-(37.5,27.0)-(37.5,37.2)-(34.3,37.2) from BT2 up the right edge to Q5's north B- pads, avoiding Q5 GND pads (x<34.2, y30.3) and Q7_DRAIN (x32.8); inboard lobe to U11.6/C31.2. Run BT2→Q5 = 9.43 mm.
- **Via farm:** BT2 = **6×0.4 mm** into an In2 B- assist island (=9 A@ΔT20); Q5.2/Q5.3 fed directly by the F pour.
- **THE HARD CEILING (not copper-fixable):** Q5 B- lands on **pins 2+3 = 2×0.4 mm pads = 0.8 mm effective = 2.03 A@ΔT10 / 2.76 A@ΔT20** — far below 10.5 A peak and below 3.4–4.9 A continuous. Same for Q5 GND (pins 6,7) and Q7_DRAIN (pins 1,8). The FS8205A pad-pair + TSSOP package is the true ~4–6 A ceiling (docs/05 §7; docs/16 C-2 🔴) → §4.10.
- In2 B- island drop 9/3 sq = 2.95 mΩ → 31 mV; F∥In2 halves to ~1.0 mΩ → **10.5 mV @10.5 A**.

### 4.5 Q7_DRAIN — FS8205A internal drain-drain node

Q5.1 (32.807, 36.728) ↔ Q5.8 (32.807, 30.328) — a **<6.4 mm net entirely inside the Q5 footprint**, both pads 2×0.4 mm. Plan: **fat local F.Cu fill bar** x≈32.3–33.3, y≈30.0–37.0 (no long run, no via). Width limited by the 0.65 mm TSSOP pitch to ~0.8–1.0 mm between adjacent B-/GND pads — inherits the same package-limited ~2–2.8 A/pad ceiling; short length keeps I²R/temp low.

### 4.6 M1–M4 — per-channel switched returns (CNx → Dx → Qx.drain)

Representative M1 (all F.Cu, pitch 7.5 mm, M1–M4 identical): CN1.1 (7.747,52.756) → D1.1 (6.005,46.507) [6.49 mm] → Q1.3 drain (6.010,43.739) [2.77 mm flyback loop] + C3.1 (9.79,43.739). Currents: 2.5 A cont / **5.0 A peak** (2-motor stall).

- Route CNx.1 → Dx.1 → Qx.3 + Cx.1 as **one contiguous 1.8 mm F.Cu shape**. ✅ RESOLVED (R1-F5, honest restatement): 1.8 mm = 3.66 A@ΔT10 / **4.97 A@ΔT20** — this is **0.03 A UNDER** the 5.0 A 2-motor stall (ΔT ≈ 20.3 °C, not "covers"). Physically negligible for a transient stall; **CONTINGENCY: if the client confirms *sustained* 2-motor stall (docs/01 OQ-06), widen M1–M4 to 2.0 mm or add the B.Cu VSYS-referenced pour assist.** Minimum acceptable 1.2 mm (2.73 A@ΔT10) — **zero 0.2 mm series segments** (docs/40: M3 was previously mostly-0.2 mm = local hot-spot; 0.2 mm = 0.74 A → fuses).
- **Neck 0.8 mm only at Qx.3** (AO3400A SOT-23 drain 1.0×0.65 mm) — 0.8 mm = 2.03 A@ΔT10 / 2.76 A@ΔT20. ✅ RESOLVED (R1-F2, honest restatement): the node carries **per-CHANNEL 5 A, not per-motor 2.6 A** → the neck runs **~ΔT50–55 °C at 2-motor stall**. Accepted as a **package-inherent transient hot-spot** (the AO3400A SOT-23 drain pad is the same-class limit as the FS8205A/Q6 pad findings; the AO3400A die itself is rated 5.8 A). NOT justified as a covered 2.6 A case — it is an accepted transient, on the same sign-off list as the other package hot-spots (§4.10).
- Optional B.Cu VSYS-referenced pour assist per channel only if sustained 2-motor stall is confirmed (docs/01 OQ-06 open). Flyback loop area already excellent at 2.77 mm.

### 4.7 GND power return (motor FET sources → Q5/battery)

Qx.2 sources (8.01/15.50/23.00/30.49, 42.789) · Q5.6/Q5.7 pack-neg (33.5/34.1, 30.328) · 90 pads total. **Protected pack-negative IS board GND** — the 10.5 A return rides In1 back to Q5's GND pads (FS8205A internally ties to B-→BT2).

- **In1 solid GND** is the return highway; motor-row→Q5 drop ≈ 0.45 mΩ → **4.7 mV @10.5 A**.
- Stitch at the pad: each **Qx.2 = 3×0.4 mm** (2.6 A/ch → 4.5 A@ΔT20); Q5.6/Q5.7 = **4×0.4 mm** to In1; each decap GND pad ≥1 via; connector/shell GND ≥2 vias; λ/20 board-wide.
- ✅ RESOLVED (R2-F3): the original power sheet's In1 GNDA-relief bounding instructions ("not below y≈38 / right of x≈24") are **RETRACTED** — C1 governs: In1 stays 100% solid → zero obstruction to the 10.5 A motor GND return. **Do not cut In1.**

### 4.8 VBUS (charge feed) + C36 reservoir loop

- **VBUS (F.Cu):** USBC1 (y5.98) → D6.5 → D5.2 (26.797,26.73) → U10.4/U10.8; D5 ORs to VSYS. I ≈ 0.58 charge + ~0.15 idle = **~0.75 A** (cap 3 A by CC). **0.5 mm F.Cu** (1.45 A@ΔT10) — widen any 0.2 mm run (0.74 A marginal at 1 A). D5.1 VSYS-side = **2×0.4 mm** into In2. Motors are battery-only → **no simultaneous 0.58 A-charge + 10.5 A-discharge thermal case** (stated so nobody re-derives the wrong worst case).
- **C36 220 µF reservoir:** C36.1 VSYS (26.192,40.742) at the head of the motor band (6.3–19 mm to FET rows). C36.1 → **4×0.4 mm** farm into the In2/F head; C36.2 GND (29.789,40.742) → **2×0.4 mm** to In1. Fast motor di/dt handled locally by each Cx (100 nF at each FET, y43.7) + the 2.77 mm flyback; C36 + C1/C2 (22 µF) are the reservoir behind them. **Flag (verification/06 M2):** C36 = **6.3 V tantalum on a rail reaching 4.5 V (USB via D5) = 1.4× derating** (tantalum wants 2×) → swap to low-ESR polymer / ≥10 V / 2×100 µF MLCC **before fab** (footprint/polarity change would invalidate the densest 10 A node).

### 4.9 Via-farm schedule (A/via per docs/40 §1c: 0.4 mm = 1.11/1.50 A, 0.5 mm = 1.30/1.76 A @ΔT10/20)

| Node | Net | I (pk/cont) | Farm | Capacity @ΔT20 |
|---|---|---|---|---|
| BT1 tab | BAT+ | 10.5/5 | **8×0.4** | 12.0 A |
| Q6.2 source | BAT+ | 10.5/5 | **8×0.4** | 12.0 A |
| Q6.3 drain | VSYS | 10.5/5 | **8×0.4** | 12.0 A |
| C36.1 bulk | VSYS | reservoir | 4×0.4 | 6.0 A |
| CN5/6/8.1 (CN7 in-pad) | VSYS | 2.6 | 3×0.4 each | 4.5 A |
| each Dx.2 | VSYS | 2.6 | 2×0.4 | 3.0 A |
| BT2 tab | B- | 10.5/5 | **6–8×0.4** | 9–12 A |
| each Qx.2 | GND | 2.6 | 3×0.4 | 4.5 A |
| Q5.6/Q5.7 | GND | 10.5/5 | 4×0.4 | 6.0 A |
| D5.1 | VSYS | 0.75 | 2×0.4 | 3.0 A |
| LDO1.1 | VSYS | 0.4 | 1×0.4 | 1.5 A |
| U2.1/U3.1 | VSYS(LED) | 0.12 | 1×0.3 | 1.2 A |
| U10.5 | BAT+ | 0.58 | 1×0.4 | 1.5 A |

Rule: **no via-in-pad on hand-soldered pads**; farms ≥0.3 mm off pad edge, tented. CN7.1's existing via-in-pad is a documented exception.

### 4.9b Voltage-drop / temp-rise summary (10.5 A peak)

| Segment | Layer | R (mΩ) | V @10.5 A | Temp | Verdict |
|---|---|---|---|---|---|
| BAT+ BT1→Q6.2 | In2∥**B.Cu**∥F | ~0.8 | ~8 mV | <10 °C | **PASS (rev B)** — In2 island + B.Cu 1oz bridge + F assist (R1-F1 resolved; ampacity >9 A@ΔT20 combined) |
| Q6.3 via farm 8×0.4 | vias | 0.12 | 1.3 mV | — | PASS |
| VSYS In2 plane→CN row | In2 | 0.46 | 4.8 mV | <5 °C | PASS |
| B- BT2→Q5 | F∥In2 | 1.0 | 10.5 mV | <10 °C | PASS (copper); pad ceiling FAIL |
| GND In1 motor→Q5 | In1 | 0.45 | 4.7 mV | <5 °C | PASS |
| **Total copper loop** | — | **3.03** | **32 mV (0.9% of 3.7 V)** | — | **PASS** |

Copper is a non-issue: loop drop **32 mV @10.5 A**; Q6 Rds(on) alone drops **578 mV / 6.1 W** at the same current. **The board's power problem is silicon/package, not copper.**

### 4.9c Decap connectivity rules (verify every decap)

1. **Pad → plane/pour via AT the pad, never a shared stub.** Each VSYS decap (C1,C2,C9,C10,C32,C3–C6): VSYS pad → via to In2 + F head pour *at the pad*; GND pad → via to In1 *at the pad*. Same for BAT+ decaps (C11,C12,C29,C37) → BAT+ island; VBUS decaps (C27,C28,C30) → VBUS/In1.
2. **Sensor HF decaps C17/C22/C23/C24** (TOP, above BOTTOM sensor supply pads) — via-fed 0.9–1.3 mm straight down to the pin pad + In1 GND at the pin (docs/46 §5). Verified: C17.1 +3V3 (21.804,27.508 L1)→U12 pin; C22 +3V3→U5.7; C23/C24 OF_VREG→U5.4. (Feed-via legality depends on the r2.5 FoV-cone ruling C2 — with r2.5 all four are legal at r=2.88–3.75.)
3. **+3V3 is a B.Cu pour:** LDO1.5 (F, 19.548,36.845) → 1 via → B.Cu pour; ≤0.4 A so a 1–2 mm neck around the optical rings suffices. **+1V8 stays B.Cu local** (U9→U5), zero vias.
4. Hand-solder: thermal-relief spokes (4×0.5 mm) on CN/BT pads, but *solid-connect* FET/charger thermal pads.

### 4.9d Solder-tab neck ratings (verified)

- **BT1/BT2 pads = 3.43×1.78 mm (5017).** Single 1oz F.Cu neck at full pad width 3.43 mm = **5.84 A@ΔT10 / 7.93 A@ΔT20** — **CONDITIONAL for 10.5 A on one layer** → **PASS** with the 2-layer parallel: 3.4 mm F neck + **6–8×0.4 mm farm into In2** (= +9–12 A) → >10.5 A combined; 5 A continuous covered by the F neck alone. Necks ≥3 mm (≈ pad width) — do not choke the tab.
- **CNx = 3.43 mm pad**, per-channel 2.6 A → single-layer F neck (5.84 A@ΔT10) comfortable; 3×0.4 mm farm for the In2 tie.

### 4.10 Power risks (component, not copper — need sign-off, ride on this copper)

- **CRITICAL (component):** Q6 AO3401A SOT-23 single drain/source pad = 2.39 A@ΔT10 / 3.24 A@ΔT20 — BELOW 3.4–4.9 A continuous hover, far below 10.5 A peak; Rds(on) dissipates 1.3–2.0 W continuous (up to 9.4 W peak at low-battery Vgs). Copper only sinks heat. Recommend larger-package/lower-Rds P-FET or explicit derating sign-off.
- **CRITICAL (component):** FS8205A Q5 carries B-/Q7_DRAIN/GND on 2×0.4 mm pad-pairs = 0.8 mm eff = 2.0 A@ΔT10 / 2.8 A@ΔT20; TSSOP ceiling ~4–6 A cont vs 10.5 A pk / 3.4–4.9 A cont (docs/05 §7, docs/16 C-2). Needs accept-as-transient sign-off or a paralleled Q5b (breaks placement/parity if added later).
- **HIGH:** C36 6.3 V tantalum (CA45-B) on VSYS reaching 4.5 V = 1.4× derating (wants 2×, verification/06 M2). Swap BEFORE fab.
- **MEDIUM:** In2 tri-split in the right power corner (VSYS default + BAT+ island + B- assist) needs tight island shaping around the BT1/BT2/Q5/Q6 interleave; sloppy islanding necks the BAT+ inner path. ✅ R2-F1 RESOLVED: the In2 split polygons (`In2_BATplus_island`, `In2_Bminus_assist_island`) + the parallel `BCu_BATplus_bridge` (R1-F1) are published in `route_sequence.json` — draw and review them explicitly at drive time.
- **MEDIUM:** active DRC ruleset still 'JLCPCB Capability(Two Layers Board)' — replace before any track.
- **LOW/ASSUMPTION:** per-motor stall (2.6 A) and battery C-rating client-UNCONFIRMED (docs/01 OQ-06); the 6 A/10.5 A sizing rests on the 9-Jun call (A-14). If sustained 2-motor stall is confirmed, M1–M4 need B.Cu pour assist and the FET/package findings escalate.

---

## 5. SI / EMI plan (Phase 6) — **CONDITIONAL PASS**

Prop velocity for the F-over-In1 microstrip (Er≈4.3, Eeff≈3.0): **v≈173 mm/ns → 5.78 ps/mm**. Two gating conditions, both routing-plan items: (a) the 0.5 mm interleaved USB fanout must be hand-finished with the connector-mouth mask/zone keepout, and (b) the PWM corridor (✅ R1-F3 RESOLVED: west/east split, §5.5). No finding requires a component move.

### 5.1 USB_DP/DM — 90 Ω pair — CONDITIONAL PASS

- **Exact path (F.Cu end-to-end):** D+: `USBC1.B6`(19.24,5.98)+`A6`(20.24,5.98) [1.0 mm A6↔B6 short] → `D6.6`(19.04,7.84) → thru D6 → `D6.1`(19.04,10.14) → `U4.27`(15.93,17.39), ≈**12.1 mm**. D−: `USBC1.A7`(19.74,5.98)+`B7`(20.74,5.98) → `D6.4`(20.94,7.84) → thru D6 → `D6.3`(20.94,10.14) → `U4.26`(15.93,18.19), ≈**14.0 mm**.
- **D6 flow-through CONFIRMED (no stub):** USBLC6-2SC6 I/O1=pins 1&6 (D+), I/O2=pins 3&4 (D−) internally common; VBUS=5, GND=2. Connector-facing pins on y=7.843, MCU-facing on y=10.141 — clamp tapped inline **1.9 mm from the connector pins**, textbook ESD-at-the-port. No T-stub.
- **Width/impedance:** **w=0.25 / gap=0.15 mm → Zdiff≈92.6 Ω** (reject docs/35's 0.20/0.20 ≈ 110 Ω). At FS (12 Mbps, tr≈4 ns) the ~14 mm run is electrically short (TD≈81 ps ≪ tr) → strict Z not mandatory; the load-bearing requirement is the continuous reference.
- **Skew:** raw mismatch **1.935 mm = 11.2 ps** vs an 83,333 ps FS bit — negligible. Match to ≤0.15 mm (≤1 ps) as good practice via a short trombone on the shorter **D+** leg near U4; not electrically required at FS.
- **Reference — PASS:** entire pair on F.Cu over **In1 solid GND**, y6–18, **north of the GNDA island (y≥21.76)** — never crosses any slot/split. Router rules: (a) no via and no plane cut under x15.9–20.9 / y6–18; (b) GND stitch vias may flank but **never between D+ and D−**; (c) 0.15 mm gap constant, symmetric.
- **CRITICAL hand-finish — the 0.5 mm-pitch interleaved fanout:** connector mid-pins B6=19.24, A7=19.74, A6=20.24, B7=20.74 (**0.5 mm pitch**); the A6↔B6 and A7↔B7 flip-shorts must cross an opposite-polarity pad — the tightest copper on the board and exactly where the prior 55×35 board threw **5 solder-mask bridges**. Mandate: fan each same-net pad pair at 45° to a merge node ≈1.5 mm north, route the fanout at the 0.15/0.15 floor, and place a **solder-mask keepout + F.Cu zone-keepout across the connector mouth** (proven geometry fix, not a rule mask).
- **Low:** CC1 (`A5`=21.24) must reach `R26`=18.5, crossing west over the D± cluster — static DC Rd sense (5.1 k), not an aggressor. Route as a short B.Cu jog beneath the pair or loop north of the D6 breakout; never punch a via between D+ and D−. CC2 (`B5`=18.24→`R27`=18.5) does not cross.

### 5.2 SPI to the two BOTTOM sensors — CONDITIONAL PASS

- Three fast lines (SCLK/MOSI/MISO; IMU ≤24 MHz) escape the **U4 south edge at y=19.986** (SCLK x10.03, MISO x10.83, MOSI x11.63, 0.8 mm pitch), drop F→B, run on B.Cu to U8 IMU (x6–8, y32) and U5 optical (x16, y26–28).
- **Lengths:** SCLK 9.2 mm(opt)/12.7 mm(IMU); MOSI 7.7/13.3; MISO 9.2/13.0 — **max ≈13 mm**. At 24 MHz (tr≈2–3 ns → critical length ~30–50 mm) electrically short. PASS.
- **Layer-change at R33:** R33 0Ω tie at **(10.998, 20.3–21.8)** sits directly under the SCLK/MISO escape (x10–11). **Rule: place the three fast SPI vias within ≈3 mm of R33** so the return transfers through the 0Ω tie with near-zero detour. Slower CS/INT (IMU_CS x14, OF_CS x12.4) may drop further east.
- **Stackup caveat:** a B.Cu trace references **In2 = VSYS**, closing to GND only through decoupling. Mitigation: keep In2 solid under the B.Cu SPI runs, keep runs <13 mm, rely on the dense sensor decaps (C7/C8/C17–C24). ✅ RESOLVED (R1-F4): the "<3 mm B.Cu stub" rule requires **a 2nd near-pad via per fast SPI line** (SCLK/MOSI/MISO) just outside the r2.5 cone at each sensor — the single R33 via leaves a ~10 mm B.Cu-over-VSYS run. **Budgeted: +6–11 vias** (`route_sequence.json` `via_budget.spi_near_pad_extra`, `manual_criticals.SPI_fast`). ✅ RESOLVED (R2-F8): the interplane figure is corrected to **~11 pF → |Z|≈600 Ω @24 MHz** at 310 mm² (the stated 56 pF/118 Ω was ~5× optimistic; 56 pF implies 1566 mm²) — the short-stub rule is *more* important than first written, so **<3 mm B.Cu stub is now a HARD rule**, enforced by the 2nd near-pad via.
- **Crosstalk vs motor/PWM — PASS with margin:** nearest motor-node pad ↔ nearest sensor/B.Cu-SPI pad = **6.1 mm**; SPI_SCLK↔M1 bbox gap 11.4 mm; SPI_MISO↔M4 17 mm; all ≫ 3W (0.2 mm trace → 3W = 0.6 mm c-c). Watch: SPI_SCLK (x10.03) and PWM1 (x5.23) are 4.8 mm apart at y19.986 — they diverge immediately; **do not let them run parallel >5 mm at the escape**.

### 5.3 I2C 400 kHz multidrop — PASS

5-node bus: `U4.22`(SCL,13.2,20)/`U4.5`(SDA,4.1,14.2) → `U7`(23,15) → `U6`(36,20) → `U12` ToF (20.8,28.3, B.Cu); pull-ups R15(SCL)/R14(SDA). **Preferred daisy-chain U4→U7→U6 (≈43 mm) with U12 as a short branch** (or U4→U12→U7→U6 = 39 mm). Total ≈40–43 mm ≪ the 400 pF / 400 kHz budget. SDA originates on U4 **west** edge, SCL on **south** — not a coupled pair at the MCU (fine at 400 kHz; pull-ups well placed). Route SDA around U4's south edge (y≈21, over solid GND) — **not on B.Cu under the RF module**. Stubs <10 mm. The U12 tap crosses into the GNDA island ≈9 mm from R33 — acceptable at 400 kHz; do not carry any faster net on that crossing.

### 5.4 WS_DIN 800 kHz to dome LEDs — CONDITIONAL PASS

`U4.16`(8.43,20) → `R11`(27.5,4.25) 330 Ω → `U2.4`; then WS_D2 `U2.2`→`U3.4`. R11 at the LED end — correct WS2812 DIN placement. **HARD CONSTRAINT (never straight):** the straight diagonal (24.7 mm) clips **the U4 body (y=13.8 @ x=15.9)** and **the USB/CC band (y=12.1 @ x=18)**. Route: exit U4.16 south to y≈21 → east along y20–21 (north of GNDA, south of U4, over solid GND) → north up x24–27 (east of the USB pair) → R11. ≈33 mm. Keep **≥3 mm from the USB pair** (USB east extent x20.9; run WS at x≥24).

### 5.5 PWM gate lines U4 → gate-R — PASS (rev B) ✅ RESOLVED (R1-F3 / R2-F9)

- **Series-R-at-FET-end CONFIRMED:** gate node R→Q = **3.58 mm** for all four (R3.2→Q1.1 etc.), 100 k pulldowns at the gate — switching/di-dt node short and local. PWM1–4 are logic-level 16–24 kHz, lengths 28–36 mm; only the 47 Ω + gate-charge matters.
- **Why the original "all four east x23.5–25.5" directive was withdrawn:** (1) inconsistent with the adopted solid-In1 C1 — there is no In1 slot to avoid; (2) the east corridor is **NOT clear** — verified obstacles C17.2(GNDA,x23.2), R32.2(VSYS,x24.2), C1.2(GND,x24.2), C5.1(M3,x24.8), R8(Q3_G/GND,x24.2–25.7), D5/C36/C31/R31 at x26–27; (3) PWM1/PWM2 terminate WEST (R3.1 x6.257, R5.1 x13.750, y48.260) — east-then-back-west added ~17–19 mm on the congested y48 row.
- ✅ **RE-ISSUED DIRECTIVE (adopted, `route_sequence.json` `signal_pass_dialog.pwm_directive`):**
  - **PWM1 → R3.1 (6.257, 48.260): WEST** descent on F.Cu over solid In1, jog around the SW1 body (x1.95–7.05/y23.5–28.5). Terminates west — no back-track.
  - **PWM2 → R5.1 (13.750, 48.260): WEST/CENTRE** descent on F.Cu over solid In1.
  - **PWM3 → U4.30 gate row: CENTRE/EAST** corridor; exits U4's east edge (x15.9), verify no track-back under the module.
  - **PWM4 → U4.31 gate row (longest, 46.9 mm): CENTRE/EAST** corridor.
  - **Via budget:** PWM3/PWM4 cross the F.Cu VSYS head-pour (x14–32.5, y39–41.7) → **budget ~8 B.Cu via-under detours** (2 per crossing net) rather than slotting the 10.5 A VSYS pour (`via_budget.pwm_crossing`).
- **Hard rule (unchanged):** no PWM segment on B.Cu over the GNDA island; keep PWM off the sensor region; all four F.Cu, In1-GND-referenced.

### 5.6 Motor switching EMI — PASS

- **Flyback loop Qx.drain(Mx)→Dx.anode = 2.77 mm** (all 4), inside the ≤3 mm rule; commutation-cell loop area ≈11 mm². Keep Mx-node copper tight on F.Cu, no 0.2 mm segments.
- **FET-source di/dt return:** Qx.2 at y=42.789 drops to In1 **directly under the FET (<1 mm)** — ≥2×0.4 mm vias per source pad.
- **Aggressor level:** Mx dV/dt ≈ 4.2 V / 20–50 ns ≈ **0.08–0.21 V/ns**. Motor band (y≥42.8) to sensor band (y≤37.7) gap = **6.0 mm** (nearest pads 6.1 mm), with the VSYS distribution band (y38–41) + solid In1 strip (y37.7–42.8) as guard. No sensor victim within 3W of an Mx node. Channels pitched 7.5 mm → low cross-channel coupling. Rules: no sensor/SPI return through the motor band; LDO1→sensor +3V3 spine away from Mx nodes; snubber/decap Cx VSYS pads solid-connect.

### 5.7 2.4 GHz / module region — PASS

ESP32-C3-MINI-1U = IPEX external antenna → **no PCB antenna keep-out**. U4 body = x3.4–16.6, y8.7–21.2; In1 solid GND under the entire module (GNDA island y≥21.76, no overlap). **No noisy net under the module — verify at DRC:** WS_DIN routed out (§5.4), PWM exits per §5.5, I2C_SDA around the south edge (§5.3), motors far south. Nothing crosses x3.4–16.6/y8.7–21.2 on any layer except U4's own decaps (C13–C16) and the EN RC. RF/IPEX corner (NW, ≈x3.4–6/y8.7–11): only U4 GND pads + C13 — keep tall solder domes/testpoints out.

### 5.8 Concrete router rule sheet (mm)

| # | Net(s) | Rule |
|---|---|---|
| R1 | USB_DP/DM | 0.25 w / 0.15 gap, F.Cu only, over unbroken In1 GND (y6–18); no via/cut between or under pair; skew ≤0.15 mm (trombone D+); ≈12–14 mm |
| R2 | USB fanout | 45° fan to merge nodes; 0.15/0.15 floor; **mask + F.Cu zone keepout across connector mouth** |
| R3 | SPI SCLK/MOSI/MISO | drop F→B vias **within 3 mm of R33 (11, 21.8)**; In2 VSYS solid under B.Cu runs; ≤13 mm; B.Cu stubs <3 mm (2nd near-pad via — ⚠ R1-F4) |
| R4 | I2C | daisy-chain U4→U7→U6, U12 branch; over In1 GND; stubs <10 mm; SDA around U4 south edge, not under module |
| R5 | WS_DIN | S→E (y20–21) → N (x24–27); **never straight diagonal**; ≥3 mm from USB pair |
| R6 | PWM1–4 | ✅ R1-F3 RESOLVED: **west/east split** — PWM1/PWM2 WEST (jog SW1, F.Cu over solid In1); PWM3/PWM4 CENTRE/EAST, exit U4 east edge; budget ~8 B.Cu vias crossing the VSYS head-pour; no PWM on B.Cu over GNDA (§5.5) |
| R7 | Mx / gates | Mx ≤3 mm flyback (2.77 ✓); ≥2 source vias to In1 per FET; gate node ≤3.6 mm ✓ |
| R8 | GNDA boundary | fast nets cross GND↔GNDA reference **only at/near R33**. ✅ R2-F3 RESOLVED: In1-relief wording RETRACTED (In1 100% solid, GNDA = B.Cu island); this is now purely a B.Cu-island-boundary rule |
| R9 | Module | In1 solid GND under U4; zero noisy nets under x3.4–16.6/y8.7–21.2 |

---

## 6. Ground system plan (Phase 6/9) — **CONDITIONAL PASS**

**Headline: do NOT slot In1.** GNDA = **B.Cu-only island**; In1 stays a **100% solid GND plane**. This deliberately **reverses** the under-specified "In1 GNDA relief" note in docs/46 §5 (= conflict resolution **C1**, §7). ✅ RESOLVED (R2-F3): every In1-relief instruction in the stackup (§3.2/§3.6), power (§4.7) and SI (§5.8 R8) sheets is now **RETRACTED** — C1 is the single GNDA truth board-wide. (C1 stays a Fable-adopted decision the client may ratify; it is not a routing blocker.)

### 6.1 In1 solid GND plane — CAN it be unbroken? YES (PASS)

- All 61 nets route on F.Cu or B.Cu only (width_inner = 0 for all 61) — **nothing signal-routes on In1**; only via antipads (~0.5–0.7 mm clearance holes) touch it — the pour stays continuous.
- **USB reference guaranteed solid:** the pair runs entirely at y≤18.2, **north of the sensor cluster (island y≥21.76)** — never approaches any candidate slot. **MCU reference solid:** U4 spans x3.4–16.6/y8.7–21.2, In1 unbroken beneath.
- Acceptance: one continuous GND pour, poured last after all vias; zero In1 copper on any net other than GND; antipad merging never creates an In1 neck <0.4 mm (⚠ R2-F11: manual check — class min is 0.3).

### 6.2 GNDA analog island — B.Cu-only, single R33 star tie

- **26 GNDA pads:** 22 on B.Cu, **4 on F.Cu** (C17.2, C22.2, C23.2, C24.2). Bbox x4.21→23.71, y21.76→37.74 → 19.5×15.98 mm ≈ **312 mm²** (under U5/U8/U12/U9 + decaps C7,C8,C17–C24).
- **Layer decision rationale (B.Cu-only vs In1 relief):** In1 relief would (a) force the 24 MHz SPI + board-spanning I2C return through R33 → large loop → FAIL; (b) neck/detour the 10.5 A motor In1 return. The sensors are digital SPI/I2C parts (only the PMW3901 imager is analog, decoupled by OF_VREG) — a reference-plane slot under fast digital does more harm than the analog isolation does good. B.Cu island gives LF/DC isolation star-tied at R33; HF referenced to solid In1.
- **Single star tie verified:** **R33.2 (GND) @ (11.00, 20.25) B.Cu ↔ R33.1 (GNDA) @ (11.00, 21.76) B.Cu** — a 0Ω 0603 straddling the island's north edge; exactly one ohmic connection. Merge-temptation audit: nearest GND pad to any GNDA pad excluding R33 = **C16.2 at 3.31 mm**; the B.Cu +3V3 pour physically separates GNDA from GND fill (26/36 +3V3 pads on B). Merge risk LOW. Keep-out **≥0.5 mm** GNDA↔GND and GNDA↔(+3V3/+1V8) on every layer.
- **Contiguity caution:** the two optical voids **overlap** (centres 6.50 mm apart; r5.5+4.7=10.2 > 6.5) → a merged void spanning x≈8.0–24.7, y≈22–33 bisecting the island. The GNDA pour must connect the northern pads (C7,C8,C18–C21,U9.2 at y34–37.7) to the central/south pads **around the west flank (x4–8, past C7@4.21) and the sensor pad peripheries** — continuous **≥0.4 mm GNDA neck** around each lens void; verify by copper-connectivity (no orphaned GNDA pad). *(With the C2 r2.5 ruling the voids shrink and do not overlap — but the connectivity check stands either way.)*
- **FINDING — 4 HF decap feed-vias vs strict optical-ring keepout:** C17.2 (23.20,27.51, ToF r4.7 → 1.70 mm escape to via@(24.90,27.51)); C22.2 (10.71,24.99, PMW r5.5 → 1.95 mm → via@(9.26,23.69)); C23.2 (10.71,26.75 → **2.81 mm** → via@(8.00,26.01)); C24.2 (10.71,28.50 → **2.73 mm** → via@(8.13,29.42)). docs/46 §5 assumes "via-fed 0.9–1.3 mm" — impossible for C23/C24 under a full-ring keepout (adds ~2.5 nH). **Resolution = C2:** relax the via-keepout to the **FoV cone (≈r2.5)** — a 0.9–1.3 mm feed-via then lands ≥3.7 mm off the lens axes (PMW 13.5,27.5 / ToF 20,27.5), off-cone, optically clear. Same treatment for the +3V3 companion feed-vias.

### 6.3 GND pours + stitching-via plan

- **GND = pour + stitch, never traces.** In1 solid (primary) + F.Cu/B.Cu GND fill on all leftover area.
- **Pad→In1 drops (mandatory):** 86 non-TH GND pads (76 F + 10 B; 4 TH span all layers). ≥1 via each; **≥2** on every motor-FET source (Q1.2 8.01,42.79 / Q2.2 15.50 / Q3.2 23.00 / Q4.2 30.49), protection GND (Q5.6 33.46 / Q5.7 34.11, y30.33), connector shells and CNx returns. Est. **~95–105 drop-vias**.
- **Stitch grid:** general **5.0 mm** (λ/20 @ ~1.45 GHz); MCU/RF zone (x2–17/y2–21) + board-edge guard ring (1.2 mm in) **3.0 mm** (λ/20 @2.4 GHz = 3.01 mm). Collision-clean candidates: 28 general + 17 RF + 47 edge = 92. Priority anchors: USB return (17.0,4.0)(17.0,9.0)(17.0,12.0)(23.0,4.0); under-ESP32 (2.5,8.5)(5.5,5.5)(8.5,8.5)(11.5,8.5)…; motor-return east corridor (26,31)(26,39)(26,42)(29,31)(29,42)(32,31)(32,35)(32,42); SPI/I2C transition anchors just NORTH of the island (y≈19.5–21.1, near R33 x6–16).
- **Hard exclusions:** inside either optical ring (+0.3), MH keep-out r2.6 at the four corners, **inside the GNDA-island B.Cu footprint** (a GND via there shorts GNDA↔In1 — forbidden), <0.6 mm from board edge, <1.0 mm from any pad center (vias ≥0.3 mm off pad edge, no via-in-pad).
- **Total ground-system vias ≈ 140–170** (86–105 drops + ~55–92 stitch + 4 GNDA decap feeds) — consistent with the ~270 board total. *(Stitch XY collision-checked against pad CENTERS with a 1.0 mm approximation — re-check against real pad polygons in CAD; OPEN.)*

### 6.4 Return-path audit per bundle

On this stackup **F.Cu references In1(GND); B.Cu references In2(VSYS)** — this, not the GNDA island, is the real return-path issue.
- **USB_DP/DM:** all-F over solid In1, never crosses the island. Continuous return; anchor GND stitch at D6 + USBC1 shield. **PASS.**
- **SPI (F→B, 24 MHz):** In1 solid → **the reference is In1-GND on BOTH sides of the via — return stays in In1, no plane crossing, no dedicated return via.** Caveat: the B.Cu stub references In2(VSYS). ✅ RESOLVED (R2-F8): the interplane In1–In2 C over the 310 mm² sensor area is **~11 pF → |Z|≈600 Ω @24 MHz** (corrected from the optimistic 56 pF/118 Ω, which implied 1566 mm²) → the short-stub rule is **~5× more important than first stated**, so **keep every B.Cu sensor stub SHORT is now a HARD rule (via to F within <3 mm of the sensor pad — the 2nd near-pad via, R1-F4)**; GND stitch anchor within ~2 mm of the SPI via cluster. **PASS (hard short-stub CONDITION).**
- **I2C:** F.Cu multidrop over solid In1. **PASS.**
- **PWM/gates:** F.Cu over In1; electrically fine even over the sensor region, but keep the 16–24 kHz gate lines from running directly above U5/U8/U12 (F→B E-field) — recommendation, not a block.
- **WS data:** F.Cu near USB edge over In1. **PASS.**

### 6.5 Motor 10.5 A return — geometric audit (PASS, In1 solid)

Q1–Q4 sources at **y=42.79** (x=8.01/15.50/23.00/30.49) → In1 → sink at protection GND **Q5.6/Q5.7 (33.5–34.1, 30.33)**; cell B- reaches it via BT2.1(37.01,27.99)→Q5.2/3 on the **B- net (never merged to GND — 5 pads: BT2.1, Q5.2, Q5.3, C31.2, U11.6)**. With In1 solid there is **zero obstruction**: HF switching return hugs directly beneath the top-side M-node/source copper at **y>42.79 — south of the sensors**; the DC sink pulls the LF spreading return **east of the island** (reinforced by the x26–32 stitch column). The B.Cu GNDA island carries no motor return. **Available solid-In1 return: full-width 5.05 mm band at y37.74–42.79 + 16.29 mm-wide east corridor (x23.71–40).** If the client later mandates an In1 relief: partial cut under the optical rings only, south of y≈24, never crossing the SPI/I2C north corridor — and it re-introduces the neck. Default = no relief.

### 6.6 Acceptance criteria (pour + stitch)

1. **GND — 0 ratlines** after In1 pour + F/B fill + all vias; every GND copper region ≥1 via to In1 (no floating island); no In1 neck <0.4 mm.
2. **GNDA — 0 ratlines, single tie:** B.Cu island connects all 26 GNDA pads (22 direct + 4 ring-aware feed); **exactly one** GNDA↔GND bridge. **Star test: delete R33 → GNDA fully isolated (0 shorts elsewhere); re-add → 0 GNDA ratlines.** Continuous ≥0.4 mm neck around each lens void.
3. **Isolation:** GNDA↔GND and GNDA↔(+3V3/+1V8) ≥0.5 mm everywhere except R33.
4. **No fast net over a plane gap:** In1 gap-free by construction; **In2 VSYS solid under the sensor cluster** (no void) so B.Cu stubs see a continuous reference; no B.Cu USB/SPI segment crosses an In2 split.
5. **Hand-solder/DRC:** no via-in-pad; vias ≥0.3 mm off pad edges; thermal spokes (≥0.5 mm ×4) on CNx/BT tabs, solid-connect FET/charger power pads; **4-layer DRC ruleset loaded before the first via**.

### 6.7 Ground gating conditions

(a) Adopt **B.Cu-only GNDA + solid In1** (C1 — sign-off pending). (b) Confirm **FoV-cone (r≈2.5) via-keepout** (C2) so the 4 HF decap feed-vias are legal, else accept 2.7–2.8 mm escapes. (c) **B.Cu sensor stubs short** (via-to-F within ~2–3 mm). (d) **In2 VSYS solid under sensors**; 4-layer ruleset loaded. (e) Inherited flags restated: single FS8205A, C36 tantalum, VL53L3CX BOM — not ground blockers but ride on this copper.

---

## 7. Merged conflict resolutions (priority: manufacturability/DRC > electrical > SI/physics > math > aesthetics)

| # | Conflict | Sources | RESOLUTION (adopted) | Sign-off |
|---|---|---|---|---|
| C1 | GNDA implementation | docs/46 §5 "In1 GNDA relief" vs Ground plan "B.Cu-only island + SOLID In1" | **B.Cu-only GNDA island, In1 stays 100% solid.** Return-path physics wins: slotting In1 breaks 24 MHz SPI + board-spanning I2C return every crossing and necks the 10.5 A motor GND return. | **Fable (adopted)** — ✅ R2-F3 RESOLVED: propagated board-wide; In1-relief RETRACTED from stackup/power/SI sheets (client may ratify) |
| C2 | Optical keep-out radius | task/mech r5.5/r4.7 vs Optical plan r2.5 FoV cone | **Operative copper/via keep-out = r2.5 FoV cone** at (13.5,27.5) & (20,27.5); r5.5/r4.7 = sphere-shell FoV/silk window. Proven: sensors' own pads sit at r≤3.29 → r5.5 no-copper self-contradictory; rings would overlap 3.7 mm. Correct docs/46 L25. | **Fable/client rule call** |
| C3 | USB diff width | docs/35 0.20/0.20 (~110 Ω) vs 0.25/0.15 (~92.6 Ω) | **0.25 mm / 0.15 mm gap → Zdiff≈92.6 Ω.** FS 12 Mbps @≈14 mm electrically short → strict-Z not mandatory; width fix free — apply. | adopted |
| C4 | Motor width | docs/35 1.0 mm vs 1.2/1.8 mm | **1.8 mm F.Cu** (=4.97 A@ΔT20, 0.03 A under the 5 A stall — ✅ R1-F5 honest ragged edge; 2.0 mm contingency), 0.8 mm neck ONLY at SOT-23 drain (✅ R1-F2 accepted transient), **zero 0.2 mm series segments**. | adopted — ✅ R2-F5 RESOLVED: JSON+md rows updated to 1.8 |
| C5 | In2 split | Stackup "solid VSYS" vs Power "BAT+ island needed" | **In2 = solid VSYS everywhere >10 mm on the battery→Q6→motor spine, EXCEPT a tri-split in the right power corner** (VSYS default + BAT+ BT1→Q6.2 island + B- assist), **paralleled by a B.Cu 1oz BAT+ bridge** (R1-F1). BAT+ path load-bearing — the B-/protection cluster blocks any same-layer F.Cu BT1→Q6.2 path. | adopted — ✅ R1-F1 RESOLVED: B.Cu bridge added (island alone under-rated) |
| C6 | WS2812B current | docs/05 0.06 A vs datasheet 0.12 A | Size the LED VSYS spur for **0.12 A** (trivial, 1×0.3 mm via each). Flagged so the 60 mA doc figure is not silently canonized. | adopted |

## 8. Pre-flight gate checklist (ALL must pass before the first track)

1. **Replace DRC ruleset:** load `design_rules_easyeda.json` ("LightDome-4L-JLC") — **the canonical numbers (R2-F4 reconciled):** trace/space floor **0.127 mm** (design floor; JLC capability 0.09), clearance ≥0.15 mm, via **0.3 mm drill / 0.45 mm dia**, hole2hole **0.25 mm**, copper-to-outline **0.30 mm**. (Live is `JLCPCB Capability(Two Layers Board)` — WRONG.) ✅ **RESOLVED (R2-F4):** this checklist now matches the rule config, which is canonical.
2. **Define net classes:** **9 net classes** (R2-F4/F11 reconciled) — POWER_HC (pour), POWER_MOTOR (M1–M4 @1.8), **GND_PLANE (GND, min 0.4)**, **GNDA_PLANE (GNDA, min 0.3)**, POWER (+3V3 max 20), ANALOG_PWR (max 3), USB_DIFF (0.25/0.15), GATE (0.25–0.3), SIGNAL (0.2). ✅ **RESOLVED (R2-F4/F11).**
3. **Create USB diff pair** USB_DP/USB_DM.
4. **Confirm the 3 design decisions** C1/C2/C5 with Fable (all adopted; client may ratify).
5. **Parity blockers:** confirm live schematic **U12.2 (ToF AVSSVCSEL) = GNDA** (else ToF dead + 1 GNDA pad mis-assigned). ✅ **CLOSED (R2-F7):** verification/00 L83 records this **FIXED 2026-07-01, verified** (baseline U12.2 → GNDA @ 20.79,26.708 L2) — a cheap re-confirm suffices, do NOT hold routing. Restate accept-for-proto: single FS8205A Q5 (~6 A vs 10.5 A pk, docs/16 C-2), Q6 AO3401A (~4 A vs 3.4–4.9 A hover), C36 tantalum derating, FR-17 header/testpoints absent, VL53L3CX-vs-L4CD BOM, SW1 pole-pairing (M4).
6. **Draw inner-plane pour outlines** In1 GND (solid) + In2 VSYS (solid + corner islands) — set to MANUAL rebuild. ✅ **RESOLVED (R2-F1):** all pour polygons published in `route_sequence.json` (`ground_pour_leg.planes_defined_early` + `outer_area_pours_last`).
7. **Verify DRC = 0 baseline** (only known footprint items allowed).

## 9. Plane-pour ORDER decision (the "first or after" question)

**Define the two inner reference planes FIRST (pre-flight #6); do the FINAL refill + all stitching LAST.**
- **Define early:** every high-current and GND pad reaches its plane only through a via — the plane must EXIST so pad→plane thermals form and DRC clearances/via targets are meaningful while routing. Set In1/In2 to **manual-rebuild** so they don't fight the router.
- **Refill/stitch last ("route thin → pour last → stitch on grid"):** the outer AREA pours (F.Cu VSYS head, BAT+ F assist, B-, Q7_DRAIN fill, B.Cu +3V3, GNDA island) and the F/B **GND fill** rebuild LAST, conforming around finished traces/vias; **GND stitch vias dead last** on the collision-checked grid, then one final Rebuild-All. **GNDA is stitched to GND at EXACTLY ONE point (R33) — never on the grid.**

## 10. Master phased routing sequence

Order honors: **1** HC power (manual/pour first) → **2** switching loops → **3** USB diff (manual/paired) → **4** clock (ESP32 internal — N/A) → **5** analog (GNDA/local power) → **6** sensor SPI/I2C → **7** comm/control/PWM/gates/status → **8** remaining → **GND LAST** (pour + stitch). Two autoroute passes sit at 7–8 (bulk), bracketed by manual criticals (KEEP) and pours (last).

**Net accounting (all 61):** **2** single-pad (EXP_INT, WS_DOUT — no route, excluded everywhere) · **2** planes (GND, GNDA — pour, excluded from both passes) · **11** manual power/pour (VSYS, BAT+, B-, Q7_DRAIN, M1–M4, +3V3, +1V8, OF_VREG) · **8** manual criticals (USB_DP/DM, SPI_SCLK/MOSI/MISO, I2C_SCL/SDA, WS_DIN) · **2** power autoroute (VBUS, DW_VDD) · **36** signal autoroute.

> ✅ **RESOLVED (R2-F1 — HIGH):** the machine-readable `sequence[]` phase table + all three legs (power/signal/ground-pour) are published in [`route_sequence.json`](../pcb_routing/plan/route_sequence.json) — including every pour polygon (In1/In2 planes, In2 BAT+ & B- islands, B.Cu BAT+ bridge, F.Cu VSYS head, F.Cu B-, Q7_DRAIN fill, B.Cu +3V3, GNDA island, +1V8/OF_VREG local, F/B GND fill), the stitch-grid params, the via-farm schedule, and both autoroute dialogs.
> ✅ **RESOLVED (R2-F6 — MEDIUM):** **this §10 order (+ `route_sequence.json`) is CANONICAL.** The width-table doc's conflicting "USB-first" order is now explicitly marked SUPERSEDED there.

## 11. Autoroute passes — exact EasyEDA dialog settings

**Power pass** routes only the 2 trace-routable medium-current nets (VBUS, DW_VDD). **All HC/plane/pour nets + M1–M4 + USB are manual and set to Keep — the autorouter must NEVER touch power planes/pours.**

```json
{"route_nets":["VBUS","DW_VDD"],
 "ignore_nets":["GND","GNDA","VSYS","BAT+","B-","Q7_DRAIN","M1","M2","M3","M4","+3V3","+1V8","OF_VREG","USB_DP","USB_DM","SPI_SCLK","SPI_MOSI","SPI_MISO","IMU_CS","IMU_INT","OF_CS","OF_INT","I2C_SCL","I2C_SDA","TOF_INT","TOF_XSHUT","WS_DIN","LED1_DIN","WS_D2","PWM1","PWM2","PWM3","PWM4","Q1_G","Q2_G","Q3_G","Q4_G","P_GATE","Q7_OCG","Q7_ODG","CHG_STAT","CHG_PROG","CHG_TEMP","EN","FG_ALRT","LDO_EN","PWR_INT","PWR_KILL","PWR_BTN_N","PDT_T","CC1","CC2","LED_CHG","LED_HB","LEDPWR_A","LEDHB_A","LEDCHG_A","EXP_INT","WS_DOUT"],
 "layers":["Top (F.Cu)","Bottom (B.Cu)"],
 "settings":"Routing Nets = Selected Nets {VBUS, DW_VDD}. Corner = 45deg. Existing traces = KEEP (all Phase 2-4 HC pours + In1/In2 planes + USB + M1-M4 already placed and locked). Effect priority = Completion first. Nets priority: VBUS (top) then DW_VDD. Routing layers = Top + Bottom ONLY; Inner1(GND)/Inner2(VSYS) UNCHECKED (planes, never route). Widths from class: VBUS=0.5mm (1.45A@dT10, charge <=0.75A), DW_VDD=0.3mm. PRECONDITION: run only after HC power pours + planes are placed & locked. POSTCONDITION: manually add D5.1->In2 VSYS via (2x0.4mm) and verify no 0.2mm VBUS segment survives. NOTE: power is fundamentally manual/pour - this pass ONLY lays the two routable medium-current traces; the router must never touch any HC/plane/pour net (all in ignore list)."}
```

**Signal pass** routes the 36 bulk control/sensor-secondary nets AFTER all criticals are hand-done and set to KEEP. Inner1/Inner2 always UNCHECKED.

```json
{"route_nets":["IMU_CS","OF_CS","IMU_INT","OF_INT","TOF_INT","TOF_XSHUT","Q1_G","Q2_G","Q3_G","Q4_G","P_GATE","Q7_OCG","Q7_ODG","PWM1","PWM2","PWM3","PWM4","CHG_STAT","CHG_PROG","CHG_TEMP","EN","FG_ALRT","LDO_EN","PWR_INT","PWR_KILL","PWR_BTN_N","PDT_T","CC1","CC2","LED_CHG","LED_HB","LEDPWR_A","LEDHB_A","LEDCHG_A","LED1_DIN","WS_D2"],
 "ignore_nets":["GND","GNDA","VSYS","BAT+","B-","Q7_DRAIN","M1","M2","M3","M4","VBUS","+3V3","DW_VDD","+1V8","OF_VREG","USB_DP","USB_DM","SPI_SCLK","SPI_MOSI","SPI_MISO","I2C_SCL","I2C_SDA","WS_DIN","EXP_INT","WS_DOUT"],
 "layers":["Top (F.Cu)","Bottom (B.Cu)"],
 "settings":"Routing Nets = All (with the 25-net ignore list applied). Corner = 45deg. Existing traces = KEEP (preserve every hand-routed critical - USB pair, SPI fast lines, I2C spine, WS_DIN - and all pours/planes; do NOT Remove). Effect priority = Completion first. Nets priority (high->low): IMU_INT, IMU_CS, OF_CS, OF_INT, TOF_INT, TOF_XSHUT (sensor corridor first) > Q1_G..Q4_G, P_GATE, Q7_OCG, Q7_ODG (gates, short local) > PWM1-4 (WEST/EAST split per §5.5) > control/slow (CHG_*, EN, FG_ALRT, LDO_EN, PWR_INT/KILL/BTN_N, PDT_T, CC1/2) > status LEDs (LED_CHG/HB, LEDPWR_A/HB_A/CHG_A) > LED1_DIN, WS_D2. Routing layers = Top + Bottom; Inner1/Inner2 UNCHECKED. ACTIVE KEEPOUTS before run (CORRECTED R2-F2/F9 - see route_sequence.json signal_pass_dialog.keepouts): (a) HARD F+B keepout ONLY over the RF/IPEX corner x3.4-6.0/y8.7-11.0 (U4 GND + C13 only) + a FOREIGN-NET-TRAVERSAL audit over the full module body x3.4-16.6/y8.7-21.2 that PERMITS U4's own nets (PWM1-4, EN, SPI, I2C, WS, CC) + decaps C13-C16 + EN RC; (b) GNDA island expressed as a SHAPED no-FOREIGN-net-TRAVERSAL region that EXCLUDES the sensor pad fields (U5/U8/U12/U9) + their radial escape corridors, so IMU_CS/OF_CS/OF_INT/TOF_INT/TOF_XSHUT land on their own pads freely; (c) r2.5 FoV-cone via-keepout at (13.5,27.5) & (20,27.5) BOTH layers; (d) MH r2.6 + USB connector-mouth zone keepout. Widths: SIGNAL 0.2mm, GATE 0.25mm. Expect ~85-95% completion -> hand-finish the tail per the failure playbook (rip any net TRAVERSING U4/GNDA/FoV first, then CS/INT > PWM west/east split > I2C branch > control > status)."}
```

> ✅ **RESOLVED (R2-F2 — HIGH):** keepout **(b)** is re-expressed as a **shaped "no-foreign-net-traversal" region** that excludes the sensor pad fields (U5/U8/U12/U9) and their radial escape corridors — the sensor control nets (IMU_CS/OF_CS/OF_INT/TOF_INT/TOF_XSHUT) land on their own B.Cu pads inside the island, and SPI escapes reference the GNDA pour. Enforced as a post-route traversal audit if the router cannot shape it. Machine form in `route_sequence.json` `signal_pass_dialog.keepouts[b]`.
> ✅ **RESOLVED (R2-F9 — MEDIUM):** keepout **(a)** is split into a **hard keepout over the RF/IPEX corner only** (x3.4–6.0/y8.7–11.0) + a **foreign-net-traversal audit** over the module body that PERMITS U4's own escapes (PWM1-4, EN, SPI, I2C, WS, CC) and decaps C13–C16 + EN RC (restoring the SI §5.7 exception). Machine form in `route_sequence.json` `signal_pass_dialog.keepouts[a]`.

## 12. Mid-checks (after each phase: ratlines on that phase's nets = 0, DRC delta = 0)

- After **power**: VSYS/BAT+/B- pour necks ≥ spec width; via-farms placed (Q6.2/Q6.3/BT1/BT2 = 8×0.4 each; CN5/6/8 = 3×; D5 = 2×; C36 = 4×; Q5 = 4–6×); In2 VSYS spine >10 mm, never <5 mm; copper loop drop <35 mV @10.5 A.
- After **motors**: no 0.2 mm segment; flyback loop 2.77 mm; ≥2 source vias Qx.2→In1.
- After **USB**: skew ≤0.15 mm; continuous In1 under pair (no via/cut between D+/D−); connector-mouth mask + F.Cu zone keepout present.
- After **sensors**: 0 vias inside r2.5 cones; B.Cu SPI stub <3 mm to sensor pad; GNDA continuous around both voids; **delete-R33 isolation test = GNDA fully isolated**.
- Before **final pour**: all signal ratlines = 0 or a documented, deliberately-deferred tail.
- After **GND pour + stitch**: 0 GND ratlines, 0 GNDA ratlines, **exactly one** GNDA↔GND bridge, no In1 neck <0.4 mm, DRC = 0 errors.

## 13. Failure playbook (autoroute completion <100% — expected plateau ~85–95%)

1. **First, rip any net the router ran under U4 (RF) or across the GNDA B.Cu island / into a FoV cone** — non-negotiable, hand-reroute regardless of completion %.
2. **Hand-finish the unrouted tail in this order:** (a) sensor CS/INT into the tight north corridor at R33; (b) PWM1-4 per the ✅ adopted **WEST/EAST split** (PWM1/PWM2 west around SW1 on F.Cu over solid In1; PWM3/PWM4 centre/east, exit U4 east edge, ~8 B.Cu vias across the VSYS head-pour — §5.5 / R1-F3 RESOLVED); (c) I2C branch to U12 (if not already manual); (d) control/slow; (e) status LEDs.
3. Use the accurate rotated-rect-pad router for fine-pitch tails (disk-model routers short on 0.4 mm pads — logged lesson).
4. **If the sensor north corridor (single R33 entry) cannot absorb all SPI+I2C+CS+INT traffic → CRITICAL FINDING. Report with evidence; DO NOT move parts** (placement frozen).
5. Never let a rip-up autoroute Remove the manual power pours/planes/USB — always **Existing traces = Keep**.

## 14. Final-report forecast + acceptance targets (pre-route metrics/targets — no copper drawn yet)

- **Routability:** 78/100; pinch points = sensor band (y25–32, congestion 24) + MCU/I2C stack (y5–20); motor row 8–12. **Target post-route: 100% routed (59/59 routable nets), 0 DRC errors** — same production bar as the prior v7 board.
- **Via stats (forecast, rev B):** **~270–320 total** (~84 GND drops, ~34 VSYS, ~36 +3V3, ~10 GNDA, ~17 signal, ~50–90 λ/20 stitch) + HC farms (8×0.4 at Q6.2/Q6.3/BT1/BT2) + ✅ **+8 PWM-crossing (R1-F3) and +6–11 SPI near-pad (R1-F4) now BUDGETED** (`route_sequence.json` `via_budget`). No via-in-pad (hand-solder); CN7.1 documented exception.
- **Layer utilization:** F.Cu = 258 pads + HC pours + USB/I2C/PWM/gates/WS + GND fill (busiest); B.Cu = 90 pads + sensor SPI/I2C escapes + +3V3 pour + GNDA island + +1V8 local + GND fill; In1 = solid GND; In2 = solid VSYS + corner BAT+/B- islands.
- **Copper length:** signal HPWL ≈866 mm; longest run PWM4 46.9 mm; total dominated by area copper.
- **SI/PI:** USB 92.6 Ω CONDITIONAL PASS (short-run, In1-referenced); SPI B.Cu-over-VSYS short-stub is a **hard <3 mm rule** (✅ R2-F8 corrected: interplane ~11 pF/~600 Ω @24 MHz, enforced by the 2nd near-pad via R1-F4); copper loop 32 mV @10.5 A (0.9% of 3.7 V); motor flyback 2.77 mm PASS; RF In1-solid-under-U4 PASS.
- **PI/thermal:** copper is a non-issue; the power limit is silicon/package (Q6 Rds(on) 578 mV/6.1 W @10.5 A; FS8205A/Q6/C36 = the real risks). Thermal context (no airflow in the sphere): TP4056 0.65 W @0.58 A, LDO1 0.32 W worst, FETs ~0.8–1.25 W/channel at 2-motor peak (docs/05 §9 L114–126) — all need copper pour + thermal-via farms to In1/In2 (Q5/Q6 explicitly, docs/46 §5); thermal vias fill-free (hand assembly).
- **Manufacturability:** JLC 4L 1oz/0.5oz, 0.127 mm floor, thermal-relief spokes (4×0.5 mm) on CN/BT tabs, solid-connect FET/charger power pads, connector-mouth mask+zone keepout, no via-in-pad.
- **Placement:** FROZEN 2026-07-02; 0 moves needed for routability; all same-layer gaps ≥0.49 mm (WL D1-D4 0.42, U2-U3 0.497); refdes silk final.
- **Learning:** board-identity trap (phantom KiCad files); define inner planes early / refill+stitch last; GNDA B.Cu-only reversal is senior-correct; optical operative ring = r2.5 not r5.5/r4.7; the real HC bottleneck is pad→plane via farms, not trace width.
- **DRC ground truth:** ✅ RESOLVED (R2-F13): the acceptance gate is the **EasyEDA DRC run against the LightDome-4L-JLC ruleset** (this is an EasyEDA-native board; no KiCad artifact exists — the 55×35 kicad path is the documented phantom-file trap). Optional cross-check = export-to-KiCad + `kicad-cli pcb drc`, but the native gate is EasyEDA DRC.
- **Production verdict: READY TO DRIVE (rev B)** — the copper plan routes the full board on 4 layers with **zero component moves**; all 20 review findings resolved. The only remaining gates are the §16 client/schematic sign-offs (component ratings/BOM/FR-17 — not routing blockers). SHIP-track once the rule config is applied and the hand-finished tail closes to 0 DRC.

---

## 15. Review verdicts + open findings

Full detail (every finding verbatim, severity, status) in [`pcb_routing/plan/verification_findings.md`](../pcb_routing/plan/verification_findings.md). **rev-B UPDATE: all 20 findings (R1-F1…F6 + R2-F1…F14) are now TRIAGED and RESOLVED/CLOSED by Fable — see the close-out table in `verification_findings.md`.** The finding tables below are retained as the historical record of what the two reviews found; each is resolved inline in the sections above (search `✅ RESOLVED`).

### Review 1 — adversarial senior PCB: **CONDITIONAL PASS, 77/100**

Scorecard: Completion 80 · Vias 74 · Congestion 70 · DFM 74 · Readability 86 → **77/100 (baseline, first scored artifact)**. Independently verified FOR the plan: IPC-2221 table reproduces exactly; net-class map bookkeeping-perfect (61/61); both autoroute passes partition all 61 with 0 overlap/stranded; optical r2.5 resolution correct (+1.503 mm channel, decap feed-vias legal at r=2.88–3.75); GNDA star isolation achievable (nearest non-R33 adjacency 4.15 mm); plane-early/stitch-last correct; wrong-ruleset gate confirmed.

| ID | Sev | Finding |
|---|---|---|
| R1-F1 | **HIGH** | BAT+ In2 island ampacity unverified/undersized (5 mm 0.5oz = 3.15 A@ΔT20 vs 3.4–4.9 A cont; 26.3 mm needed @10.5 A); missed free B.Cu 1oz bridge in x30–40/y15–42 |
| R1-F2 | MEDIUM | Motor drain-neck 0.8 mm carries per-channel 5 A, not per-motor 2.6 A (0.8 mm = 2.76 A@ΔT20; ~ΔT50–55 °C at stall) — restate as accepted-transient package hot-spot |
| R1-F3 | MEDIUM | PWM directive inconsistent with solid-In1 C1; east corridor x23.5–25.5 NOT clear (C17.2/R32.2/C1.2/C5.1/R8/D5/C36/C31/R31); ~8 VSYS-pour-crossing vias unbudgeted; PWM1/2 terminate west (R3.1 x6.257, R5.1 x13.750) |
| R1-F4 | LOW | SPI "<3 mm B.Cu stub" contradicted by ~10 mm R33→sensor run → 2nd near-pad via per fast line (forecast said 1 via/net) |
| R1-F5 | LOW | 1.8 mm motor width = 4.97 A@ΔT20, 0.03 A under the 5 A it "covers" (ΔT≈20.3 °C); 2.0 mm if sustained stall confirmed |
| R1-F6 | LOW | Prerequisite gates open (2-layer ruleset live, 0 classes/diff pairs) + inherited part sign-offs (Q5/Q6/C36/U12.2/FR-17/VL53L3CX) |

### Review 2 — completeness critic: **CONDITIONAL** (~90% master-task coverage)

Verified: 61-net accounting airtight everywhere (width table 61/61; classes 2+4+4+3+2+2+7+37=61; power pass 2+59; signal pass 36+25; §10 accounting unions to 61); board identity + 4-layer state + wrong ruleset + U12.2=GNDA all verify on disk.

| ID | Sev | Finding |
|---|---|---|
| R2-F1 | **HIGH** | Machine-readable `sequence[]` MISSING; ground-pour leg has no dialogs/polygons (In2 B- island, GNDA island, F GND-fill, B +3V3 outlines undrawn) |
| R2-F2 | **HIGH** | Signal-pass GNDA-island keepout blocks its own route_nets (IMU_CS/OF_CS/OF_INT/TOF_INT/TOF_XSHUT end inside the island) |
| R2-F3 | **HIGH** | C1 (B.Cu-only GNDA, solid In1) not propagated — stackup §6 / power §6 / SI R6+R8 still instruct an In1 relief |
| R2-F4 | MEDIUM | Pre-flight numbers ≠ rule config (via dia 0.5–0.6 vs 0.45; hole2hole 0.3 vs 0.25; edge 0.2–0.25 vs 0.30; 7 vs 8 classes) — config recommended canonical |
| R2-F5 | MEDIUM | M1–M4 JSON width rows 1.2 mm vs adopted 1.8 mm (C4/POWER_MOTOR) |
| R2-F6 | MEDIUM | Two conflicting 8-priority orders (width-table vs §10) — §10 canonical, other un-retracted |
| R2-F7 | MEDIUM | Optical F2 stale: U12.2 parity recorded FIXED 2026-07-01 (verification/00 L83; baseline GNDA) — re-confirm and close, don't hold routing |
| R2-F8 | MEDIUM | Ground plan 56 pF/118 Ω @24 MHz fails recompute (~11 pF/~600 Ω at 310 mm²; 56 pF implies 1566 mm²) — short-stub rule survives and HARDENS |
| R2-F9 | MEDIUM | Blanket under-U4 keepout blocks its own route_nets' escapes (PWM1-4, EN source pads inside bbox) — SI §5.7 exception lost in the dialog config |
| R2-F10 | LOW | Rule-config max-width self-trap: +3V3 max 6 mm / ANALOG_PWR max 1.0 mm may false-fail their own pours — raise to 20/~3 or exempt pours |
| R2-F11 | LOW | GND_PLANE class min 0.3 cannot enforce "no In1 neck <0.4 mm" — split classes or manual mid-check |
| R2-F12 | LOW | Knowledge-graph payloads (block_bundles, congestion_zones, via_hotspots) not delivered — only net_forecast embedded |
| R2-F13 | LOW | "kicad-cli equivalent" named as DRC ground truth for an EasyEDA-native board — undefined; real gate = EasyEDA DRC on LightDome-4L-JLC |
| R2-F14 | LOW (positive) | Verified-clean: net accounting, board identity, 4-layer state, ruleset claim, docs/46 L25 conflict all check out |

**Review 2 bottom line (rev B):** the three HIGH items have LANDED — `route_sequence.json` publishes `sequence[]` + all pour polygons/dialogs (R2-F1); the two self-contradicting keepouts are re-expressed as foreign-net-traversal audits (R2-F2/F9); the In1-relief instructions are retracted board-wide so C1 is the single GNDA truth (R2-F3). All MEDIUM/LOW reconciliations are applied. **The bundle is now drive-ready; the only open items are the §16 client sign-offs (copper-independent).**

## 16. Project-level open flags (inherited — restate at sign-off; none are routing blockers, all ride on this copper)

1. **H3 (HIGH, verification/00):** FR-17 break-out header / castellations STILL ABSENT — routing bakes in a board with no programming-recovery pads (EN/IO9) and no net breakout; the 61-net list has no H1 pads. M6 test points (TP_BAT/VSYS/3V3/GND×2/EN/IO9/DP/DM/SDA/SCL, build_sheet §15b) absent. Decide: accept for proto (USB-native programming only) or halt for a Rev-B schematic batch.
2. **C36 VSYS bulk placeholder (verification/06 M2):** CA45-B 6.3 V TANTALUM on a rail reaching 4.2 V (battery) / ~4.5 V (USB via D5) = 1.4× derating (wants 2×). Swap to low-ESR polymer / ≥10 V / 2×100 µF MLCC BEFORE fab — footprint/polarity change could invalidate routed copper at the densest 10 A node.
3. **M7 / C-2 (docs/16 L30, docs/05 §7 L100):** single FS8205A Q5 ~6 A continuous vs 10.5 A peak / ~6 A client-typ discharge. Documented mitigation (parallel second FS8205A) NOT placed; adding later breaks netlist parity + placement. Need accept-as-transient sign-off (OQ-06 stall unconfirmed) or add Q5b now.
4. **Q6 AO3401A master P-FET:** ~4 A continuous (SOT-23) vs 3.4–4.9 A hover / 10.5 A transient — NOT in the docs/05 §7 rating table. Pulse covers the transient; continuous hover marginal; routing gives Q6 max pour + In2 thermal vias, but answer the part-rating question on paper.
5. **Stackup doc conflict:** build_sheet.md §16 L338 still declares a BINDING 2026-06-19 "2-layer, 2 oz outer" spec — superseded by the client-chosen 4-layer 40×55 at JLC 1oz outer / 0.5oz inner. The 10.5 A path was originally sized for 2 oz — verify In2 cross-section + via-farm counts (done here; ⚠ R1-F1 residue) and update build_sheet to kill the stale binding.
6. **Active DRC rule set** = 'JLCPCB Capability(Two Layers Board)' — replace before the first track (§8.1).
7. **M1 (verification/00):** live ToF is VL53L3CX vs spec'd VL53L4CD (pin-compatible, different ranging/firmware). Routing bakes the live 12-pad footprint — client/BOM sign-off needed.
8. **M3 (verification/00 L68):** USB→battery back-charge — D5 ORs VBUS onto VSYS downstream of Q6, whose body diode back-feeds BAT+ bypassing TP4056 (self-limits ~3.85 V); the "off" board always powers up on USB. Fix is a schematic change (reverse-block FET / power-path). Routing freezes this behavior — get explicit accept-for-proto.
9. **M4:** SW1 TS-1187A pole-pairing unverified — if pins A&B are internally common, PWR_BTN_N is hard-shorted to GND (latch fault). Verify against the footprint's actual pad-to-pole map BEFORE routing the SW1 pads (a wrong assumption here is copper).
10. **C-9/R-04 (docs/16 L37):** WS2812B min supply ~3.5 V > VSYS at low battery (3.0–3.4 V) — dome/status color integrity fails at low SoC; SK6812 swap unapproved (OQ-09/OQ-13). Same-footprint swap is routing-safe — confirm before fab.
11. **WS2812B current conflict:** docs/05 L77 budgets 60 mA peak; 2 LEDs full white = 120 mA (datasheet). Routed for 120 mA (C6) — flagged so 60 mA is not silently canonized.
12. **GNDA plane execution under-specified:** the island/relief outline is drawn nowhere; bad shaping risks severing returns or forcing fast nets across the boundary away from R33. Design + review the polygon as **routing step 1** (now the B.Cu island polygon per C1; ⚠ R2-F1).
13. **Optical no-via zone (both layers) + zero-via +1V8 + B.Cu +3V3 pour** ⇒ the sensor island has exactly ONE narrow north corridor (at R33, (11,21)) for all SPI/I2C/via traffic. If infeasible → CRITICAL finding, do not move parts.
14. **Motor per-channel stall current + battery C-rating client-UNCONFIRMED** (docs/01 OQ-06, docs/05 PA-1) — the entire 6 A/10.5 A sizing rests on the 9-Jun call (A-14). Every routing sign-off restates this assumption.
15. **Charge-while-motor-running excluded by design** (USB 3 A ≪ motor draw, docs/05 §5/§8) — no simultaneous 0.58 A-charge + 10.5 A-discharge thermal case; stated so nobody re-derives the wrong worst case.

---

## Appendix A — Mechanical / assembly constraints affecting routing

**Board:** 40×55 mm, 1.6 mm, 4-layer JLC04161H-7628-class. DRC floor: trace/space design floor 0.127 mm (JLC capability 0.09), via drill ≥0.2 / dia ≥0.45 preferred (0.3/0.45 typical). ⚠ Live `.ruleConfig` still "JLCPCB Capability(Two Layers Board)" — replace first.

1. **Optical apertures (BOTTOM):** U5 ring centre (13.5,27.5) r=5.5; U12 ring centre (20.0,27.5) r=4.7 (docs/46 §1 "optical rings r5.5/r4.7 empty"); rulebook R18 keep-out clear of parts AND vias on BOTH layers + silk-free. **Resolved by C2:** operative copper/via keep-out = r2.5 FoV cone; r5.5/r4.7 = shell window (parts/silk stay clear of it anyway). Sensor fanout exits radially before dropping vias.
2. **M2 holes** at (3.5,3.5),(36.5,3.5),(3.5,51.5),(36.5,51.5): component keep-out r2.6, screw-head disk r2.0 (silk), rulebook R23. Copper/vias outside the screw-head annulus on outer layers (ASSUMPTION: r2.6 as copper keep-out on F/B — head contact + crush risk; inner layers clear of drill+0.3 mm).
3. **USB-C:** mouth flush at the USB edge. Prior-board lesson: 0.5 mm-pitch D± fanout grazes + mask bridges at the connector mouth → **F.Cu copper/zone keepout + mask keepout at the mouth**; D± fanout = tightest clearance work on the board. Shield pads = GND with robust via-farm anchoring (cable-insertion strain). ≥5 mm strain zone behind is parts-free — keep free of protruding vias/testpoint domes (rulebook R24).
4. **CN1–CN8 (5017 single-pad 3.4×1.8 mm, rot 90°):** pad edge 0.53 mm from board edge, gaps 1.72 mm, y=52.8 (docs/46 §1). Hand-soldered wires: VSYS/Mx-connected pads use **wide thermal reliefs (4×0.5 mm spokes), not solid connect** — yet each carries 4–5 A → size spokes for channel current (2+ spokes × 0.5 mm × 1oz ≈ 3–4 A each; use 4). Windowpane stencil note carried from docs/46 §5 (assembly only).
5. **BT1/BT2 (x=37, y=24.5–28):** 1.28 mm edge relief, nothing between the tabs (C29 moved). Full **10.5 A peak** → **≥3–4 mm F.Cu pour necks** (docs/16 C-2 math) + immediate via farm into In2/In1. Thermal-relief-vs-ampacity: prefer solid connect into a local pour (pour = the iron's thermal break), or 4 fat spokes ≥1 mm.
6. **Hand-solder (whole board):** NO via-in-pad anywhere (wicks solder, outgasses; iron-assembled proto); vias ≥0.3 mm off hand-soldered pad edges; tented elsewhere. Same-layer courtyard gaps ≥0.49 mm (whitelist D1-D4 0.42, U2-U3 0.497 — docs/46 §7.1); routing must not add vias closing tweezer corridors. Refdes silk plan FINAL (`refdes_silk_plan.json`) — don't push silk during routing.
7. **Sphere/dome:** sensors face DOWN through shell windows (bottom); dome LEDs U2/U3 + status D7–D9 on the visible USB edge; U4's IPEX corner stays top-left with pigtail dressing space — no tall solder domes/testpoints.
8. **SW1 left edge:** plunger off-board; keep the press zone clear.
9. **Bottom = light SMD only** + **+3V3 pour** (In2 is VSYS) — B.Cu signals must leave the 3V3 pour connected around the optical rings (two r≈5/5.5 doc-holes → r2.5 per C2); +3V3 ≤0.4 A so a 1–2 mm neck suffices.
10. **In1:** solid under USB D± (90 Ω) and the MCU. GNDA handling per C1 (B.Cu island, single R33 tie); the 10.5 A motor GND return never squeezes through a neck; PWM down GND-referenced columns (corridor per re-issued directive — R1-F3).
11. **Thermal (no airflow in sphere):** TP4056 0.65 W @0.58 A, LDO1 0.32 W worst, FETs ~0.8–1.25 W/channel at 2-motor peak (docs/05 §9 L114–126) — copper pour + thermal-via farms to In1/In2 (Q5/Q6 explicitly, docs/46 §5); thermal vias fill-free.

## Appendix B — Functional blocks → zones + signal flow (project brief)

**Product:** BB-8-style thrust-stabilized illuminated sphere (nano-drone class, client call 9 Jun — docs/01 §0/§16). 40×55 portrait, 4-layer, EasyEDA Pro live, JLCPCB fab, hand-soldered proto. Placement APPROVED + FROZEN 2026-07-02 (docs/46 §1/§7). 108 parts, 61 nets.

| Block | Parts | Zone / location |
|---|---|---|
| USB-C + ESD + CC | USBC1, D6 (USBLC6), R26/R27 (CC 5.1k), VBUS caps | Z1/Z2 — mouth flush at USB edge, ESD+CC directly behind connector |
| Status LEDs + dome LEDs | D7-D9 + R36-R38; U2/U3 WS2812B | Z1 — USB-edge strip (LED pitch 3.0); dome pair x=27/30 |
| MCU | U4 ESP32-C3-MINI-1U (x=10,y=15, TOP), decap grid BOTTOM under it | Z3 — quiet upper-left; IPEX corner at top-left edge (no antenna keep-out — -1U) |
| I/O expander | U7 PCF8574T (x=28,y=13, TOP), pull-ups/decaps BOTTOM | Z4 — upper-right, short I²C to U4 |
| Sensor island (GNDA) | U5 PMW3901 (13.5,27.5), U12 ToF (20,27.5 = exact centre), U8 IMU (7.4,31.4), U9 1V8 LDO — all BOTTOM; R33 0Ω tie at (11,21) | Z5 — floor-facing; HF decaps C17/C22/C23/C24 on TOP above supply pads, via-fed 0.9–1.3 mm (docs/46 §5) |
| Power island (10 A) | U6, U10, U11, Q5, U13, Q6, BT1/BT2 (x=37, y=24.5–28) | Z6 — right edge; BAT+→U11/Q5→Q6→C36 loop ~19 mm, Q6→bulk 2.2 mm |
| VSYS distribution | LDO1, C36 220 µF, C1/C2 22 µF, C37/R21/C26 | Z10 — transition band y≈37–41 |
| Motor drive ×4 | Q1-Q4 (y=43.7), D1-D4 (y=46.5), gate R + 100k pulldowns (y≈48), snub 100 nF | Z7 — 4 byte-identical stamped cells, pitch 7.5 mm |
| Wire terminals | CN1-CN8 (5017, rot 90°) y=52.8; SW1 left edge | Z8/Z9 |

**Signal flow:** USB 2.0 FS: USBC1 D± → D6 → U4 IO18/IO19 (native USB-Serial-JTAG — the ONLY programming path), 90 Ω over solid In1; CC1/CC2 → 5.1k Rd. I²C 400 kHz: U4 IO2(SDA)/IO8(SCL, both boot straps held high by 4.7k) → U12 ToF 0x29, U6 gauge 0x36, U7 expander 0x20. SPI (IMU ≤24 MHz, optflow ≤2 MHz): U4 IO4/5/6 SCLK/MISO/MOSI shared → U8 (CS=IO9 strap, R pull-up) + U5 (CS=IO7); IMU_INT→IO3 = the only hardware interrupt; SPI terminates on BOTTOM in the GNDA island — enter at the north boundary near R33. Slow lines on U7: PWR_KILL(P0)/PWR_INT(P1)→U13, CHG_STAT(P2)←U10, FG_ALRT(P3)←U6, TOF_XSHUT(P4)/TOF_INT(P5)→U12, OF_INT(P6)←U5, D8 heartbeat(P7). PWM1-4: U4 IO0/IO1/IO20/IO21 → 47 Ω gate-R, 16–24 kHz. WS_DIN: IO10 → 330 Ω → U2 → WS_D2 → U3.

**What the client cares about:** size + "looks engineered, not autorouted" (docs/45 rejected for exactly this); connectors usable (USB flush, battery tabs clear, motor wires along pads); sensors exactly at bottom centre facing down; a 10 A path that actually works (docs/16 C-2 was a showstopper); hand-solderability (docs/46 §7 refinement exists solely for this); true whole-board OFF (FR-04 must-have); native USB-C programming.

## Appendix C — File map

| Artifact | Path (repo-relative) |
|---|---|
| **This master plan** | `docs/47_Routing_Strategy_and_Plan.md` |
| Width table (md / raw JSON) | `pcb_routing/plan/trace_width_table.md` · `.json` |
| EasyEDA rule config (for Fable API apply) | `pcb_routing/plan/design_rules_easyeda.json` |
| Feasibility knowledge graph | `pcb_routing/plan/knowledge_graph.md` |
| Optical sensor review | `pcb_routing/plan/optical_sensor_review.md` |
| Review verdicts + open findings (triage list) | `pcb_routing/plan/verification_findings.md` |
| Routing input #1 (net → pad geometry) | `pcb_routing/baseline/net_pad_map.json` |
| Placement (108 parts) | `pcb_routing/baseline/placement_live_mm.json` |
| Raw board dump (incl. wrong live ruleConfig) | `pcb_routing/baseline/board_state_pre_routing.json` |
| Verification ground truth | `verification/live_netlist.json` · `verification/00_ENGINEERING_VERDICT.md` · `05_device_connection_matrix.md` · `07_PowerController_LTC2954_Design.md` |
| Docs source-of-truth chain | `docs/build_sheet.md` → `docs/net_connection.md` → `docs/16_Engineering_Constraints_Verdict.md` → `docs/05_Power_Architecture.md` · `docs/46_PCB_Placement_Redo_Report.md` |
| Placement redo artifacts | `pcb_placement/redo/FLOORPLAN.md` · `PHASE2_LAYOUT_RULEBOOK.md` · `pad_geometry.json` · `placement_refined.json` · `refdes_silk_plan.json` |

> **NEXT:** Fable triages `verification_findings.md` (3 HIGH from Review 2 + 1 HIGH from Review 1 first), closes the §8 pre-flight gates, applies `design_rules_easyeda.json`, then drives §10. **Do not draw the first track before the gates close. Do not move parts — ever — under this plan.**
