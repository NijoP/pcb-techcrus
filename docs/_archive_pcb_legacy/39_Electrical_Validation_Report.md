# 39 — Light Dome 4-Layer: Electrical Validation Report (55×35)

> Finishing-phase electrical review of the routed, schematic-parity-clean board
> `kicad/route_tools/work/finalize/board.kicad_pcb` (4-layer, 55.1×35.1 mm, 1 oz).
> Ground truth = `kicad-cli pcb drc` (`route_tools/drc.sh`) + `pcbnew` real geometry.
> Builds on docs/33 (engineering model), docs/36 (routing lessons), docs/37 (routing report),
> docs/38 (finish + final outcome). **This is a validation pass, not a redesign** — no parts
> moved, no working nets rerouted.

## DRC baseline (unchanged from docs/38 v6)
`viol=6 open=0 shorts=0 :: {solder_mask_bridge: 5, starved_thermal: 1}`. All 6 are documented
non-functional footprint/pour artifacts (5× USB-C 0.5 mm-pitch Type-C mask bridges, 1× U7.1 GND
single-spoke thermal with redundant plane/pour ties). 0 unrouted, 0 shorts. **Electrically safe —
no net-to-net bridges.**

## Verdict: CONDITIONAL PASS
Topology is textbook-correct across every required subsystem. The single blocker is **power
current-capacity on the ~10.5 A motor discharge path** — the highest-current pads connect to the
In2/B power pours through long thin (0.2 mm) F-layer stubs with sparse stitching vias. This is the
exact open item flagged but not closed in docs/37 §3.2 and docs/36 L3 ("add via arrays at CN5-8 +
Q6.3; widen drains"). The fix is bounded, non-destructive (add stitching vias into pours that
already cover the area) and keeps 0-unrouted / 0-shorts.

---

## 1. Ground integrity — PASS (strong)
- **In1.Cu = solid GND plane, 99.96 % single island**: filled 1389.0 mm², largest island
  1388.45 mm², remainder two inert 0.27 mm² slivers. A genuine continuous return reference.
- **GNDA analog island** (324.5 mm² on In1) under the optical-flow/ToF sensors, single-point
  star-tied (0 shorts ⇒ exactly one bridge to GND). U9 1.8 V LDO references GNDA — correct for the
  PMW3901 analog supply.
- **F/B GND floods** span the full board (949 / 822 mm²); In2 GND fill 603 mm². **43 GND stitching
  vias.**
- **Return paths:** motor low-side FET sources (Q1-4.2 = GND) sit directly over the In1 plane —
  shortest possible di/dt return for the switching node. Sensor/logic returns drop into the same
  plane. Clean.

## 2. Power distribution — CONDITIONAL (capacity finish required)
Design philosophy is *route-thin-then-pour* (docs/36 L3): 0.2 mm traces give connectivity, copper
**pours** carry current. Pours are present and cover the right regions:
- **BAT+** In2 pour 601.3 mm² (x[133.3,174.3] y[89,120.5] — covers the Q6 load switch).
- **VSYS** B pour 304.5 mm² (covers CN5-8) + In2 11.1 mm² (small/congested, as docs/37 noted).
- VBUS has no pour (correct — charge path is ≤1 A via TP4056).

**Topology PASS:** USB-C VBUS → D5 (SS14) OR-into-VSYS and → U10 (TP4056) → BAT+; **Q6 (AO3401A
P-FET) high-side load switch BAT+→VSYS** (gate = P_GATE); LDO1 (3.3 V from VSYS), U9 (1.8 V from
+3V3 → GNDA).

**Capacity DEFECT (the must-fix):** every high-current pad is on **F.Cu** while BAT+/VSYS pours are
on **In2/B** — so each needs a via to reach its pour, and several do not have one nearby. All
BAT+/VSYS tracks are 0.2 mm (IPC-2221 1 oz ext ≈ 0.74 A @10 °C rise; ~2.6 A/channel would imply a
>100 °C rise on an unrelieved 0.2 mm trace):

| Pad | Net | Carries | Nearest same-net pour via | Risk |
|---|---|---|---|---|
| **Q6.2** | BAT+ | full discharge (≤10.5 A pk) | **5.59 mm** | full current rides ~5.6 mm of 0.2 mm F trace |
| Q6.3 | VSYS | full discharge | 1.22 mm | marginal |
| **CN5.1** | VSYS | motor-ch high side | **4.07 mm** | per-channel feed on 0.2 mm F |
| **CN8.1** | VSYS | motor-ch high side | **3.29 mm** | per-channel feed on 0.2 mm F |
| CN6.1 | VSYS | motor-ch high side | 1.52 mm | borderline |
| CN7.1 | VSYS | motor-ch high side | 0.00 mm | OK (has via) |
| U10.5 | BAT+ | charge ≤1 A | 3.44 mm | OK at 1 A |

Motor M-node drains (M1-M4) are correctly widened to **0.8 mm** (≈2 A ext) — the low-side leg is
fine; the **high-side VSYS feed and the BAT+→Q6 input are the undersized links.** Because the In2
BAT+ pour and B VSYS pour already underlie these pads, the remedy is to **drop stitching vias from
the F pads/stubs onto those pours** (and optionally fatten the short full-current F stubs to
≥0.5 mm). No component moves, no signal reroute.

## 3. Motor low-side driver channels ×4 — PASS (topology)
Each channel is identical and correct (AO3400A N-FET, low-side):
- FET: gate = Qx_G, **source = GND** (pad 2), **drain = Mx** (pad 3).
- Gate drive: **470 Ω series** (R3/R5/R7/R1) PWMx→Qx_G + **100 kΩ pulldown** (R4/R6/R8/R2)
  Qx_G→GND. The pulldown guarantees the FET is **off during MCU boot/reset** — no spurious motor
  spin. Good practice.
- **Flyback diode SS54** (D1-4): anode = Mx, cathode = VSYS — correct freewheel polarity for the
  inductive kick; co-located with the FET (tight di/dt loop).
- Snubber/local cap (C3-6) Mx↔VSYS. Motor across VSYS (CN5-8.1) and drain (CN1-4.1).
- (Note: the 10.5 A high-side feed for these channels is the §2 capacity item.)

## 4. Protection — PASS
- **Cell protection — DW01A (U11) + FS8205A (Q5):** 1S low-side topology. Cell+ → BAT+ (straight
  through); cell− → **B-** → FS8205A dual-N-FET (common-drain mid-node) → **GND** (pack−); DW01A
  senses B-/VDD and drives both gates (OD/OC). Over-charge / over-discharge / over-current
  protection correctly placed in the pack-negative path. (Internal net labels "Q7_*" are cosmetic
  schematic names, not a connectivity error.)
- **USB ESD — USBLC6-2SC6 (D6):** clamps USB_DP, USB_DM and VBUS to GND, sitting on the D± lines
  between USB-C and the ESP32 — correct TVS placement.
- **Input — D5 (SS14 Schottky):** reverse/OR-ing diode VBUS→VSYS (run-while-charging). Charger
  TP4056 (U10) with PROG/STAT/TEMP intact.

## 5. Decoupling — PASS topology, RECOMMEND return-via tightening
25 decoupling caps identified, all connected to their rail + GND. They sit on the F/B GND floods
(tied to the In1 plane), so they are electrically good. However the **GND return via is far from
many decap GND pads** — the HF return loop traverses the surface flood several mm before reaching
the plane:

- Worst: C32 6.45 mm, C9 5.17 mm, C13 5.17 mm, C14 4.49 mm, C10/C2 4.01 mm; ~20 of 25 caps > 2 mm.
- Only ~5 caps have a GND via ≤1.6 mm.

Not function-breaking (caps are connected), but it raises decoupling loop inductance / EMI. For
production margin, **drop a GND via within ≤1 mm of each primary IC decap GND pad** (ESP32, the
sensor cluster, the regulators). MEDIUM / quality — recommend, do not block.

## 6. Other observations (non-blocking, component/frozen-schematic level)
- **Q6 (AO3401A)** continuous Id ≈ 4 A in SOT-23; the 10.5 A is a distributed, transient motor-stall
  peak with pour heatsinking — acceptable, but verify thermals if sustained stall is expected
  (component selection, frozen schematic).
- PWM to the motor gates is sourced via the design's approved path; schematic parity = 0 errors, so
  not re-litigated here.

---

## Must-fix (CRITICAL, electrical)
**Strengthen the ~10.5 A discharge path with stitching vias into the existing power pours** — no
parts move, no signal nets reroute, keeps 0-unrouted / 0-shorts:
1. **BAT+:** add ≥2 stitching vias at/adjacent to **Q6.2** dropping onto the In2 BAT+ pour (pour
   already covers it). Optionally widen the Q6.2 full-current F stub to ≥0.5 mm.
2. **VSYS:** add stitching vias at **Q6.3, CN5.1, CN6.1, CN8.1** dropping onto the B VSYS pour
   (already covers the connector region); grow the In2 VSYS pour if room allows.
3. Re-verify with `route_tools/drc.sh` (expect unchanged `open=0 shorts=0`).

## Recommend (non-blocking)
- Tighten decoupling: GND via ≤1 mm from each primary IC decap GND pad (EMI margin).
- Accept the 5 USB-C mask bridges + U7.1 thermal (documented manufacturable artifacts).
