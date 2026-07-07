# 31 — Physics-First 4-Layer Redesign Spec — Light Dome @ 55 × 35 mm

**Status:** 🔴 ACTIVE PLAN — authored 2026-06-23. Supersedes the routing of `board40_final.kicad_pcb`
(2-layer route on a 4-layer stack, all 0.15 mm). Engineering authority: senior embedded-HW review,
client critique 2026-06-23. **Every dimension below is derived from current → physics, not from a
packer/autorouter.**

> Working rule for this redesign: **place nothing, route nothing, until the copper is sized to the
> current it carries.** The previous board failed exactly that test.

---

## 0. Why this redesign exists (defects confirmed on the as-built file)

Audit of `curzor-final/imports/imported-epro-1/build/board40_final.kicad_pcb` (the board under review):

| Defect | Evidence in file | Consequence |
|---|---|---|
| **All traces 0.15 mm** (power = signal width) | 1,095 segments, every one 0.15 mm | I²R heating on VSYS/motor/battery nets → VSYS droop → ESP32 brown-out / laminate scorch. **This is the "it will burn" failure.** |
| **Inner layers dead** | `In1.Cu`/`In2.Cu` = 0 segments, 0 zones, 0 vias | A 2-layer route on a 4-layer stack. No GND plane, no return path, no reference. |
| **ESP32 (U4) jammed top-left** @ (135.3, 93.4) | leftmost, near-top part | No room for clean decoupling / return; crowds the power-entry cluster. |
| **No current budget / no width math ever done** | — | Root cause. Placement + width were chosen geometrically, not electrically. |

Current board envelope: **35 × 32 mm** (121 footprints). Client lifted the size cap → **grow to 55 × 35 mm**
so parts align on their rails and route short-and-fat.

---

## 1. Current budget (source of truth: `docs/05_Power_Architecture.md`)

| Net | Carries | Continuous | **Peak** | Notes |
|---|---|---|---|---|
| `BAT+` | protected cell + | ~0.6 A | **10.5 A** | through protection FETs to VSYS |
| `VSYS` | system rail 3.0–4.2 V | ~3.4–4.9 A | **10.5 A** | 4 motors stall + WiFi TX + LED |
| `GND` | system return | ~3.4 A | **10.5 A** | return for everything |
| `M1…M4` | per motor channel | ~1.6 A hover | **~5 A stall** | 2 motors/channel, low-side N-FET |
| `VBUS` | USB 5 V in | 0.58 A (charge) | ≤1 A (TP4056 cap) | charge path only |
| `+3V3` | logic + sensors | 0.11 A | **0.4 A** | ME6211 500 mA LDO; ~100 mA headroom at TX+ToF+OF |
| `+1V8` | PMW3901 VDD only | 0.008 A | 0.009 A | dedicated LDO, abs-max 2.1 V |
| signals (SPI/I²C/PWM/ctrl) | — | <0.05 A | <0.05 A | — |

**Peak 10.5 A derivation:** 4 ch × ~2.5 A stall + 0.35 A TX + 0.06 A LED.
**Open client item (PA-1):** exact per-motor stall current is bracketed 1.5–2.5 A — see §10. The widths
below are sized for the **upper bound (5 A/channel, 10.5 A bus)** so we are safe if the motors are at the
high end; if the client confirms lower, we keep the margin.

---

## 2. Trace-width calculation (IPC-2221, external layer, ΔT = 10 °C)

Formula: `A[mil²] = (I / (k·ΔT^0.44))^(1/0.725)`, k = 0.048 external / 0.024 internal; width = A / (1.378·oz).

| Net / current | min W @1 oz | min W @2 oz | **Spec width** | I²R check (representative run) |
|---|---|---|---|---|
| `BAT+`/`VSYS`/`GND` bus, 10.5 A | 7.69 mm | 3.85 mm | **POUR / plane (not a trace)** | VSYS 8 mm pour @2 oz, 25 mm → **8 mV, 0.08 W** |
| `VSYS` spine where it must be a trace, ≤5 A cont | 2.77 mm | 1.38 mm | **≥2.0 mm** (F.Cu, 2 oz) | 1.5 mm/2 oz/30 mm @10.5 A peak → 52 mV (brief); ≥2 mm keeps it <35 mV |
| `M1…M4` motor channel, 5 A stall | 2.77 mm | 1.38 mm | **1.5 mm** (F.Cu, 2 oz) | 15 mm @5 A → **12 mV, 0.06 W** |
| `VBUS`/charge, 1 A | 0.30 mm | 0.15 mm | **0.4 mm** | negligible |
| `+3V3`, 0.4 A | 0.08 mm | — | **0.3 mm** | negligible |
| `+1V8`, signals | ~0 | ~0 | **0.2 mm** | negligible |

**GND return is the In1 plane**, not a trace: 35 mm-wide 0.5 oz plane, 10.5 A, 30 mm →
**8.9 mV, 0.09 W**. This is the single biggest reliability win and the reason for the chosen stackup.

**Voltage-drop budget:** total VSYS path drop (latch → motor bank) under 10.5 A peak must stay
**< 100 mV** so the 3V3 LDO input never sags below dropout. Achieved by pouring VSYS + keeping the
trace runs short (motor FETs sit at the right edge near their terminals).

---

## 3. Layer stackup & copper weight (decision locked 2026-06-23)

**Chosen: GND-plane + inner-signal hybrid.**

```
F.Cu    --  power traces (VSYS spine, BAT+, M1-M4) + components + local GND pour     [2 oz]
In1.Cu  #### SOLID GND PLANE -- 10.5 A return + reference for F and In2 signals       [0.5 oz]
In2.Cu  --  SIGNAL routing (SPI, I2C, PWM, gate nets, control) -- referenced to In1   [0.5 oz]
B.Cu    --  power pour (VSYS/GND fill) + bottom components (decaps, optical-flow)     [2 oz]
```

- **Why In1 = GND (layer 2, not 3):** In1 is adjacent to **both** F.Cu and In2.Cu, so it references
  signals on *both* of those layers. USB D± (the only fast pair) routes on **F.Cu over In1** for a
  clean 90 Ω reference; bulk signals route on **In2 over In1**.
- **Copper weight: 2 oz outer / 0.5 oz inner (recommended).** Keeps VSYS/motor traces narrow (1.5 mm)
  and cool. **Client cost lever:** 1 oz outer is acceptable *if* VSYS is poured ≥3 mm everywhere and
  motor traces widened to ≥2.0 mm — the 55 × 35 board has the room. Flag for client sign-off (§10).
- **JLCPCB 4-layer**, 1.6 mm, min trace/space 0.127 mm, min via 0.3 mm / drill 0.2 mm (we stay well above).

---

## 4. Net → layer & width assignment (every net classed)

| Class | Nets | Layer | Width | Form |
|---|---|---|---|---|
| Main power bus | `VSYS`, `BAT+` | F.Cu (+ B.Cu fill) | pour / ≥2.0 mm | poured copper, stitched to itself across layers |
| Ground/return | `GND`, `B-` | **In1 plane** + F/B pour | plane | solid plane; outer pours stitch to In1 with vias |
| Analog ground | `GNDA` | In1 island | plane island | single-point tie to `GND` via R33 (0 Ω) under sensors |
| Motor outputs | `M1`,`M2`,`M3`,`M4` | F.Cu | 1.5 mm | short trace FET-drain → screw terminal |
| Charge in | `VBUS` | F.Cu | 0.4 mm | trace |
| Logic supply | `+3V3` | F.Cu | 0.3 mm | trace (pour locally at LDO) |
| Sensor supply | `+1V8`, `OF_VREG` | F.Cu/B.Cu | 0.2 mm | short trace at optical-flow |
| SPI | `SPI_SCLK/MOSI/MISO`, `IMU_CS`, `OF_CS` | **In2** | 0.2 mm | referenced to In1; keep group together |
| I²C | `I2C_SDA`, `I2C_SCL` | **In2** | 0.2 mm | pull-ups R14/R15 near bus |
| Motor gate drive | `PWM1…4`, `Q1_G…Q4_G` | **In2** → F via near gate | 0.2 mm | 47 Ω gate-R (R1/R3/R5/R7) **at the FET gate** |
| Control / IRQ | `TOF_*`, `OF_INT`, `IMU_INT`, `EXP_INT`, `CHG_*`, `FG_ALRT`, `EN`, latch nets | In2 | 0.2 mm | — |
| LED data | `WS_DIN`, `WS_D2`, `WS_DOUT`, `*_LEDA` | In2/F | 0.2 mm | — |
| USB data | `USB_DP`, `USB_DM` | **F.Cu over In1** | 0.2 mm, 90 Ω diff | length-match, short, ESD at connector |

---

## 5. Floor plan — 55 (X, wide) × 35 (Y, tall), landscape

Origin top-left. **Power flows LEFT → RIGHT.** Quiet logic LEFT · sensors CENTRE · noisy power+motors RIGHT.

```
 X:0        14            28              40                 55
  +---------+-------------+---------------+------------------+  Y:0
  | A POWER | B  LOGIC    | C  SENSORS    | E POWER / MOTORS |
  | ENTRY   |             |               |                  |
  | USB-C<  |  ESP32 U4   |  IMU  U8      | Q1+R1+D1  >CN/scr|
  | chg U10 |  3V3 LDO U9 |  OptFlow U5v  | Q2+R3+D2  > term |
  | prot U11|  exp.  U7   |  ToF U1 >edge | Q3+R5+D3  > 4x2p |
  | fuel U6 |  decaps     |  1V8 LDO      | Q4+R7+D4  > right|
  | batt BT1|  status LED |  GNDA island  | VSYS bulk C27/29 |
  +---------+-------------+---------------+------------------+  Y:35
   VBUS->BAT+->VSYS  -------- VSYS spine (poured) ----------->  motors
```

**Region A — Power entry (X 0–14):** USB-C `USBC1` on the **left edge, opening off-board**; TP4056
`U10`; protection `U11`(DW01A)+FS8205A; fuel gauge `U6`; battery tabs `BT1` lower-left. Bulk caps
C1/C2 (22 µF) at VBUS, C14/C33 at BAT+, Rprog R28 (2 kΩ). Short VBUS→BAT+ loop; BAT+→protection→GND
loop kept tight on heavy copper.

**Region B — Logic (X 14–28):** **ESP32 `U4` relocated here, off the corner**, antenna edge facing
top/left (IPEX `-1U` → no PCB-antenna keep-out, but keep motor switching far away — done by geometry).
3V3 LDO `U9`/`LDO1` feeding the rail; I²C expander `U7`; MCU decaps C13/C14/C15 **on the 3V3 pin**;
EN pull-up; boot straps. 4 status LEDs D7–D10 at an edge for visibility.

**Region C — Sensors (X 28–40):** IMU `U8` (SPI, adjacent to MCU side); optical-flow `U5` on **B.Cu,
window facing down** (ground-facing for a rolling sphere) with its 1V8 LDO + C18/C19 immediately at
its VDD; ToF `U1` facing the **front edge** for ranging; `GNDA` island under the analog trio, tied to
`GND` at one point (R33 0 Ω).

**Region E — Power / motors (X 40–55):** four self-contained motor blocks (see §6) feeding **4× 2-pin
screw terminals on the right edge**; VSYS bulk C27/C29 (10 µF) + motor di/dt reservoir at the FET
cluster. This is the noisy zone — farthest from ESP32 RX and sensors.

**The VSYS spine** runs as poured copper along the lower portion from the latch (Region A/B boundary)
to the motor bank (Region E), so every motor channel taps a low-impedance rail.

---

## 6. Motor channel block (×4) — the unit that must route short

Each channel is placed as one tight cluster at the right edge, current loop minimized:

```
   VSYS pour --+--------------> [SCREW TERMINAL pin1 = VSYS]
               |
            [D? SS54]  flyback, cathode->VSYS, anode->Mn   (across the motor)
               |
   Mn ---------+--[Qn drain]                -----------> [SCREW TERMINAL pin2 = Mn]
   PWMn -[R 47ohm gate]-[Qn gate]   [Rgs 100k gate->GND]
                         [Qn source] --> GND plane (via directly under, shortest)
```

- **Gate resistor (47 Ω: R1/R3/R5/R7) sits AT the FET gate** — short gate-drive, limits ESP32 GPIO edge.
- **Flyback SS54 (D1–D4) sits directly across the motor pads** — smallest possible kickback loop.
- **FET source dumps into In1 GND plane through a via immediately under the source pad** — the 5 A
  return never travels on a trace.
- **Mn trace ≤ ~15 mm @1.5 mm** to the terminal.
- **Screw terminals replace CN1–CN8** (8 single SMD pads) → **4× 2-pin terminal blocks**, 2.54 or
  3.5 mm pitch, edge-mounted, one `VSYS` pin + one `Mn` pin each. Footprint PN to confirm with client (§10).

---

## 7. Placement rules (physics-based — applied by the Phase-1 placer)

1. **Decoupling cap within 2 mm of the pin it serves**, on the same layer where possible (or directly
   under, on the opposite layer, via a short stitch).
2. **Power passive on its rail** — bulk/snubber caps on VSYS at the FET cluster; LDO in/out caps at the
   LDO pins; charger caps at TP4056.
3. **Rail order = current order** — VBUS → BAT+ → VSYS laid out left→right so the heavy copper flows
   one direction without crossing back.
4. **Sensitive away from noisy** — ESP32 RX, IMU, optical-flow, 1V8 supply kept clear of the motor
   switching zone (≥ region separation).
5. **Edge-critical parts at edges, opening out** — USB-C (left), screw terminals (right), ToF (front
   edge), battery tab (corner). No edge part buried behind another.
6. **Rotate to current flow** — FET drain toward its terminal, source toward the GND-plane via field.
7. **Connector courtyards inflated +1 mm** (pad bbox underestimates the shell — known lesson).

---

## 8. Routing plan (Manhattan, hand-reasoned — NOT autorouted)

Order of operations (power first, by the rules):

1. **Pour In1 = solid GND plane** (one polygon, GNDA island split, single-point tie). This is laid first
   so every later via has a return.
2. **Pour VSYS** on F.Cu (and B.Cu fill) as the spine; pour local GND on F/B in the gaps; **stitch all
   pours to In1 with GND vias** on a ~5 mm grid (λ/20 logic) and around the motor bank.
3. **Route motor channels on F.Cu** — `M1…M4` @1.5 mm, FET→terminal; flyback + snubber loops closed.
   FET-source GND vias placed.
4. **Route the rest of power** — VBUS (0.4 mm), +3V3 (0.3 mm), +1V8 (0.2 mm) on F/B.
5. **Route signals on In2** — group SPI together, I²C together, PWM/gate nets (47 Ω at gate then up to
   F at the FET), control/IRQ. All reference the In1 GND plane directly above.
6. **Route USB D± on F.Cu over In1**, length-matched, ESD `U11`/`D6` at the connector.
7. **Hand-finish** any awkward crossing — Manhattan (orthogonal) preferred, 45° at junctions, no acute
   angles, teardrops at pads on power nets.

Tooling: deterministic track generation in the KiCad file by the rules above (engineering-driven, not a
black-box freerouter), then verified — **never trust a placer/router's own model; audit real geometry.**

---

## 9. DFM / DFA rules + verification gates (JLCPCB 4-layer)

| Rule | Value |
|---|---|
| Min trace / space | 0.127 mm (we use ≥0.2 mm signal, ≥1.5 mm power) |
| Min via / drill | 0.45 mm / 0.25 mm (we use ≥0.3 mm drill) |
| Annular ring | ≥0.13 mm |
| Copper-to-edge | ≥0.3 mm |
| Pour-to-pour / thermal relief | spoke ≥0.3 mm, ≥2 spokes |
| Silk / paste | per JLCPCB |

**Acceptance (ground truth = `kicad-cli` DRC only, never the GUI guess):**
- 0 unrouted / 0 shorts.
- 0 clearance, 0 width, 0 annular violations at JLCPCB rule set.
- All power nets ≥ spec width end-to-end (automated width-audit pass).
- VSYS path drop < 100 mV @10.5 A (computed).
- In1 plane continuous; every pour stitched to In1; GNDA single-point only.
- DFA: screw terminals + USB-C + battery tab accessible at edges; test points reachable.

---

## 10. Open items — confirm with client before/at fab

1. **Per-motor stall current** (bracketed 1.5–2.5 A). Widths sized for the 2.5 A/5 A-channel upper bound;
   confirm so we can keep or trim margin.
2. **Copper weight:** 2 oz outer (recommended) vs 1 oz outer (cheaper, needs wider VSYS pour). Cost call.
3. **Screw-terminal part** (pitch + PN) for the 4 motor outputs.
4. **WS2812B count** (assumed 2: U2/U3) and **status-LED** final use.
5. **Battery connection:** solder tabs (assumed, BT1) vs connector — at 10 A, tabs preferred.

---

## 11. Execution phases & state

| Phase | Output | Gate |
|---|---|---|
| 0 | This spec (current budget + widths + stackup) | ✅ done 2026-06-23 |
| 1 | Placement on 55 × 35 (new file, board40 untouched) — regions A/B/C/E, motor blocks, 4 screw terminals, ESP32 off-corner | geometry audit: 0 overlap, edge parts open out, decaps ≤2 mm |
| 2 | In1 GND plane + VSYS/GND pours + stitching vias; net widths assigned | width-audit pass; plane continuous |
| 3 | Route: power F/B, signals In2, USB on F | 0 unrouted |
| 4 | DFM/DFA verify (`kicad-cli`) + drop/width audits | 0 functional violations; acceptance §9 met |

> Build on a **new** board file. Do **not** edit `board40_final.kicad_pcb` or anything under `RPI/` /
> `imported-rpi_power_supply` (the parallel RPA/RPI job).
