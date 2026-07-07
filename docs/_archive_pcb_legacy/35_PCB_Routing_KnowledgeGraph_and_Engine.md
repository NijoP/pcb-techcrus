# 35 — Light Dome 4-Layer Routing: Knowledge Graph + 6-Layer Engine Spec

> Single source of truth for routing. Foundation laid 2026-06-29 (placement frozen as baseline).
> **The actual route is NOT yet run** — this doc + the applied net classes + the 13 routing agents
> (`.claude/agents/route-*`) are the governance layer. Geometry will come from **freerouting (bulk)
> + GND/power pours + hand-finish**, DRC-gated by `kicad-cli` — NOT from LLM agents drawing copper
> (see learned skill `agentic-geometric-optimization`).

Board: `kicad/LightDome/LightDome.kicad_pcb`, 55×35 mm, 104 parts, 55 nets.

---

## Stackup (4-layer, 1 oz, JLCePCB-class)
| Layer | Role | Preferred dir | Notes |
|---|---|---|---|
| **F.Cu** | signal + short power stubs | **Horizontal** | components-top; USB D±, SPI, I²C, fast signals over In1 GND |
| **In1.Cu** | **solid GND plane** | — | continuous return reference; GNDA island under U5/U1 with single star tie |
| **In2.Cu** | **power plane / pours** | — | VSYS + BAT+ + +3V3 polygons; carries the 10.5 A — NOT traceable |
| **B.Cu** | signal + passives side | **Vertical** | gate drives, PWM, low-speed; reference is In2 (slow nets only) |

Why 4-layer: not routability — the **~10.5 A peak** (VSYS/BAT+) cannot be a trace (IPC says 7.7 mm
external @1 oz). Inner planes carry it; signals get a clean GND reference.

---

## Layer 1 — Mathematical layer
**IPC-2221** trace width `A[mil²]=(I/(k·ΔT^0.44))^(1/0.725)`, k=0.048 ext / 0.024 int, ΔT=10 °C,
`W=A/(1.378·oz)`. Computed (1 oz, ext):

| Net role | Current | Min trace | Decision |
|---|---|---|---|
| VSYS / BAT+ | ~10.5 A pk | 7.7 mm | **In2 plane + pour**; trace stubs 1.0 mm + via array to plane |
| Motor M1–M4 | 2.5 A cont (5 A stall) | 1.06 mm | **Motor class 1.0 mm** + B-pour assist |
| VBUS | 1.0 A | 0.30 mm | Power class 0.5 mm |
| +3V3 / +1V8 | ≤0.6 A | 0.15 mm | Power class 0.5 mm (margin) |
| Signals | <0.1 A | ~0 | Default 0.2 mm (manufacturability floor) |

**Routing cost function** (for the math agent / freerouting weights):
`cost = Σ len·w_layer + n_via·via_pen + n_bend·bend_pen + congestion·c_pen + crossing·x_pen`,
with critical-net length weighted ×(pin-count·criticality). Via_pen high (minimize vias);
layer-change penalized; USB D± length-matched (skew ≤0.15 mm).

---

## Layer 2 — Physics layer
- **Return paths:** every fast signal (USB, SPI, WS2812 data) routes on F over the **continuous In1
  GND** — no plane splits crossed. Slow nets may use B (ref In2).
- **Power integrity:** decaps via straight to In1(GND)+In2(rail) at the pin; VSYS/BAT+ as plane copper
  → low impedance. Loop area minimized at FET–flyback (flyback now on B under FET).
- **EMI/crosstalk:** keep USB pair away from motor M1–M4 / PWM; gate drives short on B.
- **Thermal:** 4 motor FETs spread; VSYS pour acts as heat spreader; charger/LDO copper relief.
- **GNDA island:** analog ground under U5/U1 tied to main GND at ONE star point; +1V8 local to U5.
- Reject any path that splits the GND reference under a fast net, or crosses the GNDA slot.

---

## Layer 3 — Routing rules (APPLIED to LightDome.kicad_pro net classes)
| Class | Nets | Track | Clearance | Via Ø/drill |
|---|---|---|---|---|
| **HighCurrent** | VSYS, BAT+, B-, Q7_DRAIN | 1.0 mm | 0.25 | 0.8/0.4 (via array) |
| **Motor** | M1–M4 | 1.0 mm | 0.25 | 0.8/0.4 |
| **Power** | +3V3, +1V8, VBUS, DW_VDD, OF_VREG | 0.5 mm | 0.2 | 0.7/0.35 |
| **USB** | USB_DP, USB_DM | 0.2 mm | 0.2 | 0.6/0.3 (90 Ω diff, gap 0.2) |
| **Default** | all signals (SPI/I²C/PWM/gates/CHG_*/…) | 0.2 mm | 0.2 | 0.6/0.3 |
| GND/GNDA | — | **pour on In1** (+ B fill) | — | λ/20 stitching vias |

Min spacing ≥0.15 mm (JLC 4-layer ≥0.127 mm); edge clearance ≥0.3 mm. No acute angles; teardrops on.

---

## Layer 4 — Knowledge graph (routing source of truth)
- **Critical nets:** USB_DP/USB_DM (impedance), SPI_SCLK/MISO/MOSI + OF_CS/OF_INT (sensor), I2C_SDA/SCL
  (multidrop U4↔U1↔U6↔U7), WS_DIN/WS_D2 (fast LED edge).
- **High-current nets:** VSYS, BAT+, B-, M1–M4 (plane/pour + wide).
- **Power hierarchy:** VBUS→TP4056(U10)→BAT+→DW01A(U11)/FS8205A(Q5)→VSYS plane→LDO1(+3V3)/U9(+1V8).
- **Layer assignment:** fast/critical → F over In1; power → In2 plane; slow → B; GND → In1.
- **Routing corridors / keep-outs:** USB pair lane F bottom-left; I²C/SPI mid-band center; VSYS spine
  In2; mounting-hole keep-outs H1–H4 (≥2.5 mm); GNDA island slot.

Full graph data: `/tmp/ld_model.json` (`docs/33`). Net→class map: project `net_settings`.

---

## Layer 5 — Learning layer
Routing post-mortems append to a routing learning DB (`docs/36`, created on first route) in the
`docs/34` format (mistake→root cause→consequence→corrective→validation→prevention). Known seeds from
prior boards: pour-first routing is broken (route thin → pour last); auto-route plateaus ~7 unrouted →
needs hand-finish; never blind via-per-plane-pad (gave 250–815 shorts) → collision-checked stitching.

---

## Layer 6 — Orchestration
The Routing Orchestrator schedules the agents, resolves conflicts via the knowledge graph, scores
competing proposals (Layer-1 cost), and issues verdicts. Final authority on commit.

---

## Proven execution recipe (run NEXT session)
1. Net classes applied ✓ (this doc). Confirm stackup In1=GND, In2=power in board setup.
2. Export Specctra DSN → run **freerouting** headless (`curzor/vendor/freerouting.jar`, JDK ok) with the
   class widths; import SES back. Bulk-route thin signals first.
3. **Pours:** In1 = GND (whole board, GNDA island + star tie); In2 = VSYS/+3V3 polygons; B/F local GND
   fill. Power carried by copper pours, not traces.
4. **Hand-finish** the last unrouted + the USB D± fanout (0.5 mm pitch — the recurring sub-0.13 mm graze)
   and any critical net freerouting left ugly.
5. **DRC-gate:** `kicad-cli pcb drc` = 0 errors; verify 0 unrouted; render + audit real geometry.
6. Stitch planes with collision-checked λ/20 vias (NEVER via-per-pad). Target: 0 unrouted / 0 DRC.
