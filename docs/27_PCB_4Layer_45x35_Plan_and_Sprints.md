# 27 — Light Dome 45×35 mm 4-Layer PCB — Plan & Sprints

**Date:** 2026-06-20 · **Engineer hat:** 20-yr senior HW + senior SW · **Companion docs:**
`docs/LEARNING_PCB_Design_and_KiCad_Routing.md` (the fundamentals bible) +
`curzor-final/imports/imported-epro-1/PCB_DESIGN_RULES.md` (JLCPCB number sheet).

> **Mandate (client, verbatim intent):** a *practically working* **45×35 mm, 4-layer** PCB, **test
> pads**, **components properly aligned on top AND bottom**, **large (high-current) traces on top &
> bottom**, **other (signal) traces routed through the inner layers**, to **JLCPCB** standards.
> Routed **deliberately, as an engineer — not by a blind autorouter.** Result: a neat, visually
> clean, manufacturable board.

---

## 1. Client requirement → engineering spec

| Item | Client ask | Engineering spec |
|---|---|---|
| Size | 45 × 35 mm | Rect outline 45.0 × 35.0 mm, origin (0,0) |
| Layers | 4 | F.Cu / In1.Cu / In2.Cu / B.Cu, 1.6 mm JLCPCB FR4 |
| Components | aligned, top + bottom | Double-sided, grid-aligned, like-orientation, edge parts on edges |
| Big traces | top & bottom | Power nets (BAT+, VSYS, +3V3, M1–M4) as **wide traces / pours on L1 & L4**, 2 oz outer |
| Signals | inner layers | SPI, I²C, USB D±, GPIO, sensor INT/CS on **L2 & L3** (shielded stripline) |
| Test pads | required | TP1–TP8 (1.0 mm, bare copper, ≥2.54 mm pitch, ≥3.175 mm off edge, one side, not under parts) |
| Fab | JLCPCB | All features ≥ §9 of the learning doc; pre-flight jlcdfm.com |

**Board content (from `design/parts.yaml` + `build_sheet.md`):** 121 parts / 62 nets / ~350 pads.
Key ICs U4 ESP32-C3-MINI-1U (WiFi/IPEX), U5 PMW3901 (optical flow), U8 ICM-42688-P (IMU/SPI),
U1 VL53L4CD (ToF/I²C), U7 PCF8574T (I²C expander), TP4056 charger, DW01A+FS8205A protection,
ME6211 LDO, MAX17048 fuel gauge; 6× AO3400 motor FETs + 4× SS54 flyback; 2× WS2812B dome LED +
4× status LED; USB-C, 1S LiPo, tactile switch, 8 motor connectors.

---

## 2. THE STACKUP DECISION (and why) — *this drives everything*

The committed engine used the **classic SIG / GND-plane / PWR-plane / SIG** stackup (signals on the
outer layers, solid planes inside). The client has now specified the **inverse**: large current on
the outer copper, signals on the inner copper. Both are valid 4-layer philosophies; here is the
honest engineering comparison and the decision.

**Adopted stackup (honors the client literally):**

| Layer | Copper | Role |
|---|---|---|
| **L1 F.Cu (top)** | 1 oz (2 oz option) | Components + **high-current traces/pours** (BAT+, VSYS, +3V3, motor rails) + **GND pour** filling all remaining area |
| **L2 In1.Cu** | 0.5 oz | **Signal layer A** (route N–S bias) + GND pour fill in unused area |
| **L3 In2.Cu** | 0.5 oz | **Signal layer B** (route E–W bias, orthogonal to L2) + **VSYS/power pour reinforcement** + GND fill |
| **L4 B.Cu (bottom)** | 1 oz (2 oz option) | Components + **high-current return/power traces/pours** + **GND pour** |

**Why this satisfies the client AND stays EMC-sound:**
- Large traces on **outer** (L1/L4) ✓; signals on **inner** (L2/L3) ✓; components both sides ✓.
- Inner signals sit between the L1 and L4 **GND pours** → they behave as **shielded stripline**
  (lower radiation than outer microstrip) *provided the outer GND pours stay continuous under the
  fast nets* — so the discipline is: keep the outer GND pour unbroken beneath every inner signal,
  and **stitch L1↔L2↔L3↔L4 grounds densely** (λ/20 ≈ 3 mm at the radio, ≤2 mm by the motor FETs,
  5–8 mm edge cage). See learning doc §7.
- ~10 A is carried by **2 oz outer power copper + the L3 VSYS pour, stitched in parallel** with via
  arrays sized to current (learning doc §3.4): 10 A → ≥15× 0.3 mm or ≥6× 0.5 mm vias, +50 % margin.

**Honest tradeoff (recorded, not hidden):** a dedicated **solid inner GND plane** (the classic
stackup) is marginally superior for both the 10 A path and RF return continuity, because outer
copper is interrupted by component pads. We mitigate with continuous outer GND pour + heavy
stitching + 2 oz outer. *If the client later prefers the classic SIG/GND/PWR/SIG, it is a config
flip in `curzor.toml [stackup]` + a re-pour — the placement and routing effort carry over.*

---

## 3. Why 4-layer at 45×35 (the current budget — unchanged, validated)

Peak load ≈ **10.5 A** (4 motor channels stalling + WiFi TX + dome), running ≈ 5 A (from
`docs/05_Power_Architecture.md` — measured, not invented). 10 A on 1 oz needs a **7.7 mm** trace —
impossible on a 2-layer 45×35. 4-layer solves it: wide 2 oz outer power copper + an inner VSYS
reinforcement pour, both stitched, carry it; two inner signal layers let the board stay at the
client's 45×35 (≈1575 mm², ~36 % courtyard double-sided — comfortably routable *deliberately*).

---

## 4. Acceptance criteria (the definition of "done", verified on REAL geometry)

| # | Criterion | Target | How verified |
|---|---|---|---|
| A1 | Board outline | 45.0 × 35.0 mm | pcbnew geometry |
| A2 | Placement | 121/121, **0 courtyard overlaps**, double-sided, edge parts on edges | `lab` audit (real bbox) |
| A3 | Test pads | TP1–8 present, 1.0 mm, bare copper, spacing/edge OK | geometry check |
| A4 | Routing | **0 unrouted**, or a *documented* residual with the exact net list + why | pcbnew connectivity (ground truth) |
| A5 | Layer discipline | power nets on L1/L4 wide; signals on L2/L3 | per-net layer audit |
| A6 | DRC | **0 violations** at JLCPCB 4-layer rules (≥0.15 mm trace/space, 0.3 drill) | `kicad-cli pcb drc` |
| A7 | Current | 10 A path = 2 oz outer + L3 pour + ≥15 via stitches | copper + via audit |
| A8 | EMC | continuous outer GND, λ/20 stitching at radio, ≤2 mm by FETs, edge cage, 20H | pour + stitch audit |
| A9 | DFM | passes jlcdfm.com (traces/mask/drill/silk/assembly) | browser DFM (chrome-devtools) |
| A10 | Manufacturing | 4-layer Gerbers + drill + BOM + CPL + render top/bottom | file set + screenshots |

> **"Practically working" gate:** A4 = 0 unrouted is the bar for a fab-able board (open nets can't
> ship). If the autonomous pass leaves a residual, it is reported net-by-net with the deliberate
> finishing plan — never silently called "done".

---

## 5. Sprint plan

### Sprint 1 — Reconfigure to 45×35 + the power-outer/signal-inner stackup
- `curzor.toml`: `size_mm = [45.0, 35.0]`; `[stackup]` reflects L1/L4 = signal+power copper,
  L2/L3 = signal, with GND pours on outer + reinforcement pour inner.
- Write `board.kicad_dru` = JLCPCB 4-layer rules (≥0.15 mm trace/space margin, 0.3 drill, 0.5 via,
  0.3 edge, 0.5 hole-to-hole, no buried vias, no acute angles).
- Verify the engine compiles geometry at 45×35. **Gate:** clean compile, outline 45×35.

### Sprint 2 — Double-sided placement at 45×35 with test pads
- Partition (learning doc §1.2): quiet logic + sensors one zone, RF module clear, power+motors the
  other end. Edge-critical parts (USB-C, motor connectors CN1–8, BT1, SW1, TP1–8, LEDs) on edges.
- Double-sided: heavy/tall + connectors on TOP; sensors (U5/U1 face-down) + most decaps on BOTTOM.
- Decaps within ≤2 mm of their IC power pin (opposite-side allowed). Like-orientation passives.
- Add/confirm TP1–8 (rails BAT+/VSYS/+3V3/GND + I²C/SPI/charge). **Gate:** A2 + A3 (0 overlaps,
  density fits, TPs valid) via real-geometry audit + render.

### Sprint 3 — Deliberate routing (signals inner, power outer)
- **Power first as copper, not airwire-chasing:** lay BAT+, VSYS, +3V3, M1–M4 as **wide traces /
  pours on L1/L4**; drop via arrays to the L3 reinforcement pour.
- **Signals on L2/L3:** route the hard nets first — USB D± 90 Ω pair, then SPI (IMU/optical), then
  I²C (ToF/expander/fuel-gauge), then GPIO/INT/CS, then WS2812 data (series-R at source). L2 N–S
  bias, L3 E–W bias (orthogonal, learning doc §2.4). 45° only.
- Use the engine's router as a *bulk assist* but converge the residual by **deliberate per-net
  routing** (engineer, not autorouter). **Gate:** A4 → 0 unrouted, or documented residual + plan.

### Sprint 4 — Pours, GND stitching, EMC + current verification
- Pour GND on L1/L4 (continuous), VSYS reinforcement on L3; thermal-relief pad connections.
- Stitch vias: λ/20 (~3 mm) ring around the ESP32/IPEX region, ≤2 mm by motor FETs, 5–8 mm edge
  cage; tie all four GND layers; 20H pull-back of non-GND copper ≥1 mm off edge.
- Verify 10 A path (A7) + continuous GND + decap loops (A8). **Gate:** A7 + A8.

### Sprint 5 — DRC + DFM clean
- `kicad-cli pcb drc` against `board.kicad_dru` → **0 violations** (A6). Fix any.
- DFM: trace/space, via/annular, edge clearance, silk line/text, mask slivers. **Gate:** A6;
  jlcdfm.com pre-flight when routing is closed (A9).

### Sprint 6 — Manufacturing + honest handoff
- Export 4-layer Gerbers (F/In1/In2/B + mask/silk/paste/edge), Excellon drill (+map), BOM, CPL.
- Render + screenshot top & bottom; write the handoff with the **verified** state vs §4, residuals
  named. **Gate:** A10 + honest sign-off.

---

## 6. Risks & the honest ceiling

- **Autonomous routing ceiling.** History (this exact board) shows the autorouter + finisher
  plateaus at ~21 unrouted at 45×35 on the classic stackup. The signals-on-two-inner-layers stackup
  *should* improve this (dedicated routing layers, no pad congestion), but a fully clean 0-unrouted
  45×35 4-layer board may still need deliberate hand-finishing of a handful of nets. Reported
  honestly per A4 — no false "done".
- **Stackup flip cost.** Moving the engine from planes-inside to signals-inside is a real change;
  if it threatens the working pipeline, the fallback is the classic stackup (config flip) with wide
  outer power copper — still honoring "large traces top/bottom" — and the tradeoff is recorded.
- **Footprint validation.** EasyEDA-imported footprints aren't production-validated (mask/paste/
  courtyard) — Sprint 6 checks them; LED polarity confirmed at assembly.
- **2 oz outer** raises outer min trace/space to 0.20 mm — fine for power copper; signals are inner
  (0.5 oz, 0.1 mm capable) so no penalty there.

---
*This plan is the execution contract. Verify every gate on real geometry (engine DRC + pcbnew
connectivity), never a model. Update STATUS in CLAUDE.md as sprints complete.*
