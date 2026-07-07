# 44 — Status-LED Evaluation (diagnostic indicators)

> **Scope:** finishing-review evaluation of adding Power / 3V3 / heartbeat / fault status LEDs to
> the Light Dome 4-layer board. **Builds on** docs/33 (engineering model), docs/36/37 (routing),
> docs/38 (finish verdict). **Does not re-derive** placement/routing — references them.
> **Board state (unchanged):** `kicad/route_tools/work/finalize/board.kicad_pcb` — 0 unrouted /
> 0 shorts / 0 functional DRC. **Verdict: CONDITIONAL — recommend for the *next schematic
> revision*, do NOT add to this board.**

## TL;DR
Status LEDs have **real diagnostic value for bench bring-up** and cost almost nothing in board
area, but the board is **fully placed + routed with 0 schematic-netlist-parity errors** — adding
any part breaks parity and forces a re-place/route. So this is a **next-revision recommendation**
with exact net taps + placement, **not a change to the delivered board**. `must_fix` is empty.

The hard constraint is **not space** (ample free copper) — it is the **GPIO/soft-I/O budget**:
- The **ESP32-C3 has zero spare GPIO** — all 15 usable IO are assigned (build_sheet §1).
- The **PCF8574 expander (U7) has exactly one spare port pin (P7)** — the only firmware-
  controllable output left on the entire board.
- Two **free, zero-firmware hardware status sources** exist: the **TP4056 (U10) /STDBY pin**
  (currently unconnected, the datasheet "optional LED" pin) and the always-present **+3V3 rail**.

## 1. Why status LEDs at all (diagnostic value)
This is a sealed BB-8-style sphere; LEDs are **not user-facing** — they earn their place only as
**bench/bring-up diagnostics** with the shell open. Ranked by value-per-cost:

| Indicator | Answers the question | Distinguishes |
|---|---|---|
| **Power-good (+3V3)** | "Is the logic rail up?" | dead battery / blown LDO / open latch vs. live board |
| **Heartbeat (firmware alive)** | "Is firmware running?" | **hung MCU / wedged I²C** vs. live rail (power LED on but no blink = MCU dead/looping) |
| **Charge status (TP4056)** | "Is it charging / done?" | charging vs. standby vs. no-USB — without a meter |
| Fault | "What broke?" | folded into the heartbeat LED via blink codes (see §3) |

A power LED **plus** a heartbeat LED is the high-value pair: power-on-but-not-blinking is the
single most useful field signal (it isolates "no power" from "firmware crash/I²C wedge").

## 2. Net tap points (exact, on the *delivered* refdes — verified in pcbnew)
All coordinates are real pad positions on `board.kicad_pcb` (board outline x[121.0,176.1]
y[87.5,122.6], centre 148.5,105.0).

| LED | Anode tap | Cathode/sink tap | Firmware? | Notes |
|---|---|---|---|---|
| **D_PWR** (power-good) | `+3V3` (e.g. **LDO1.5** @149.95,94.15, or any +3V3 pad — In2 pour carries it) | `GND` (In1 solid plane via — reachable anywhere) | **No** | On whenever +3V3 is up; off when master-latch opens (board off ≈µA) |
| **D_HB** (heartbeat) | `+3V3` | **U7.P7 — spare expander pin** (unconnected pad @ ~151.6,102.0 or 150.4,102.0; net="") | **Yes** | PCF8574 is **sink-only** for LEDs — wire active-low (anode→rail, cathode→P7); firmware toggles in main loop |
| **D_CHG** (charge) | `VBUS` (or `+3V3`) | **U10.6 = TP4056 /STDBY** (unconnected pad @159.37,95.41; net="") — the datasheet "optional LED" pin | **No** | Free open-drain status; `/CHRG`=U10.7 is already consumed by expander P2, so use the spare `/STDBY` |

**Confirmed unconnected (genuinely free) pads:** `U10 pad6` (/STDBY) and `U7 pad12/13`
(spare P7 / open-drain /INT) all read `net=""` in the current board.

### Critical wiring note — PCF8574 is sink-only
The PCF8574 P-port is quasi-bidirectional: **strong pull-low (sinks up to ~25 mA), weak pull-high
(~100 µA)**. An LED driven from a port pin **must** be `+3V3 → R → LED(anode) → LED(cathode) →
P7` so it lights when firmware writes **0** (sink). A pull-up to GND will **not** light an LED.
Bonus: because the heartbeat goes through the I²C expander, a steady blink proves **MCU + I²C bus
+ expander are all alive end-to-end** — a stronger liveness signal than a bare GPIO toggle (if I²C
wedges, the heartbeat stops, which is exactly what you want to see).

## 3. Recommended LED set (3 parts, not 4)
Drop the separately-proposed "ESP32-3V3" and "fault" LEDs — they have no free tap and are
redundant:
- **"ESP32-3V3" ≡ Power-good.** The ESP32 *runs off* +3V3; a dedicated 3V3-for-MCU LED is the
  same rail as D_PWR. One power LED covers it.
- **"Fault" → fold into D_HB blink codes.** There is **no spare controllable output** for a
  dedicated fault line (P7 is the last one; a second expander has no spare pins and isn't worth a
  part). Encode fault classes as **heartbeat blink patterns** (1 Hz = healthy, fast = boot,
  N-blink = fault code). One LED, full fault vocabulary, zero extra parts.
- The MAX17048 `FG_ALRT` (open-drain low-battery, U7.P7-adjacent on P3) *could* parallel a
  hardware low-batt LED, but it's an **expander input** — LED current shifts its logic threshold,
  so **not recommended** as a free tap.

**Final recommendation = 3× (0603 LED + 0603 R):** `D_PWR`, `D_HB`, `D_CHG`.

### Suggested values (high-efficiency 0603 LEDs, visible at <1 mA)
| LED | R | I | Rationale |
|---|---|---|---|
| D_PWR | 3.3 kΩ (or DNP-jumper, see §5) | ~0.5 mA from +3V3 | minimize idle drain on the 1S battery |
| D_HB | 1.5–2.2 kΩ | ~1 mA, sunk by P7 | within PCF8574 sink rating; bright enough for a blink |
| D_CHG | 1.5–2.2 kΩ | ~1–2 mA from VBUS(5V) | only on while USB is attached → no battery cost |

## 4. Free board space + routing impact
**Space is a non-issue.** Measured footprint-bbox occupancy on the delivered board:
- **Top (F.Cu): ~72% used → ~540 mm² free** (fragmented; the spare taps U7.P7 / LDO1 sit in the
  denser logic/sensor band).
- **Bottom (B.Cu): ~36% used → ~1240 mm² free** (wide open).

An 0603 LED+R pair is ≈3–4 mm² courtyard; **3 pairs ≈ 20–25 mm² with clearance ≈ 1–2% of the
free bottom copper.** Trivially accommodated.

**Routing impact — low, with one caveat:**
- `GND` comes from the **In1 solid plane** (a single via, anywhere) — free.
- `+3V3` comes from the **In2 pour / any +3V3 pad** — near-free.
- Only **two short F.Cu signal stubs** are new: U10.6→D_CHG and U7.P7→D_HB. Estimated **+0 vias
  forced onto critical nets**, +2 stubs, +3–6 GND/+3V3 stitching vias.
- **Caveat (the one real risk):** U7.P7 lives inside the **U1 ToF / U5 optical-flow / U6 fuel-
  gauge / U7 expander cluster** — the same ~46%-density pocket that docs/37–38 proved is the
  boxed-in source of the historically-hard nets. **Do not route the heartbeat stub into that
  cluster.** Mitigation: place **D_HB on B.Cu directly under U7** (bottom is 64% free) and drop a
  via on the P7 pad, or escape P7 toward the open bottom edge. This keeps the change out of the
  congested region and away from re-opening the routing problem.

### Suggested placement (next rev)
Group all three on **F.Cu along the bottom board edge next to USBC1** (~x135–146, y119–122) so a
developer **sees them while the USB-C is plugged in during bring-up**; this band has free top
copper. If the heartbeat stub adds cluster pressure, move **D_HB to B.Cu under U7** instead (its
tap pad is at the bottom of U7).

## 5. Cost / trade-offs to flag
- **Idle current (battery):** an always-on +3V3 power LED adds its current to the **active idle**
  budget of a 1S ≤1800 mAh sphere. At 0.5 mA it is ~0.03%/h of pack — small but permanent while
  powered. **Recommend D_PWR as a DNP solder-jumper** (populate on bring-up units, depopulate for
  production), or gate it; it is **off when the master latch opens** (board fully off ≈µA), so it
  never drains a stored/off board. D_CHG only draws from VBUS (USB present) → **zero battery
  cost.** D_HB is firmware-controlled → **can be disabled in sleep**.
- **Spare-pin consumption:** D_HB consumes **U7.P7, the last spare soft-I/O**. If a future slow
  signal needs a pin, it conflicts — note this in the schematic. (The expander `/INT` pad is also
  free but is an open-drain interrupt, not a driver.)
- **Parity / process:** adding 3 refdes + nets requires schematic add → re-annotate → netlist →
  re-place the 3 parts + short re-route → re-DRC. This is **why it is next-rev, not a patch** to
  the 0-parity delivered board.

## 6. Verdict — CONDITIONAL
**Recommend adding `D_PWR`, `D_HB`, `D_CHG` (3× 0603 LED + 0603 R) in the next schematic
revision**, tapped per §2, placed per §4, with the §5 caveats (DNP-jumper the power LED; keep the
heartbeat stub out of the sensor cluster / put D_HB on B.Cu under U7).

**Do NOT modify the current board** — it is 0 unrouted / 0 shorts / 0 functional DRC with full
schematic parity, and adding parts would break that. `must_fix` is intentionally **empty**.
