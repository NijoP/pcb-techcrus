# 43 — Manufacturability + DRC Recovery (4-Layer, 55.1 × 35.1 mm, 1 oz, JLCPCB)

**Date:** 2026-06-29 · **Board (ground truth):**
`kicad/route_tools/work/finalize/board.kicad_pcb` · **Verifier:** `kicad-cli pcb drc`
(KiCad 10.0.4) via `kicad/route_tools/drc.sh` with `relaxed.kicad_pro`
(edge 0.25 / hole 0.20 / clearance 0.15 mm — all JLCPCB-4L-safe).

> This is a **finishing review**, not a redesign. Builds on docs/37 (routing report) and
> docs/38 (finish verdict); do not re-derive. Board state preserved: **0 unrouted / 0 shorts /
> 0 functional DRC**. The items below are the *only* remaining defects.

## 0. DRC ground-truth (run this session)

| Run | Result |
|---|---|
| `drc.sh … board.kicad_pcb` (`--severity-error`) | `viol=7 open=0 shorts=0 :: {solder_mask_bridge:6, starved_thermal:1}` |
| `kicad-cli pcb drc` (all severities) | `error=6, warning=442, open=0` |

**Count reconciliation (important):** the all-severity run reports **5 distinct**
`solder_mask_bridge` violations; `--severity-error` mode **double-reports one** of them
(items [4]/[5] are byte-identical: same USBC1 F.Mask segment @ (141.700,115.444) vs the same
VBUS track @ (141.135,114.260)) → 6. The honest defect count is **6 error-severity items =
5 unique mask bridges + 1 starved thermal**. 0 shorts, 0 opens — the board is electrically
complete; every error item is a *manufacturing-rule* item, not a net-to-net bridge.

---

## 1. The 5 USBC1 `solder_mask_bridge` errors — root cause, impact, fix

**Footprint:** `USB-C_SMD-TYPE-C-31-M-12` (16-contact reversible Type-C), ref @ (138.2,117.27),
contact row @ y=114.794, 0.5 mm pitch. VBUS lands on two micro phantom pads **A4B9 (135.800,114.794)**
and **B4A9 (140.600,114.794)**. The footprint paints **per-contact F.Mask windows** (~0.30 mm wide,
~0.20 mm mask dams) across y=114.144→115.444.

**Root cause — VBUS fan-out routed on F.Cu *through* the connector's mask-aperture field.**
The VBUS escape leaves each micro-pad on **F.Cu** and runs laterally before dropping to the
B.Cu/In2 VBUS copper that already exists below the connector
(`B.Cu (140.937,113.442)→(135.809,113.442)`, `In2 (138.137,113.45)→(140.937,113.45)`). While on
F.Cu the VBUS trace + its mask clearance intrudes into the **adjacent contact's** mask window, so
two different nets share one continuous mask opening (no mask dam between them):

| # | USBC1 F.Mask segment | VBUS F.Cu track | VBUS encroaches toward |
|---|---|---|---|
| 1 | (135.800,114.144) | (135.809,114.784)→(135.809,113.442), 1.34 mm | **B8 window (NC)** — left pad |
| 2 | (140.900,114.144) | (141.135,114.260) stub, 0.28 mm | **B1A12 = GND** — right pad |
| 3 | (140.900,115.444) | (141.135,114.260) stub | **GND** |
| 4 | (141.100,114.144) | (141.135,114.260) stub | **GND** |
| 5 | (141.700,115.444) | (141.135,114.260)→(142.915,114.260), 1.78 mm | **GND** |

**Manufacturing / reliability impact.** Copper clearance is fine (DRC = 0 shorts) — the risk is a
**missing solder-mask dam**, i.e. a solder bridge could form during reflow. Bridge #1 is toward an
**NC** contact (B8) → harmless. Bridges #2–#5 are toward the **GND** shield contact → a VBUS↔GND
solder bridge would be a **5 V → GND short on the charge/USB rail**. Low probability (JLCPCB's mask
process + the inherent 0.5 mm Type-C slivers ship routinely; this matches the project's prior 4-layer
delivery), but it is a *real* assembly-yield/reliability item, not purely cosmetic — so it should be
fixed rather than waved.

**Exact corrective action (the brief's recommended fix, verified feasible).**
Get VBUS off F.Cu *inside the aperture field*: move each F.Cu→B.Cu transition **via right against the
VBUS micro-pad** (within the pad's own ~0.30 mm mask window, before the trace reaches the neighbor's
window), then carry VBUS on the existing B.Cu/In2 pours. Concretely: drop a 0.6/0.3 via ≤0.30 mm
north of A4B9 (135.800) and of B4A9 (140.600), delete the lateral F.Cu VBUS segments listed above,
reconnect to the B.Cu run at y=113.442. Net effect = **VBUS leaves no copper in adjacent F.Mask
windows → all 5 bridges clear**, and the via must keep ≥0.20 mm to the connector NPTH centres
(135.300/141.100,116.062). ~10 min interactive; re-`drc.sh` to confirm 0 mask bridges.

---

## 2. The 1 `starved_thermal` error — root cause, impact, fix

`Zone [GND] F.Cu min spoke 2; actual 1` at **U7 pad 1 (GND) @ (146.555,112.000)**, a 2.30×0.60 mm
SMD pad on the PCF8574 I²C expander.

**Root cause.** U7.1 connects to the F.Cu GND pour through a **single thermal-relief spoke** (plus a
hand-routed F.Cu GND stub (146.555,112.000)→(146.555,110.548)). The pour's `min_thickness`/spoke
geometry only lands one spoke on this pad’s narrow edge. **Verification correction to docs/38:** there
is **no GND stitching via within 1.6 mm** of U7.1 — its only path to the solid In1 GND plane is *via
the F.Cu pour → a remote stitch via*, so the "redundant via to In1" claim in docs/38 is optimistic.
U7.1 *is* connected (0 opens), but the single F.Cu spoke is genuinely its weakest GND link.

**Impact.** Electrically connected and DC-fine (PCF8574 GND draws <1 mA). The flag means marginal
thermal/mechanical robustness, not a defect — but it is trivially and *strictly* improvable.

**Exact corrective action.** Set U7 pad 1 zone connection to **`ZONE_CONNECTION_FULL` (solid)** — the
same fix docs/38 applied to U6.1/U6.4/U4.49_2/U4.51/C28.2. Solid copper to the F.Cu GND pour is
electrically and thermally superior for a GND pad and removes the spoke-count check entirely.
Optionally also drop one GND stitch via on the existing F.Cu stub (≤0.5 mm from the pad) to tie U7.1
straight into the In1 plane. Re-pour F.Cu GND, re-`drc.sh` → starved_thermal clears (GND-to-GND, no
short risk).

---

## 3. The ~440 silk warnings — what's fixable vs intractable

442 warnings, **100 % pre-existing** (baseline counts identical per docs/38) and **0 affect
function, assembly, or fabricability** — JLCPCB prints silk over copper and overlapping silk as-is.

| Type | n | Verdict | Why |
|---|---|---|---|
| `silk_over_copper` | 135 | **Intractable / accept** | The board is fully GND/power-poured on F & B — *every* refdes sits over copper. Industry-standard on dense boards; JLC prints it. Not worth chasing. |
| `silk_overlap` | 199 | **Partly fixable** | Auto-placed refdes collide (USBC1 alone = 24; many 0603 caps C10/C13/C14/C17/C19/C23/C24/C32–C35). Auto-reposition / shrink / selectively-hide can cut this materially, but **0 is impractical at ~46 % density / 108 parts in 55×35**. |
| `text_height` | 104 | **Fixable globally** | Auto-set refdes text is below the fab silk minimum. One global text-size bump fixes it — but **larger text worsens `silk_overlap`** (direct tension). Net-zero value for a prototype. |
| `silk_edge_clearance` | 2 | **Fixable** | H1/H2 mounting-hole reference fields clipped by the board edge; nudge the two refdes inward. |

**Recommendation:** for a prototype, **accept the silk warnings** (cosmetic, fab-safe). If a clean
silk render is wanted: (1) nudge H1/H2 refdes inward (clears the 2 edge items), (2) run an
auto-reposition pass on the worst overlappers (USBC1 + the cap cluster) to roughly halve
`silk_overlap`. `silk_over_copper` and a residual of `silk_overlap`/`text_height` are intractable at
this density and are normal for a flooded 4-layer — leave them or move non-essential designators to a
separate assembly/fab drawing.

---

## 4. JLCPCB 4-layer 1 oz rule compliance (measured from the board)

| Rule | JLCPCB 4L min (capable) | This board | Verdict |
|---|---|---|---|
| Min track width | 0.09 mm (3.5 mil) | **0.20 mm** signal, 0.80 mm power | ✅ generous |
| Min clearance | 0.09–0.10 mm | **0.15 mm** rule, 0 functional viol | ✅ |
| Min via (pad/hole) | 0.45 / 0.20 mm (std 0.50/0.30) | 0.50/0.30 (×8), 0.60/0.40 (×32), 0.60/0.30 (×111), 0.70/0.35, 0.80/0.40 | ✅ within std |
| Min annular ring | 0.10 mm (4 mil) | **0.100 mm** on the 0.50/0.30 & 0.60/0.40 vias; 0.15 mm on the bulk | ⚠️ at floor (see note) |
| Min drill | 0.20 mm (std 0.30) | **0.30 mm** | ✅ std |
| Copper→edge | 0.20 mm (rec 0.30) | **0.25 mm** rule, 0 viol | ✅ |
| Hole-to-hole (PTH) | 0.50 mm diff-net / closer same-net | 2 **same-net** overlaps: GND 0.069 mm, VBUS 0.111 mm gap | ⚠️ DFM nit (see note) |
| Board size / layers | — | 55.0 × 35.0 mm, 4-layer | ✅ |

**Note — annular ring at the floor.** 40 vias (0.50/0.30 and 0.60/0.40) sit at exactly **0.10 mm**
ring, JLC's absolute minimum. Manufacturable, but for yield margin prefer the 0.60/0.30 stack
(0.15 mm ring) used elsewhere on the board if any of those 40 are non-critical.

**Note — 2 `hole_to_hole` warnings = overlapping same-net stitching vias.** GND via pair @
(170.11,100.70)/(170.45,100.95) (0.069 mm gap) and VBUS pair @ (161.64,95.05)/(162.05,95.10)
(0.111 mm gap) nearly merge — a single drilled slot / bit-wander risk. Both are **same-net**, so
**delete one via of each pair** to clear (no connectivity loss). Minor DFM cleanup.

---

## 5. Verdict — CONDITIONAL (bounded, well-defined recovery)

The board is **fabricable by JLCPCB today** (0 unrouted, 0 shorts, 0 functional DRC; all geometry
within JLC 4L/1 oz capability). It is **not yet a perfect 0** — 6 error-severity items remain, of
which the **VBUS↔GND Type-C mask bridges carry a small but real solder-bridge reliability risk** and
the **U7.1 starved thermal is trivially improvable**. Both have exact, low-risk fixes (~15 min total,
no part moves, no working-net reroutes) that preserve 0 unrouted / 0 shorts. Apply the two must-fixes
below for a clean release; the 442 silk warnings are cosmetic and may be accepted for a prototype.

**Recovery (must-fix, in order):**
1. Solid-connect U7.1 GND (`ZONE_CONNECTION_FULL`) → re-pour F.Cu GND → clears starved_thermal.
2. Move the VBUS F.Cu→B.Cu vias hard against pads A4B9/B4A9 and delete the lateral F.Cu VBUS fan-out
   segments → clears all 5 USBC1 mask bridges + removes the VBUS↔GND solder-bridge risk.
3. (Minor) Delete one via of each overlapping same-net pair (GND @170.x, VBUS @161.x) → clears the 2
   hole_to_hole warnings.

Re-run `drc.sh work/finalize/board.kicad_pcb` after each step (the only ground truth). Target:
**0 error-severity, 0 shorts, 0 unrouted.**
