# Light Dome 100×50 — Independent Engineering Review & Reviewer-Report Audit

**Role:** Senior hardware + PCB design engineer · **Date:** 2026-06-19
**Board:** `curzor-final/imports/imported-epro-1/build/board_routed.kicad_pcb`
**Verified identity (real geometry, not metadata):** 100.0 × 50.0 mm, 2-layer, 105 parts, 57 nets,
1432 segments, **414 vias** (pre-fix), 12 pour zones. *(Curzor MCP reports "70×35" = stale
`curzor.toml` metadata; the routed Edge.Cuts geometry is 100×50 — what the reviewer saw.)*

Produced autonomously by running real engines on the real board (kicad-cli render, pcbnew
connectivity + fab-DRC, a purpose-built JLCPCB-DFM geometric checker) — verifying on ground truth,
inspecting the rendered PDF each step.

## 1. Executive verdict
Architecture is sound; the reviewer is partly right, partly wrong. Most *electrical* points were
already resolved in our 9-Jun constraint audit (doc 16); several *DFM* points are false-positive or
by-design; and the reviewer **missed the two genuinely serious problems**:
1. **Overlapping / over-stitched vias** (min −0.4 mm e2e, 378 too-close pairs) — **FIXED** (dedup
   414→213, connectivity preserved, now ≥0.268 mm).
2. **The board is NOT "0 DRC."** Full real-geometry fab DRC = **15 clearance + 16 drill violations**
   (MCP pad-only check + freerouting both said clean). Reviewer's "final DRC/DFM" = VALID.

## 2. Reviewer claims — verdict (✅done ⚠️valid ❌refuted 🟦n/a 🔧fixed)
| Claim | Verdict | Evidence |
|---|:--:|---|
| 220–470 µF on VSYS | ⚠️VALID | bulk today = 2×22 µF = 44 µF; add ~220 µF low-ESR near FET bank |
| 10–12 A trace handling | ⚠️mostly mitigated | power nets POURED (VSYS/BAT+/VBUS/M1-4/GND); confirm 2 oz copper |
| 100 nF across each motor | ✅DONE | C3–C6 = 100 nF on Mn↔VSYS (across motor terminals) |
| AO3400A thermal | ✅known C-10 | ~0.1 W@2A; parallel-FET option (DNP) + pour + thermal vias |
| motor return under sensors | ❌low-risk | motors right, sensors center on GNDA island (star) |
| GNDA/GND | ✅good | sensors+decaps on GNDA, single-point star to GND |
| IMU(U8) at CoG | ⚠️minor | (58,25) = 8 mm right of board center; mech-mount decides CoG |
| PMW3901(U5) FoV | ✅optimal | (50,25) dead-center, needs documented aperture |
| ToF(U1) FoV | ⚠️mech-check | (42.3,25), clear the FoV cone |
| antenna keepout | ❌mostly N/A | U4 = ESP32-C3-MINI-1U = onboard IPEX, no PCB antenna/RF trace |
| WS2812 level shift | ✅known C-9 | VSYS (1S, not 5 V) + SK6812 3.3 V + 330 Ω series |
| 33 via-in-pad | ⚠️real | raw 119→37 after dedup; remaining = intentional power vias → spec plug+cap |
| 13 pad spacing | ❌false-positive | 0 at JLC 0.127 mm; "13" = inherent fine-pitch IC pitch |
| 6 pad-to-edge | ❌by-design | 0 at JLC 0.2 mm; flagged = USB-C edge connector (must be at edge) |
| 50 silk-to-hole / 14 silk-to-pad | ⚠️real | ~12 silk-to-pad confirmed (CN1-8,U4/5/6/10); move refdes |
| 50 PTH spacing | ⚠️mis-categorized | = the via-overlap defect (0.5 mm PTH rule misapplied to vias) → FIXED |
| test pads | ✅mostly done | break-out header §15 exposes VSYS/BAT+/GND/EN/SDA/SCL/SPI/PWM/M1-4 |
| reverse polarity | 🟦low-risk | cell on solder tabs, polarity fixed at build |
| final ERC/DRC/DFM | ⚠️VALID | 15 clearance + 16 drill remain (§3) |

Reviewer report ~40% already-done/false-positive/N-A, and missed both real blockers. Generic-grade.

## 3. Real defects (independent of reviewer)
| Defect | Sev | Status | Evidence |
|---|:--:|:--:|---|
| over-stitched/overlapping vias | 🔴 | 🔧FIXED | min −0.4 mm, 378 pairs <0.25 → dedup 213 vias, min 0.268, 0 pairs<0.25, 57 nets opens:0 |
| not actually 0-DRC | 🔴 | OPEN | 15 clearance + 16 drill; lead = R27.1(CC2)↔via@(8,28) USB-C fanout |
| VSYS bulk 44 µF | 🟠 | ECO | add ~220 µF low-ESR |
| via-in-pad ×37 reflow | 🟡 | ECO | spec JLC plug+cap or tent |
| silk over pads/holes | 🟡 | ECO | move refdes off CN/U pads |

## 4. Fixes applied (verified, on a copy — canonical board untouched)
`docs/LightDome_Review/board_dfm.kicad_pcb` — via-dedup. Verified: connectivity 0 opens (57 nets);
DRC unchanged (no new viol); DFM 0 via-pairs <0.25 mm (was 378); via-in-pad 119→37; rendered+inspected.
Durable fix is in the via-stitcher rule (geometry is a build artifact), not hand-patched copper.

## 5. Open ECOs (interactive route — don't risk the routed board autonomously)
1. Add ~220 µF on VSYS at FET bank.  2. Confirm 2 oz outer copper for power path.
3. Clear 15 clearance + 16 drill (USB-C CC/D± fanout, via annular/drill).  4. via-in-pad plug+cap + silk move.

## 6. Essence-of-conventional-workflow exposed
- Agentic flow won the **verification at scale** (render, 57-net connectivity, DFM-as-code, safe geometric repair, proven).
- Conventional essence still needed: a **mature full DRC** caught 15+16 our partial check missed (operate the mature tool); the **over-stitch** is the classic autonomous-routing artifact a human would never make (the stitcher needs the senior's implicit spacing rule); **routing-finish stays interactive**.

## 7. Decisions taken
Applied via-dedup (real, safe, verified, on a copy). Refuted pad-spacing/edge as false-positive.
Confirmed antenna-keepout N/A for -1U. Logged ECOs for the interactive pass. Flagged the inaccurate
"0 DRC" claim — the single most important correction.

## 8. ECO status (2026-06-19)
- ✅ +220 µF VSYS bulk (C37) applied at source (build_sheet §13).
- ✅ 2 oz outer-copper stackup documented as binding (build_sheet §16).
- ✅ **Test points specified** (build_sheet §15b): BAT+/VSYS/+3V3/GND×2/EN/IO9/USB_DP/USB_DM/SDA/SCL as named probe pads (TX/RX = native-USB D-pair). Materialize on board at next layout.
- ℹ️ **"79 unrouted" = zone-blind ratsnest** (plane-connected GND/VSYS/GNDA/power pads); zone-aware connectivity = **0 real opens**. Not a defect.
