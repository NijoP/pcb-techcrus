# 26 — PCB 2-Layer Re-Plan @ 100 × 50 mm (stitched ground, full route)

> 🔄 **2026-06-17** — Client decision: stay **2-layer**, board outline may grow. Outline locked at
> **100 × 50 mm**. This doc **supersedes the 4-layer path** (`25_PCB_4Layer_Replan.md`) and the
> original solid-plane 2-layer plan (`19_PCB_2Layer_Plan.md`, which targeted 70 × 35 mm and could
> not close). The 4-layer geometry remains a valid fallback if the 2-layer route ever fails.
> **Status: BUILT + ROUTED 2026-06-17 — 51/57 nets connected, 14 opens, 1 DRC** (honest outcome in
> `DELIVERY.md` "2026-06-17" section). Freerouting converged to 24 unrouted (0 violations); USB-C
> relocation → 17; per-net power pours + stitched GND → 14. **Residual = USB-C D+/D- connector fanout (4)
> + high-fanout power/gnd pad ties (10) — interactive finish (the §7 fallback), NOT a board-size problem.**

---

## 0. The decision and the one hard truth

The client wants a **2-layer** board and has lifted the size cap. The earlier 70 × 35 mm board
could not reach 0 unrouted on 2 layers, and the fix was *not* simply "make it bigger" — it was
removing the constraint that made it impossible.

**On 2 layers you cannot simultaneously have:**
- **(A)** a perfectly solid, uninterrupted B.Cu ground plane, **and**
- **(B)** every net routed (0 unrouted).

The original brief (and `19_PCB_2Layer_Plan.md`) demanded (A): signals on F.Cu only, B.Cu = solid
GND. Routing ~268 pad-to-pad connections on essentially **one** layer is single-layer routing of a
dense netlist — that does not close, and a bigger board does not rescue it (single-layer routing
needs <~15 % density *and* a near-planar netlist; this netlist is neither).

**The unlock — relax (A):**

> **B.Cu becomes a via-stitched GND pour, signals route on BOTH layers.** The ground is no longer a
> single uninterrupted sheet; it is a low-impedance stitched ground. This is standard, correct
> 2-layer practice and is electrically adequate for this board's fastest signals
> (SPI ≈10 MHz, I²C 400 kHz, USB-FS 12 Mbps, motor PWM ≈20 kHz). None of these need an
> uninterrupted reference plane provided the stitching and local return paths are disciplined.

With (A) relaxed and the board at 23 % density, **0 unrouted on 2 layers is readily achievable.**

---

## 1. Outline & routability budget

| Parameter | Value |
|---|---|
| Outline | **100 × 50 mm** (2:1 landscape) |
| Area | 5000 mm² |
| Component courtyard (fixed) | ≈ 1130 mm² |
| **Courtyard density** | **22.6 %** |
| Layers | 2 (F.Cu + B.Cu) |
| Stackup | 1.6 mm FR4, 1 oz (35 µm) Cu both sides, HASL/ENIG |
| Corner radius | 2.0 mm (4× rounded) |
| Edge keep-out (copper → edge) | 0.5 mm; pour pulled back 0.5 mm with edge guard-ring stitching |

**Why 100 × 50 is "safe":** 2-layer auto-route completion tracks courtyard density. The reliable
sweet spot is ~25–30 %; 22.6 % sits comfortably below it, leaving headroom for **both** the routing
channels **and** a large contiguous GND pour. The 2:1 aspect preserves the project's core
partition (quiet logic LEFT / sensors CENTRE / noisy power+motors RIGHT).

Reference points (all 2:1): 70×35 = 46 % (fails) · 80×40 = 35 % (tight) · 90×45 = 28 % (sweet spot)
· **100×50 = 23 % (chosen, comfortable)**.

---

## 2. Floorplan — bands on the 100 × 50 canvas

Origin top-left, X→right (0–100), Y→down (0–50). Keep the proven region order; spread it across the
larger canvas so each block gets margin and the inter-region channels widen.

```
X:  0 ─────────── 33 ───────────── 67 ─────────── 100
    │  QUIET LOGIC │   SENSORS       │ POWER + MOTORS │
    │  (LEFT)      │   (CENTRE)      │ (RIGHT)        │
    ├──────────────┼─────────────────┼────────────────┤
Y0  │ A: ESP32-C3  │ B: IMU / optic  │ E: charger,    │
    │   module,    │   -flow / ToF,  │   protection,  │
    │   decaps,    │   GNDA island,  │   fuel gauge,  │
    │   expander   │   1V8 LDO       │   LDO (3V3)    │
Y50 │ F: latch/    │ C: RGB dome     │ G: 4× motor    │
    │   misc logic │   WS2812B ×2    │   drivers      │
    └──────────────┴─────────────────┴────────────────┘
    USB-C: bottom edge, LEFT band (charge+program reaches ESP32 + charger)
```

- **LEFT (0–33 mm):** ESP32-C3-MINI module (antenna/IPEX toward the left/top edge, keep-out clear),
  its decoupling, the PCF8574 expander, latch/logic. Quiet digital — kept away from motor noise.
- **CENTRE (33–67 mm):** sensors — ICM-42688-P (SPI), PMW3901 + 1V8 LDO (SPI), VL53L4CD (I²C). The
  **GNDA analog island** lives here, tied to GND by a single 0 Ω star (R33). RGB dome below.
- **RIGHT (67–100 mm):** all the noisy/high-current parts — TP4056 charger, DW01A+FS8205A
  protection, MAX17048 fuel gauge, ME6211 3V3 LDO, and the 4 motor channels (AO3400A + SS54). Motor
  connectors and the battery connector exit the right edge.
- **USB-C:** bottom edge of the LEFT band, opening to the board edge (program + charge path runs to
  the ESP32 and across to the charger on the right via a wide VBUS trunk along the bottom edge).

> Placement is **pin-aware** (decap on the IC power pin, gate-R at the FET gate) and **rotated to
> current flow**, exactly as the 70×35 placer did — just spread over the bigger canvas. Connector
> footprints inflate +1 mm (pad bbox underestimates the shell).

---

## 3. Grounding strategy (the heart of the plan)

This is what makes 2-layer full routing legal.

1. **GND pour on BOTH layers**, flooded after signal routing, priority-tiled so it backfills every
   gap. Thermal-relief spokes on through-hole/large pads; solid connect on SMT GND pads.
2. **Stitching vias** tie the F.Cu and B.Cu GND pours into one low-impedance ground:
   - **~5 mm grid** across the general pour.
   - **Densify to ~2.5 mm** alongside the SPI bus and the USB pair, and around any signal trace
     that has to hop layers (place a GND return via within ~1–2 mm of the signal via).
   - **Edge guard ring:** a row of stitch vias ~0.5 mm in from the board outline, ~5 mm pitch, to
     contain edge fields.
   - Estimated stitch-via count: **~140–200** (5000 mm² / 25 mm² grid ≈ 200 sites, minus component
     keep-outs).
3. **GNDA analog island** under the sensors (ICM/PMW3901/VL53L4CD analog returns). Poured on both
   layers within the centre band, **isolated** from the main GND pour except for the **single 0 Ω
   star tie (R33)**. Do **not** stitch GNDA to GND anywhere else; do **not** let a main-GND trace or
   pour bridge the moat.
4. **Return-path discipline:** every fast trace (SPI, USB) must have GND pour (or a GND trace)
   directly beneath/beside it on the other layer for its whole length. When such a trace changes
   layers, a GND stitch via accompanies the signal via so the return current is never orphaned.

---

## 4. Net → layer & routing strategy

57 nets. General rule: **route on whichever layer keeps the GND pour most intact locally**; treat
F.Cu as the primary signal layer and B.Cu as primary GND, but freely use B.Cu for signal jumps
where F.Cu is congested — the stitched pour tolerates it.

| Net group | Nets | Layer preference | Notes |
|---|---|---|---|
| **USB-FS pair** | USB_D+, USB_D− | F.Cu, kept together | ~90 Ω-ish, length-match loosely (FS is forgiving), GND beneath whole run, ESD parts inline at the connector |
| **SPI bus** | SCK, MOSI, MISO, CS_IMU, CS_PMW | F.Cu, bus-routed centre band | shortest possible; GND-adjacent; group the 5 lines; CS lines may drop to B.Cu |
| **I²C bus** | SDA, SCL | either layer | 400 kHz, relaxed; pull-ups near the expander; daisy to ToF/fuel-gauge/expander |
| **+3V3 rail** | +3V3 | wide trunk, both layers | LDO (right) → centre → left; 0.5–0.8 mm trunk, fan to decaps |
| **VSYS rail** | VSYS | widest trunk | battery → protection → charger/fuel-gauge → LDO + motors; **0.8–1.0 mm**, right-band trunk |
| **VBUS (5 V)** | VBUS | wide trunk, bottom edge | USB-C (left) → TP4056 (right): 0.5 mm along the bottom edge |
| **+1V8 rail** | +1V8 | short, local | PMW3901 LDO (U10) → PMW3901 only; keep tiny |
| **Motor drives** | 4× gate, 4× phase | RIGHT band, short & fat | gate traces short to AO3400A; motor-phase + flyback (SS54) traces 0.5 mm; keep noise boxed in the right band |
| **LED data** | WS2812B DIN/DOUT | centre→dome | series-terminated; short |
| **GND / GNDA** | GND, GNDA | pour (both layers) | §3 |

**Trace widths (IPC-2221, 1 oz, 10 °C rise) — authoritative table in `22_PCB_Routing_Rules_and_Plan.md`:**

| Class | Width | Carries |
|---|---|---|
| Signal (default) | 0.20 mm (8 mil) | logic, SPI, I²C, LED data |
| Small power / +1V8 | 0.30 mm | sensor rails |
| +3V3 trunk | 0.50–0.80 mm | logic + sensor 3V3 |
| VBUS / charge | 0.50 mm | TP4056 ≤1 A |
| **VSYS trunk** | **0.80–1.00 mm** | battery + motor supply (highest current) |
| Motor phase | 0.50 mm | per-channel motor current |

Clearance: **0.20 mm** signal-signal / signal-pour (matches the 70×35 DRC ruleset; 23 % density
means we are not clearance-limited).

---

## 5. Via plan

- **Signal vias:** 0.3 mm drill / 0.6 mm pad, used wherever a signal hops layers. Estimate ~80–140.
- **Stitch vias:** same size, the ~140–200 from §3.
- **Total via budget:** ~250–340 — comfortably manufacturable on a 2-layer board at this size.
- Keep vias out of pads (no via-in-pad on this build), ≥0.25 mm via→track clearance.

---

## 6. Route order (sprint plan for the future build)

Mirror the agile loop that worked before; each step ends with **screenshot + DRC + connectivity**.

0. **Place** at 100 × 50 (region plan §2), pin-aware decaps, verify 0 pad/spacing violations.
1. **Power first** — VSYS, +3V3, VBUS, +1V8 trunks (widest, hardest to reroute later).
2. **USB pair** — D+/D− with GND beneath, ESD at connector.
3. **SPI bus** — centre band, short, GND-adjacent.
4. **I²C + slow signals** — SDA/SCL, LED data, misc logic.
5. **Motor channels** — right band, short & fat, noise contained.
6. **GND pour both layers + stitch vias** (§3), GNDA island + R33 star tie.
7. **Convergence** — fill, re-pour, re-DRC; surgically fix the few residual violators (do **not**
   re-tune globally — that oscillates, per the placement lessons).

---

## 7. Router choice

- **Primary: freerouting** (Java autorouter). It was banned on the old 2-layer plan *only* because
  it fragmented the solid GND plane. With the plane relaxed to a **stitched pour**, fragmentation is
  expected and acceptable — **freerouting is un-banned for this path.** Run it 2-layer with the
  net-class widths above, then pour GND and stitch.
- **Fallback: interactive routing** in EasyEDA/KiCad UI if freerouting leaves a handful of opens.
- **Not the deterministic maze** — it is a tap-finisher, empirically proven unable to route this
  board from scratch on 2 *or* 4 layers. Use it only to clean up isolated taps post-freerouting.

---

## 8. Risks & mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| GND pour fragments into islands near the dense centre | Medium | dense stitch grid (2.5 mm) in the centre; verify continuity with the lab connectivity tool (4-layer flag off) |
| SPI return path crosses a pour gap | Medium | keep SPI on F.Cu with B.Cu GND beneath whole run; accompany any SPI via with a GND stitch via |
| GNDA moat accidentally bridged | Low | single R33 tie only; lab audit must show GNDA as one island tied at exactly one point |
| VSYS/motor trunk under-width → heat | Low | 0.8–1.0 mm VSYS, 0.5 mm motor phase per IPC-2221 |
| Freerouting still leaves a few opens | Low at 23 % | interactive finish; board is now spacious enough to hand-route the remainder |

---

## 9. Definition of done (for the future build — not yet executed)

- [ ] 57/57 nets connected, **0 unrouted** (lab connectivity audit over real copper geometry)
- [ ] **0 DRC** violations (full-geometry DRC, both layers)
- [ ] GND pour continuous on both layers, via-stitched (≤5 mm grid, ≤2.5 mm by SPI/USB)
- [ ] GNDA = single island, tied to GND only at R33
- [ ] USB pair GND-referenced for its whole length
- [ ] Decoupling caps < 3 mm from their IC power pins (carry over the 70×35 fix)
- [ ] Power trunks meet IPC-2221 widths
- [ ] Manufacturing files exported (Gerber/drill/IPC-356) + screenshot
- [ ] `DELIVERY.md` updated with the 2-layer verdict; memory saved

---

## 10. What changes vs. the 4-layer plan (`25_PCB_4Layer_Replan.md`)

| | 4-layer plan (25) | **2-layer plan (this doc)** |
|---|---|---|
| Outline | 70 × 35 mm | **100 × 50 mm** |
| Layers | 4 (F.Cu / In1 GND / In2 +3V3 / B.Cu) | **2 (F.Cu + B.Cu)** |
| Ground | continuous inner plane | **stitched pour both layers** |
| Power | inner +3V3 plane (split VSYS/3V3) | **wide trunks on both layers** |
| Router | freerouting (inner plane safe) | **freerouting (pour stitched, fragmentation OK)** |
| Cost | higher (4-layer fab) | **lower (2-layer fab), larger board** |
| Status | foundation built, signals unrouted | **plan only — chosen path forward** |

The 4-layer geometry already built in `curzor-final/imports/imported-epro-1/build/` is preserved as
the fallback. This 2-layer @ 100×50 plan is the path the client chose; execute §6 when greenlit.
