# Light Dome — 4-Layer Re-Plan (2026-06-15)

**Why:** On 2 layers a *continuous* GND plane and *complete* signal routing are in direct tension at this
density (every B.Cu signal notches the plane). The deterministic router and even freerouting both leave
~80–100 opens, and a clean plane forces signals to fight for one layer. A flying **RF + 4-motor mixed-signal**
board is the textbook case for **4 layers** — it dissolves the tension permanently. Supersedes the 2-layer
plan in `19_PCB_2Layer_Plan.md` / `17_PCB_Layer_Stackup_Verdict.md`.

## Stackup (JLCPCB JLC04161H-3313 or equiv., 1.6 mm)

| Layer | Role | Copper |
|---|---|---|
| **F.Cu** (L1) | Signals + components + regional high-current pours (VSYS/motor, right) | 1 oz |
| **In1.Cu** (L2) | **Continuous GND reference plane** — never fragmented | 0.5 oz |
| **In2.Cu** (L3) | **Power plane** (+3V3 global; see split recommendation) | 0.5 oz |
| **B.Cu** (L4) | Signals + components | 1 oz |

Prepreg L1–L2 ≈ 0.21 mm sets microstrip impedance; core L2–L3 ≈ 1.06 mm; the two signal layers each
reference an adjacent plane (L1→GND, L4→PWR/GND) so **every trace has a tight return directly beneath it.**

## Net → layer assignment

- **GND** → solid **In1** plane (the reference). Every GND pad ties with one through-via — no routing, no
  islanding. (Implemented: In1 GND = 2138 mm², 81 pad-vias; 2 TDFN pins (U6) still want an EP-tie/microvia.)
- **+3V3** → **In2** plane (logic + sensors are fed everywhere). (Implemented: In2 +3V3 = 2006 mm², 30 pad-vias.)
- **VSYS / BAT+ / M1–M4 / B-** → regional **F.Cu pours** (high-current, localised to the right power/motor
  band — kept off the inner planes so In2 stays a clean +3V3 reference). Already poured (VSYS 206 mm² etc.).
- **+1V8** → short F.Cu trace (PMW3901 VDD only, <0.1 A).
- **GNDA** → small analog island (F+B over the sensors), single 0 Ω star to GND (R33) — unchanged.
- **All signals** (SPI, I²C, PWM, WS, status/INT/CS, USB pair) → **F.Cu + B.Cu** (two free routing layers).

### Recommended refinement — split In2
Make **In2 a split plane**: `+3V3` over the logic/sensor half (x ≲ 44 mm) and `VSYS` over the power/motor half
(x ≳ 44 mm). This gives the 5–12 A VSYS rail an inner copper plane too (lower impedance, better thermal) instead
of relying only on the F.Cu pour. Pour boundary on the empty band between the sensor cluster and the FET cluster.

## Via strategy
- Through-vias (0.3 mm drill / 0.6 mm) for GND→In1 and +3V3→In2 pad ties and for signal F↔B transitions.
- Inner planes auto-clear (anti-pad) around foreign-net vias on zone re-fill — verified 0 DRC.
- Stitch In1↔(F/B) GND-pour ground every ~10 mm + dense around the USB pair and sensors for return-path
  continuity and EMI.

## Routing plan (now SAFE to use a real router)
The 2-layer freerouting ban existed **only** because freerouting fragmented the single GND plane. On 4 layers
the GND plane is **inner and untouchable** — so signal routing on F.Cu/B.Cu cannot fragment it. Therefore:
1. Route the **USB 90 Ω pair** first on F.Cu over In1 (length-matched <0.5 mm, ESD D6 in-line) — manual/diff-pair.
2. Route **SPI** (MCU↔sensors) on F.Cu, **I²C/PWM/status/WS** spread across F.Cu+B.Cu.
3. Let **freerouting** (now permissible) or an **interactive pass** finish — two full signal layers + dedicated
   planes make this straightforward (the 2-layer congestion is gone).

## Status of the geometry (`curzor-final/imports/imported-epro-1/build/board_routed.kicad_pcb`)
**Done + verified:** 4-copper-layer stackup; continuous In1 GND plane; In2 +3V3 plane; GND/+3V3 pads tied to
planes (3 residual TDFN each); decoupling <3 mm (L5 PASS); regional power pours sized (L3 PASS); **0 DRC**
(4-layer-aware `lab/drc.py` + `lab/connectivity.py`). The 2-layer final is preserved as `board_2layer_final.bak`.
**Remaining:** the signal + regional-power routing on F.Cu/B.Cu (99 opens) — needs freerouting-on-4-layer
(the engine's pour/DSN path is currently hard-wired to 2 layers — `_pour_worker.LAYER_ID`, `freerouting.py` —
so reconfiguring it for 4 layers is the bounded next engineering step) **or** an interactive editor session.

## Fab notes
4-layer 1.6 mm, 1 oz outer / 0.5 oz inner (2 oz outer optional for the VSYS/motor pours), min track/space 0.15 mm,
min drill 0.3 mm. Controlled-impedance not required for USB Full-Speed at this length but confirm on the fab's
stack calculator if upgrading to HS.
