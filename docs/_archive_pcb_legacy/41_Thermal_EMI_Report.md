# 41 — Thermal + EMI/EMC Finishing Review (4-Layer, 55.1 × 35.1)

> Finishing review (NOT a redesign) of `kicad/route_tools/work/finalize/board.kicad_pcb`.
> Ground truth: `kicad-cli pcb drc` (relaxed.kicad_pro) + `pcbnew` real geometry — never a self-model.
> Builds on docs/33 (engineering model, thermal/GND strategy), docs/36 (L2/L3 power-pour lessons),
> docs/37 §3.1–3.3 (ground/power/SI verdicts), docs/38 (final 0-unrouted/0-short outcome).
> Date: 2026-06-29. Scope: motor-FET thermal, GND-plane continuity, λ/20 stitching, GNDA isolation,
> motor di/dt loops, USB/antenna EMI. **DRC at review: `viol=6 open=0 shorts=0` (5 USB-C
> solder_mask_bridge + 1 starved_thermal) — identical to the docs/38 baseline; no regression.**

## Verdict: **CONDITIONAL** — EMI fundamentals sound; thermal margin is prototype-grade, not production-hardened
No CRITICAL EMI/thermal defect found. The board is electrically safe (0 shorts), has a continuous
solid GND reference, adequate λ/20 stitching, a correctly star-tied analog island, and excellent
(1.5–3.5 mm) motor di/dt loops. The two real findings are **lean copper on the motor-drain (M1–M4)
current paths** and **lean power-via arrays at VSYS/BAT+ high-current pads** — both **transient-safe
for a prototype** and both **already flagged in docs/37 §3.2**. They are production-hardening items,
not fab-blockers, so per the finishing-review rule (no rerouting working nets unless CRITICAL) they
are recorded as recommendations, **must_fix is empty**.

---

## 1. Ground-plane continuity & reference integrity — **PASS**
| Layer | GND copper (mm²) | Note |
|---|---|---|
| In1.Cu | **1389.0** (+ GNDA island 324.5) | solid GND plane; docs/37 measured 99.96 % single island |
| F.Cu | 949.2 | GND flood over signal |
| B.Cu | 821.8 | GND flood over signal |
| In2.Cu | 603.0 | GND fill around the power pours |

In1 carries **1389 + 324.5 = 1713 mm² (≈88 % of the 1934 mm² board area)** of copper — a near-solid
reference under every F/B signal. All fast nets (SPI, USB_DM, WS2812 data) reference this unbroken
In1 plane. No mid-plane split crosses the digital signal band. **Continuous return path confirmed.**

## 2. λ/20 GND stitching density — **PASS (≈1.5× margin)**
43 GND stitch/return vias (0.6/0.3 mm + 0.6/0.4 mm). Nearest-neighbour spacing: **min 0.42 / median
4.00 / max 9.25 mm**. Governing criterion is the highest digital/switching harmonic (~500 MHz), λ/20 ≈
14.5 mm in FR4 (docs/37 §3.1). **Worst gap 9.25 mm < 14.5 mm** → compliant. (The 2.4 GHz radio is
inside the ESP32-C3-MINI-1U module's own IPEX/PCB antenna, not on board copper, so 2.4 GHz λ/20 does
not govern board stitching.) Optional: one extra via near the lone 9.25 mm gap tightens it to median.

## 3. GNDA analog island isolation — **PASS**
Single-point star tie at **R33 (GNDA pad1 142.25 ↔ GND pad2 143.75, 0 Ω link)**. GNDA serves the
quiet analog/optical set only: **U1 ToF (5 pads), U5 optical-flow (3), U8 IMU, U9 +1V8 LDO, R33 +
decaps C7/C8/C17–C24** — 15 parts, all sensor-side. 6 In1 GNDA-island stitch vias keep the island
low-impedance. **0 shorts proves the island bridges digital GND only at R33** (no second tie). Correct
analog/digital partitioning; sensor return currents do not share the noisy motor/charger GND path
except at the deliberate star point.

## 4. Motor di/dt switching loops — **PASS (excellent)**
Low-side AO3400 + SS54 flyback, all four FETs on F.Cu in a vertical row at x≈162.6:

| Ch | FET drain (M-net) | Flyback diode | drain↔diode loop |
|---|---|---|---|
| CH1 | Q1 (162.6, 98.5) | D1 (165.1, 98.5) | **3.50 mm** |
| CH2 | Q2 (162.6, 103.5) | D2 (160.0, 103.5) | **1.50 mm** |
| CH3 | Q3 (162.6, 108.5) | D3 (160.0, 108.5) | **1.50 mm** |
| CH4 | Q4 (162.6, 113.5) | D4 (165.1, 113.5) | **3.50 mm** |

Catch diodes are co-located with the FET drains → **tiny commutation loop area**, so the inductive
motor kick is clamped locally and radiated di/dt EMI is minimal. FET sources tie pad-2 directly to the
In1 GND plane (a massive heatsink + low-inductance return). This is textbook low-side-switch layout.

## 5. Motor-FET thermal & high-current copper — **CONDITIONAL (prototype-OK, harden for production)**
**AO3400 (SOT-23-3), gate at 3.3 V → Rds(on) ≈ 32 mΩ.** Source pad-2 = GND ties straight to the
1389 mm² In1 plane (good junction-to-ambient path).
- Per-channel peak (10.5 A total / 4 ch ≈ **2.6 A**): P = 2.6²·0.032 ≈ **0.22 W** → with GND-plane
  source spreading (θ_JA ≈ 150–200 °C/W) ΔT ≈ 33–44 °C → Tj well under 150 °C. **OK.**
- Worst case (≈2 motors stalled on one channel, ~5 A): P ≈ 0.8 W → ΔT could approach/exceed the Tj
  limit if sustained. This is the thermal ceiling — acceptable as a **transient stall**, a risk if a
  motor is held stalled for seconds.

**Drain copper is the weak link.** The M1–M4 nets (FET drain = full motor current) have **no pour** —
they are thin traces with long 0.2 mm segments in the main current path (measured):
| Net | total | width split (mm:length) | longest thin segment |
|---|---|---|---|
| M1 | 28.0 mm | 0.2:15.9 / 0.8:12.1 | 4.06 mm @0.2 In2 |
| M2 | 18.8 mm | 0.2:8.0 / 0.8:10.8 | 2.86 mm @0.2 F |
| M3 | 24.6 mm | 0.2:20.0 / 0.8:4.5 | 5.85 mm @0.2 B + 5.42 @0.2 F |
| M4 | 24.0 mm | 0.2:15.9 / 0.8:8.2 | **9.84 mm @0.2 In2** |

IPC-2221 (1 oz): 0.2 mm ≈ 1.5 A outer / ~1.0 A inner @ΔT 45 °C; 0.8 mm ≈ 4 A outer / ~2.7 A inner.
At the 2.6 A peak, the 0.2 mm segments exceed their 45 °C-rise rating — but **fusing current for
0.2 mm/1 oz is ≈10 A/1 s (docs/36 L3), so a sub-second stall transient will not fuse or fail.** The
VSYS *source* side of each motor (CN5–8.1) rides the **304 mm² B-layer VSYS pour on its own layer**
(no via needed) — that direction is well-sized; only the drain return is thin.

**Hot-part spread (docs/33 Thermal):** U10 charger, LDO1/U9 regulators, Q5/Q6 protection FETs and the
four motor FETs are physically separated and kept off the sensor island — confirmed by placement.
Charger/protection at right, regulators centre-right, sensors centre. Good thermal zoning.

## 6. Power-distribution pours & via transitions — **CONDITIONAL**
Route-thin-then-pour is correctly applied (docs/36 L2/L3): BAT+/VSYS/B- carry current in copper pours,
not the 0.2 mm escape traces.
| Pour | layer | area | role |
|---|---|---|---|
| BAT+ | In2 | 601.3 mm² | cell→protection→VSYS bus |
| VSYS | B | 304.5 mm² | motor/system rail (CN5–8 sit on it) |
| B- | In2 | 65.7 mm² | protection FET source |
| VSYS | In2 | 11.1 mm² | (small — congested) |

Pad→pour via transitions at the 10.5 A path are **lean** (matches docs/37 §3.2):
`Q6.3 VSYS` 1 via @1.22 mm, `CN5.1` nearest via 4.07 mm (0 within 1.5 mm), `CN8.1` 3.29 mm, `U10.5
BAT+` 3.44 mm. CN5–8 VSYS are same-layer on the B pour so they conduct without a via, but **Q6.3 (the
FS8205A protection FET passing the whole VSYS current) leans on a single via into the In2 fill** — add
a 2–3 via array there for production current margin.

## 7. USB & antenna EMI — **CONDITIONAL (minor, FS-USB)**
- **Antenna:** ESP32-C3-MINI-1U-N4X onboard IPEX/PCB antenna — RF is module-internal; no U.FL, no
  board 2.4 GHz traces; antenna keep-out N/A (docs/33). In1 solid GND under the module edge provides
  the module's required ground. **OK.**
- **USB_DM:** clean 18 mm on F over solid In1 GND, 0 vias — good controlled return (docs/37 §3.3).
- **USB_DP:** detours through B/In2 via 3 vias (skew ~4 mm) → **return-path discontinuity + broken
  90 Ω diff geometry.** ESP32-C3 USB is **Full-Speed (12 Mbps)** so it functions and the harmonic
  content is low, but recoupling DP with DM on F over In1 is the #1 EMI/SI polish item.
- **Crosstalk:** gate-drive/PWM run 0.58–0.66 mm from SPI/CS in the motor↔sensor band (docs/37 §3.3) —
  widen spacing if convenient during interactive finish; not an EMI compliance blocker at these edge
  rates.
- **USB-C solder-mask bridges (5):** footprint-inherent 0.5 mm-pitch Type-C slivers (VBUS/GND share
  the connector F.Mask aperture) — JLCPCB-manufacturable, not an EMI/thermal issue.

---

## Recommendations (production-hardening; none block a prototype fab)
1. **Widen the M1–M4 drain current paths** to ≥1.0 mm (esp. the 9.84 mm M4 In2 haul and the M3 0.2 mm
   segments) OR add a small M-net pour per channel — closes the only real thermal gap. (docs/37 §3.2.)
2. **Add a 2–3 via array at Q6.3 (VSYS)** and 1 extra via each at CN5/CN8 VSYS for high-current margin.
3. **Recouple USB_DP with USB_DM on F.Cu** over In1 (drop the 3-via B/In2 detour) — restores diff
   return path. (docs/37 §4.2.)
4. Optional: one GND stitch via near the 9.25 mm gap; resolve the cosmetic U7.1 single-spoke
   starved-thermal (U7.1 already has redundant GND via the In1 plane — non-functional).

## Conclusion
EMI/EMC posture is **strong**: continuous In1 GND reference, λ/20-compliant stitching, properly
star-tied GNDA island, tight motor di/dt loops, module-internal RF. Thermal is **adequate for
prototype/transient operation** with a documented ceiling under sustained multi-motor stall; the fix
(wider drain copper + a few power vias) is bounded and known. **CONDITIONAL** — fab the prototype as
is; apply the four recommendations before driving motors at sustained high load / before production.
