# 40 — Copper-Weight / Current-Capability Review (1 oz, 4-layer)

> Finishing review of the power-net ampacity for `kicad/route_tools/work/finalize/board.kicad_pcb`
> (4-layer, 55.1×35.1 mm, 1 oz / 35 µm, JLCPCB). Geometry is exact (`pcbnew`), DRC is `kicad-cli`
> ground truth. **Extends** docs/33 (power flow), docs/37 §3.2 (power distribution) and the docs/37
> §4.3 "power finish" list — this report quantifies that open item and converts it to exact widths.
> **This is a finishing review, not a redesign**: every fix below is a *local copper reinforcement*
> (widen a stub, add stitching vias, optional F.Cu VSYS pour). No component moves, no signal reroute,
> 0 unrouted / 0 shorts preserved.
>
> **DRC at review time:** `viol=6 open=0 shorts=0` (5 USB-C solder-mask bridges + 1 starved thermal —
> both non-functional, unchanged from docs/38). Copper-weight items below are **not** flagged by DRC
> (KiCad does not check ampacity) — they are an independent electrical check.

## 1. Method — IPC-2221 DC ampacity

`I = k · ΔT^0.44 · A^0.725` (A = cross-section in mils²) → required width
`w = (I/(k·ΔT^0.44))^1.379 / (1.378·oz)`. External k=0.048, internal k=0.024. 1 oz = 35 µm = 1.378 mils.

### 1a. Required trace width vs current (1 oz)
| I (A) | ext ΔT=10 °C | ext ΔT=20 °C | int ΔT=10 °C | int ΔT=20 °C |
|---|---|---|---|---|
| 1.0 | 0.30 mm | 0.20 mm | 0.78 mm | 0.51 mm |
| 2.0 | 0.78 mm | 0.51 mm | 2.03 mm | 1.33 mm |
| 2.6 (per-motor stall) | 1.12 mm | 0.74 mm | 2.92 mm | 1.92 mm |
| 3.0 | 1.37 mm | 0.90 mm | 3.56 mm | 2.33 mm |
| 5.0 (cont. system) | 2.77 mm | 1.82 mm | 7.19 mm | 4.72 mm |
| 10.5 (peak stall) | 7.69 mm | 5.05 mm | 20.0 mm | 13.1 mm |

### 1b. Ampacity of the widths actually on the board (1 oz)
| width | ext ΔT=10/20 °C | int ΔT=10/20 °C |
|---|---|---|
| **0.2 mm** (all power tracks) | **0.74 / 1.01 A** | 0.37 / 0.51 A |
| 0.8 mm (motor drains) | 2.03 / 2.76 A | 1.02 / 1.38 A |
| 1.0 mm | 2.39 / 3.24 A | 1.20 / 1.62 A |

### 1c. Via ampacity (plated barrel, 25 µm plating ≈ JLCPCB)
| drill | ΔT=10 °C | ΔT=20 °C |
|---|---|---|
| 0.3 mm | 0.90 A | 1.22 A |
| 0.4 mm | 1.11 A | 1.50 A |
| 0.5 mm | 1.30 A | 1.76 A |

## 2. What is actually on the board (exact, `pcbnew`)

**Every power net is routed at 0.2 mm tracks** (the "route-thin-then-pour" method, docs/35). Capacity
is supposed to come from copper **pours**, not the traces. Pour inventory (filled area):

| net | pour | thin-track len | stitching vias | high-current pads on pour? |
|---|---|---|---|---|
| **GND** | In1 1389 (solid plane) + F 949 + B 822 + In2 603 mm² | 362 mm | 43 | yes (plane) — **OK** |
| **GNDA** | In1 324 mm² island | 78 mm | 6 | n/a (analog) — OK |
| **BAT+** | **In2 601 mm²** | 133 mm (F 14 / B 68 / In2 51) | **6** (3×0.4 + 3×0.3) | **NO — all 12 pads on F/B, pour is on In2** |
| **VSYS** | **B 304 + In2 11 = 316 mm²** | 136 mm (F 71 / B 65) | **10** (6×0.3 + 4×0.4) | **partial — only B-side diode/cap pads; source + connectors are on F** |
| **B-** | In2 66 mm² | 33 mm | 2 | (protection return) OK-ish |
| **VBUS** | **none** | 113 mm (F 23 / B 20 / In2 70) | 5 | **NO pour at all** |
| **M1–M4** | **none** | 0.2 mm + 0.8 mm mix | 1–2 each | **NO pour** |

M-net detail: M1 = 0.8 mm×12.1 + 0.2 mm×15.9; M2 = 0.8×10.8 + 0.2×8.0; **M3 = 0.8×4.5 + 0.2×20.0
(mostly thin, 1 via)**; M4 = 0.8×8.2 + 0.2×15.9.

## 3. Pour-backed or sole-path? — the real bottleneck is the pad→pour junction

The pours **exist and are electrically adequate as spreaders** (1 oz sheet R = 0.49 mΩ/sq → a 300–600 mm²
pour is effectively a bus bar). The problem is **how the high-current pads reach the pour**. All the
heavy SMD pads sit on F.Cu (or B.Cu); the BAT+/VSYS pours are on the *opposite/inner* layer, so each
pad reaches its pour only through a **0.2 mm stub + a few 0.3–0.4 mm vias**. That stub+via is the
**sole conductor** for the pad's entire current — the pour does not help upstream of it. Measured
stub lengths (nearest same-net stitching via to each choke pad):

| pad | role | current | nearest via | verdict |
|---|---|---|---|---|
| **Q6.2 (BAT+)** | protection FET drain — **full discharge I** | ≤10.5 A pk / 3–5 A cont | **5.59 mm** | 0.2 mm stub carries everything → **fuses; must fix** |
| **Q6.3 (VSYS)** | protection FET source — **full system I** | ≤10.5 A pk / 3–5 A cont | 1.22 mm | 0.2 mm stub + 1 via vs 0.74 A rating → **must fix** |
| CN5.1 (VSYS) | motor-1 V+ | 2–3 A | 4.07 mm | 0.2 mm stub, under-stitched → must fix |
| CN6.1 (VSYS) | motor-2 V+ | 2–3 A | 1.52 mm | under-stitched → must fix |
| CN7.1 (VSYS) | motor-3 V+ | 2–3 A | **0.00 mm** | via-in-pad — **OK** |
| CN8.1 (VSYS) | motor-4 V+ | 2–3 A | 3.29 mm | under-stitched → must fix |
| U10.5 (BAT+) | charger BAT | ≤1 A | 3.44 mm | charge current only — acceptable |

**Conclusion:** BAT+, VSYS, GND are *pour-backed* in area but **NOT** at the high-current pads — the
junctions are thin-stub + sparse-via. VBUS and M1–M4 are *sole-path traces* with no pour at all.

## 4. Per-net verdict

### BAT+ (cell ↔ Q6.2, full discharge current) — **MUST FIX**
601 mm² In2 pour is fine, but Q6.2 (where the whole pack current funnels into the protection FET) is
**5.6 mm of 0.2 mm trace away from the nearest via**. A 0.2 mm/1 oz trace = 0.74 A (ΔT10) and would
need **7.7 mm** for the 10.5 A peak (5.05 mm even at ΔT20). As a sole conductor a 50 mm 0.2 mm run at
10.5 A = **1.29 V drop, 13.5 W** — it fuses (~1 s, per docs/37). Total BAT+ via stitching = 6 vias ≈
6.0 A (ΔT10) / 8.1 A (ΔT20) **for the whole net, under the 10.5 A peak**, and almost none of it sits at
Q6.2. **Fix:** drop a **≥4× 0.4 mm via array directly at Q6.2** (and at the cell/charger entry) into
the In2 pour, and widen the Q6.2→via copper to **≥2.5 mm** (or a local F.Cu BAT+ pour bridging
Q6.2↔cell). Raise BAT+ via count to ≥10 with the copies concentrated at the choke.

### VSYS (Q6.3 → 4 motor connectors, full system current) — **MUST FIX (highest priority)**
The In2 VSYS pour is only 11 mm² (congested); VSYS lives on a **304 mm² B.Cu pour that only touches the
flyback-diode / decap pads**. The **source Q6.3 and connectors CN5/CN6/CN8 are on F.Cu** and reach the
B pour through 0.2 mm F stubs (1.2–4.1 mm) + only **10 vias net-wide**. At 5 A continuous a 71 mm F
0.2 mm run = **0.87 V, 4.4 W**; per-motor 2–3 A on 0.2 mm = 3–4× over the 0.74 A rating. A single
0.4 mm via (1.1–1.5 A) cannot pass a 2–3 A motor feed. **Fix:** (a) pour **VSYS on F.Cu** over the
Q6.3→CN5-8 motor region (cleanest — turns every F stub into pour), **or** widen each VSYS feed stub to
**≥2.5 mm (5 A) / ≥1.4 mm (3 A)**; and (b) add **≥3× 0.4 mm (or 0.5 mm) vias at Q6.3 and at each of
CN5.1/CN6.1/CN8.1** (CN7.1 already via-in-pad). This is exactly the docs/37 §4.3 power-finish item —
**it was not applied** (still 10 vias, no F VSYS pour).

### VBUS (USB-C → TP4056) — recommend, **not** must-fix
No pour, 0.2 mm only. But VBUS carries **USB charge current ≤1 A** (TP4056 program-set), not motor
current. 0.2 mm = 0.74 A (ΔT10) / 1.01 A (ΔT20) → marginal at ~1 A (≈14–18 °C rise). **Recommend**
widening the USBC1→D5/D6→U10 VBUS run to **0.5 mm** (1 A @ ΔT10) for margin; acceptable to fab as-is
if charge current is ≤0.8 A.

### M1–M4 (motor switched returns) — **MUST FIX**
Drains were partly widened to 0.8 mm (= 2.0 A @ΔT10 / 2.76 A @ΔT20 — adequate for ~2 A) but each net
still has **0.2 mm segments in series**, and **M3 is mostly 0.2 mm (20 mm) with a single via**. At the
2.6 A per-motor stall, 0.2 mm = 0.74 A → 3–4× over; a 20 mm 0.2 mm run at 2.6 A = 0.13 V, 0.33 W local
hot-spot. **Fix:** widen **all remaining 0.2 mm segments on M1–M4 to ≥1.0 mm** (2.4 A) — ideally
**1.2 mm** for the 2.6 A stall (1.12 mm IPC-min); give **M3 a 2nd 0.4 mm via** and finish its 0.8 mm
widen end-to-end. (No M-net pour is needed if the full run is ≥1.0 mm.)

## 5. Voltage-drop / temperature-rise summary (sole-path, 0.2 mm, 1 oz)
| segment | I | R | V-drop | P | result |
|---|---|---|---|---|---|
| BAT+ 50 mm @ 0.2 mm | 10.5 A | 123 mΩ | **1.29 V** | 13.5 W | fuses — pour MUST carry it |
| VSYS 71 mm F @ 0.2 mm | 5 A | 175 mΩ | **0.87 V** | 4.4 W | gross overheat |
| M-drain 20 mm @ 0.2 mm | 2.6 A | 49 mΩ | 0.13 V | 0.33 W | local hot-spot |
| (same on the 300–600 mm² pours) | — | <1 mΩ | <10 mV | <0.1 W | negligible — **pour is the fix** |

The pours make every drop negligible **once the current is in them** — so the entire remedy is to get
the current into the pour with adequate vias + short fat stubs, exactly as itemised in §4.

## 6. Verdict — **CONDITIONAL**
Copper *area* is sufficient (pours sized right); copper *connectivity at the high-current pads* is the
gap. None of this is a DRC item and none requires a redesign — all four fixes are local stub-widen +
via-array additions that preserve 0 unrouted / 0 shorts. The peak 10.5 A is a brief all-motor stall
(survivable on a pour, not on a 0.2 mm stub); the governing numbers are the 3–5 A system / 2–3 A
per-motor **continuous** currents, which the present 0.2 mm pad-to-pour junctions exceed by 3–5×.
Apply the §4 reinforcements before driving motors, then re-verify with `kicad-cli pcb drc`.
