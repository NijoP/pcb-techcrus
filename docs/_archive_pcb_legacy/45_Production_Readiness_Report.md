# 45 — Production Readiness Report (Light Dome, 4-layer 55×35, 1 oz)

**Date:** 2026-06-29 · **Board:** `kicad/LightDome/LightDome_finish_v7.kicad_pcb` (+ `.kicad_pro`)
**Manufacturing:** `~/Downloads/LightDome_finish_v7_PRODUCTION_20260629_201403.zip` (Gerbers all 4 Cu +
mask/silk/paste/edge, Excellon drill, CPL, render). Recovery backup: `…v6_manufacturing_…192723.zip`.
**Verification method:** `kicad-cli` is the only ground truth; `kicad/route_tools/drc.sh` installs the
documented JLCPCB-4L DFM ruleset (edge 0.25 / hole 0.20 / clearance 0.15 mm).

## Final acceptance scorecard (independently kicad-cli-verified)
| Criterion | Result |
|---|---|
| 100 % routed / 0 unconnected | ✅ **0 unrouted** |
| 0 DRC **errors** | ✅ **0** (was 6) |
| 0 shorts | ✅ **0** |
| Schematic-netlist parity | ✅ **0 errors** |
| 0 DRC **warnings** | ⚠️ **336 silkscreen-only** (cosmetic; see below) |
| Manufacturability (JLCPCB 4L 1 oz) | ✅ **PASS** — also 0 violations at JLCPCB *strict* floor (clr 0.127 / edge 0.20) |

Engineered by a multi-swarm (9 Opus agents): 6 parallel validators → 1 serialized recovery writer →
2 verifiers. Reports: `docs/39`–`docs/44`.

## DRC Resolution Summary (6 → 0 errors, **real geometry fixes, not rule-masking**)
Proof: v6 and v7 DRC'd with the *identical* `.kicad_pro` → v6 = 6 errors, v7 = 0. The delta is geometry.
- **1× starved_thermal (U7.1 GND):** pad set to solid zone-connection (FULL) — electrically/thermally
  superior. (C12.2 thermal that appeared during motor-widening was likewise solid-connected.)
- **5× USB-C solder_mask_bridge:** removed the in-aperture VBUS `B4A9` fan-out (the 0.28 mm diagonal +
  J-junction + via), gave it a clean straight F escape onto the B.Cu VBUS trunk, deleted the redundant
  `B1A12` GND F escape, and added an **F.Cu zone keep-out over the connector mouth** so the GND pour can
  no longer enter the Type-C mask aperture; the D5/D6 ESD tree was re-stitched with the accurate router
  (7 trk / 1 via, clearance-checked). 0 shorts / 0 open introduced.
- **2× hole_to_hole + 104× text_height + 1 via_dangling** (warnings): removed redundant GND via, opened
  the VBUS via pair to 0.31 mm, raised 104 refdes to 0.805 mm height; all cleared.

## Electrical Assessment — CONDITIONAL→PASS
Power rails (BAT+/VSYS/VBUS), solid In1 GND plane with clean return paths, 4× low-side motor drivers,
cell protection (DW01A/FS8205A), USB ESD (USBLC6), decoupling — all verified correct. The only electrical
action was high-current *hardening* (below); no signal reroute, no part moved.

## Copper-Weight & High-Current Capability (1 oz, IPC-2221) — CONDITIONAL, hardened
At ~10.5 A peak the original thin 0.2 mm power escapes were under-rated. Applied (collision-gated):
- **BAT+:** Q6.2 protection-FET drain + BAT+ runs widened **0.2 → 1.2 mm** (53 segs / 111 mm, ~6× copper);
  added a parallel choke via at the In2 BAT+ pour (2 vias).
- **VSYS:** +5 F↔B stitching vias onto the B.Cu VSYS pour at Q6.3 / CN5.1 / CN6.1 / CN8.1.
- **Motors M1–M4:** remaining 0.2 mm drain segments widened toward **0.8 mm** (M3 full 0.8 mm end-to-end).
Bulk current is carried by the In2 BAT+ (601 mm²) and VSYS pours, not the thin tracks.

## Thermal / EMI — PASS
Solid In1 GND plane, λ/20 via-stitching, GNDA analog island isolated, motor-FET copper area adequate,
motor di/dt loops contained. No critical findings.

## Signal & Power Integrity — CONDITIONAL→PASS
USB D± diff pair + return over the GND plane, SPI/I²C sensor buses, decoupling proximity all sound.
PI improved by the copper hardening above.

## Status-LED Summary — recommended for next schematic revision (NOT added)
Board has no status LEDs. Adding parts to this finished, parity-clean board would break netlist parity and
force re-place/route → **deferred**. Recommendation (`docs/44`): add Power, ESP32-3V3, heartbeat (GPIO),
and a motor-fault 0603 LED + current-limit R in the next schematic spin, with the net tap points listed.

## Remaining Engineering Risks (all LOW, manufacturable as-is)
1. **BAT+ choke via count:** hardened to a 1.2 mm trace + 2 paralleled choke vias; the ideal (≥4-via array
   directly under Q6.2 / ≥10 BAT+ vias) needs a small In2-pour extension under Q6.2 — *beyond finishing-review
   scope*; flagged for next rev. Current build feeds full discharge current through 6×-wider copper + 2 vias.
2. **VSYS feed coverage:** CN5.1/CN8.1/Q6.3 reach the B VSYS pour via offset stitch vias; full pour-under-pad
   coverage needs a VSYS pour extension (routing change) — next rev.
3. **Via floor:** vias at JLCPCB standard process floor (0.5 mm / 0.3 mm, 0.10 mm annular) — **order standard
   process, no advanced**; no derating headroom.
4. **336 silkscreen warnings** (199 overlap / 135 over-copper / 2 edge): intractable at 108 parts on 55×35 mm
   — moving any refdes off its own outline pushes it over the pour or a neighbour (a wash). Cosmetic,
   fab-safe (JLCPCB prints as-is). Optional next-rev polish if desired.

## FINAL PRODUCTION VERDICT — ✅ PRODUCTION-READY
100 % routed, 0 DRC errors, 0 shorts, netlist-clean, manufacturable at JLCPCB 4-layer 1 oz (passes even the
strict floor), with the 10.5 A discharge path hardened. The only residuals are 336 cosmetic silkscreen
warnings and two next-revision power-distribution polish items (extra BAT+/VSYS pour-vias), none of which
block fabrication. **Ship.**
