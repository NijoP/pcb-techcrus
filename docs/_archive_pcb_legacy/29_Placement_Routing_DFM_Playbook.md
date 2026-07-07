# 29 — Light Dome 45×35 — Placement + Routing + DFM Playbook (board-specific, production-grade)

**Date:** 2026-06-20 · Built on `docs/LEARNING_PCB_Design_and_KiCad_Routing.md` (fundamentals),
`docs/27` (plan), `docs/28` (kicad-cli ground truth). This is the **concrete, net-by-net** playbook
the sprints execute. Source of truth: `design/parts.yaml` (121 parts) + `design/netlist.yaml`
(62 nets); placement is driven by **`rules/placement.md`** (the engine's `floorplan.assign_regions`
parses it, overriding `parts.yaml`/`regions.yaml`).

> **VERIFIED 2026-06-20 (place-only run):** the board is **already functionally partitioned** —
> `rules/placement.md` defines 5 sound regions (mcu_logic LEFT · sensors CENTER · reg_dome
> CENTER-TOP · motors RIGHT-TOP · power_battery RIGHT-BOTTOM) with hard anchors (U5/U1 bottom-center
> face-down, U8 IMU top, USB-C/connectors/button to edges). The remaining placement weakness is
> **decap→IC = 7.21 mm mean** (want ≤2 mm) — a *placer clustering-tightness* limitation in
> `placement.py`, NOT a missing partition. So the real levers are: (1) tighten decap clustering, and
> (2) the routing + pour-short blockers in `docs/28`. The floorplan below documents/locks the intent;
> tune `rules/placement.md` selectors + the placer, then re-run place-only (seconds) to verify.

---

## PART A — COMPONENT PLACEMENT PLAN

### A1. Functional blocks (from the netlist)
| # | Block | Key parts | Edge/zone |
|---|---|---|---|
| 1 | **USB + Charge** | USBC1, D6(USBLC6 ESD), R26/R27(CC 5.1k), U10(TP4056), R28/R29/R30, C27/C28/C29/C30, D5(OR-diode), D9/D10+R36/R37(chg LEDs) | left edge |
| 2 | **Protection + Latch** | BT1, U11(DW01A), Q5(FS8205A), C31, R31, Q6/Q7/Q8(latch FETs), R18-R25, C25/C26, SW1(button) | bottom-left |
| 3 | **Regulators + Gauge** | LDO1(3V3), R32/R33, U9(1V8 LDO), U6(MAX17048), C7/C8/C11/C32/C33/C34 | center-left |
| 4 | **MCU** | U4(ESP32-C3-MINI-1U), C12-C17/C22, R12/R13/R16/R17, EN=C16 | center, IPEX to an edge |
| 5 | **Sensors** | U8(IMU/SPI), U1(ToF/I²C) top; **U5(PMW3901) bottom face-down**; GNDA caps C7/C8/C17/C18-C24 | center |
| 6 | **Motors** | Q1-Q4+Q7/Q8(AO3400), D1-D4(SS54 flyback), R1/R3/R5/R7(gate 47Ω), C3-C6, **CN1-CN8** | right edge |
| 7 | **Light dome** | U2/U3(WS2812B), R11(330Ω), C1/C2(22µF) | top edge (light out) |
| 8 | **Status LEDs** | D7/D8 + R34/R35 | visible edge |
| 9 | **Test points** | TP1-TP8 (GND/+3V3/VSYS/VBUS/BAT+/+1V8/SCL/SDA) | one edge, bare copper |

### A2. 45×35 floorplan (origin bottom-left, X→right, Y→up)
```
 35 ┌─────────────────────────────────────────────────────────┐
    │ TP1..TP8 (top edge, 1mm pads, ≥2.54mm pitch, bare Cu)    │
    │  U2  U3  (dome LEDs, light out top)        D7 D8 (status)│
    │ ┌─USB+CHG──┐  ┌──MCU U4──┐   ┌─SENSORS─┐   ┌──MOTORS────┐│
 Y  │ │USBC1(L   │  │ ESP32-C3 │   │ U8 IMU  │   │Q1 Q3 Q7  D1 ││
    │ │ edge)U10 │  │ IPEX→top │   │ U1 ToF  │   │Q2 Q4 Q8  D2 ││
    │ │ D6 D5 D9 │  │ decaps   │   │(U5 bott)│   │R1R3R5R7 D3D4││
    │ └──────────┘  └──────────┘   └─────────┘   │CN1..CN8(R   ││
    │ ┌PROT+LATCH┐                               │  edge)     ││
    │ │BT1 Q5 U11│  SW1(button, accessible edge) └────────────┘│
  0 └─────────────────────────────────────────────────────────┘
    0          quiet logic LEFT · sensors CENTER · power/motors RIGHT      45
```
- **Left→right partition:** quiet logic/charge LEFT · sensors CENTER · noisy power+motors RIGHT
  (so the ~10 A VSYS/motor di/dt never crosses the sensors/MCU). This is the proven Light-Dome
  partition (CLAUDE.md), now applied at 45×35.
- **Edge-critical (must touch the named edge, opening outward):** USBC1 = LEFT edge (plug access);
  CN1-CN8 = RIGHT edge (motor wires exit); BT1 = an edge (battery); SW1 = accessible edge;
  U2/U3 dome LEDs + D7/D8 status = a visible edge (light); TP1-TP8 = one edge, bare copper.
- **U4 IPEX:** the ESP32-C3-MINI-1U antenna connector faces an outer edge; **no copper keepout
  needed (external IPEX)** — keep GND under the module.

### A3. Double-sided split (top vs bottom)
- **TOP:** connectors (USBC1, CN1-8), BT1, SW1, U4 module, dome+status LEDs, the tall SMA flyback
  diodes D1-D4/D5, motor FETs. (Heavy/tall on top → gravity-friendly 2nd reflow.)
- **BOTTOM:** **U5 + U1 face the floor** (optical-flow + ToF point down) — bottom-center; **most
  decoupling caps directly under their IC's power pin** (short cap→via→pin loop); pull-up resistors.
- Target ~55 % top / ~45 % bottom area; 0 courtyard overlaps (front-back allowed).

### A4. Decoupling binding (the ≤2 mm rule — currently 7.21 mm, must fix)
Bind each decap to its IC power pin, place on the opposite side directly under the pin (≤2 mm
effective loop):
| IC | Decaps (100 nF first / bulk) |
|---|---|
| U4 ESP32 (pin3 +3V3) | C13/C15/C17 (100nF) + C22(100nF) + C14/C33(10µF) |
| U8 IMU (5,8 +3V3) | C8(100nF on GNDA) |
| U5 PMW3901 (3,7 +3V3; 2 +1V8; 4 VREG) | C17/C7 +3V3, C21/C20 +1V8, C24/C23 VREG |
| U1 ToF (11 +3V3) | C18/C19(1µF) |
| U7 expander (16 +3V3) | C34(1µF) |
| U6 gauge (2,3 BAT+) | C11(1µF) |
| U10 charger | C27/C28/C29/C30 |
| LDO1/U9 reg | C32/C33 in, C8/C7 out |
| VSYS bulk | C1/C2(22µF) at dome, C9/C10 |
| motor M1-4 | C3/C4/C5/C6 across each FET (tiny freewheel loop) |

### A5. Implementation (knowledge-first)
Set `region:` per part in `design/parts.yaml` to one of: `usb_charge`, `prot_latch`, `reg`, `mcu`,
`sensors`, `motors`, `dome`, `status`, `tp`. Define each region's rectangle + side in
`design/regions.yaml`. Add decap→IC binding + edge constraints in `rules/placement.md`. Then
`curzor build` (or place-only preview) → audit with real geometry.

---

## PART B — ROUTING RULES (safe routing)

### B1. Net classes (width sized by current per IPC-2221, learning doc §3)
| Class | Nets | Width | Why |
|---|---|---|---|
| **hv_power** | VSYS, BAT+, B- | **pour / ≥1.5 mm @2 oz outer** | ~10 A peak; back with In2 plane + via array (≥15× 0.3 mm) |
| **power** | VBUS, +3V3, +1V8, DW_VDD | 0.4 mm | <1.5 A |
| **motor** | M1-M4 | **≥1.0 mm** (1.5 mm ideal) | ~5 A/ch PWM; short FET→CN run; tight freewheel loop |
| **gnd** | GND, GNDA | poured plane (In1) + fill | reference + return; GNDA single star-tie |
| **usb** | USB_DP/DM | 0.3 mm, **90 Ω diff, gap 0.2, skew ≤0.15 mm** | USB 2.0 |
| **signal** | SPI/I²C/PWM/CS/INT/WS data | 0.15–0.2 mm | <0.1 A |

### B2. Layer assignment (stackup per docs/27)
- **In1 = solid GND plane** (continuous, never slotted under SPI/USB/clock).
- **In2 = VSYS power plane** (the 10 A carrier) + via array at each VSYS pad.
- **F.Cu / B.Cu = signals + the wide outer power copper (BAT+, motor M1-4)** + GND gap-fill.
  *(This is the documented stackup; "large traces top/bottom" = BAT+/motor on F/B, honored.)*
- Adjacent-signal-layer orthogonality where both outer layers carry signal in an area.

### B3. Route order (hard nets first — the engineer's order)
1. **USB_DP/DM** 90 Ω pair, USBC1→D6(≤5 mm)→U4, over solid GND, matched.
2. **SPI** (SPI_SCLK/MISO/MOSI + IMU_CS/OF_CS): U4↔U8↔U5, short, over GND, no plane split.
3. **I²C** (SCL/SDA + pull-ups R14/R15): U4↔U6↔U7↔U1.
4. **PWM1-4 → gate R (R3/R5/R7/R1) → Q1-Q4** gates; keep gate loop tight.
5. **Motor power** M1-4: Q→D(flyback)→CN, freewheel loop <25 mm².
6. **WS data**: U4→R11(330Ω at source)→U2→U3; series R within a few mm of U4.16.
7. **Power pours** (VSYS In2, GND In1, BAT+/motor outer), **then** GND gap-fill, **then** stitch.

### B4. Safe-routing checklist (every net)
- 45° only, **no acute angles**, no 90° on signal.
- No trace/via under U4 IPEX antenna zone; no copper island break under fast nets.
- Every layer-change signal via gets an **adjacent GND via** (return path).
- Decap via at the pad, never a trace between cap pad and its via.
- Teardrops at pad/via junctions in dense areas; no stubs on fast nets.
- WS_DIN/I²C/SPI not parallel-coupled to M1-4 (3W spacing).

---

## PART C — DFM: PRODUCTION-GRADE FOR JLCPCB (the through-check)

### C1. Fab spec (JLCPCB 4-layer, design to these — *above* the absolute min)
| Feature | Design value | JLC 4L min |
|---|---|---|
| Trace / space | **≥0.15 mm** (signal), power wider | 0.09 mm |
| Via drill / pad | **0.3 / 0.5 mm** | 0.2 / 0.45 |
| Annular ring | **≥0.13 mm** | 0.15 (use 0.15) |
| Hole-to-hole | **≥0.5 mm** | 0.25 |
| Copper→edge / plane pull-back | **≥0.3 mm** | 0.2 |
| Silk line / text | 0.15 / 1.0 mm | same |
| Vias | through-hole only | (no buried/blind on std 4L) |
| Stackup | JLC04161H-2313 (1.6 mm); **1 oz-inner option** if In2 must carry 10 A | — |
| Copper | 2 oz outer (power) / 0.5 oz inner | — |

### C2. DFA / assembly
- 0603 min passive (client); QFN/DFN EP (U5/U6/U10) windowpaned ~60 % paste + thermal vias ≤0.3 mm.
- Part-to-part ≥0.2 mm, part-to-edge ≥1 mm; like-orientation passives; pin-1/polarity visible.
- TP1-8 bare copper, ≥2.54 mm pitch, ≥3.175 mm off edge, one side, not under parts.
- 3 fiducials (1 mm Cu, 1 mm mask clear) + verify BOM/CPL rotation in the JLC previewer.
- Prefer JLC Basic/Preferred parts; Extended = $3/unique.

### C3. The acceptance gate — VERIFIED WITH kicad-cli (not the engine's weak check)
A board is **production-grade only when** `kicad-cli pcb drc` against `board.kicad_dru` returns:
1. **0 unconnected items** (fully routed).
2. **0 shorting_items** (no net shorts — currently 50).
3. **0 clearance / hole_clearance / copper_edge_clearance** (currently 486/130/121).
4. **0 solder_mask_bridge / hole_to_hole**.
5. silk_over_copper → clip silk off pads (cosmetic, fix in silk pass).
Then: jlcdfm.com pre-flight green → export Gerbers/drill/BOM/CPL → render top+bottom inspected.

### C4. Why the current board fails C3 (from docs/28)
40 unrouted + 1091 violations (50 shorts) at 45×35. The shorts/edge come from plane-pour overlap;
the unrouted from the autoroute ceiling on a congested single-region placement. **Both trace back
to PART A** — fix placement (partition + decaps + edge parts) and the route + pour + DRC follow.

---

## SPRINTS (execute in order; gate each on kicad-cli ground truth)
- **S2 Placement:** partition `parts.yaml` regions + `regions.yaml` + decap/edge rules → place →
  audit (0 overlaps, decap→IC ≤2 mm, edge parts on edges, density fits 45×35).
- **S3 Route:** route order B3, widths B1, layers B2 → drive unrouted→0 (engine assist + deliberate
  finish). Raise freerouting budget; import partial .ses on timeout.
- **S4 Pour + EMC:** In1 GND / In2 VSYS planes with **0.3 mm edge pull-back** (kills the edge/short
  violations) + thermal relief; stitch λ/20 at U4, ≤2 mm at FETs, edge cage; verify 10 A path.
- **S5 DRC/DFM:** `kicad-cli pcb drc` → 0 (C3); jlcdfm.com green.
- **S6 Mfg:** Gerbers + drill + BOM + CPL + render; honest handoff vs C3.

*No "done" until C3 passes on kicad-cli ground truth.*
