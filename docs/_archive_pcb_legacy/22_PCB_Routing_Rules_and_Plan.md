# 22 — PCB Routing Rules (knowledge base) + Routing Plan — Light Dome 70×35, 2-layer, 1oz

Research-grounded routing contract. Every trace must satisfy these or be justified. Sources at end.

## A. Trace width vs current — IPC-2221 (`I = k·ΔT^0.44·A^0.725`, k=0.048 external, 1oz = 1.37 mil = 0.0348 mm)
Computed for **1oz external, ΔT=10°C** (conservative; widen if 2oz is ordered):

| Net(s) | Worst current | Min width @1oz/10°C | **Design width** | Note |
|---|---|---|---|---|
| `M1`–`M4` (motor) | ~5 A/channel | ~2.8 mm | **2.5 mm (or 1.4 mm @2oz)** | ≤2 motors/ch; tight freewheel loop |
| `VSYS` | ~8–12 A (all motors) | — | **copper POUR / ≥3 mm** | post-latch rail to all motors+LDO |
| `BAT+`, `B-` | = VSYS | — | **POUR / ≥3 mm** | pack current via solder tabs |
| `VBUS` (charge) | ~1.5 A | ~0.7 mm | **0.6 mm** | USB→charger |
| `+3V3` | ~0.5 A | ~0.35 mm | **0.4 mm** | logic rail |
| `+1V8` | <0.1 A | — | **0.3 mm** | optical VDD (local in B) |
| `PWM1`–`4` | gate drive spikes | — | **0.25 mm** | 47Ω-limited |
| SPI/I²C/CS/INT/status | signal | — | **0.2 mm (8 mil)** | default signal |
| `USB_DP`/`USB_DM` | diff pair | — | **0.3 mm, 0.2 mm space** | see §C |

## B. Clearance / spacing
- Default copper-copper clearance **≥0.2 mm (8 mil)**; power nets (VSYS/BAT+) **≥0.3 mm**.
- Pour-to-signal clearance **≥2× trace width** (reduces capacitive coupling).
- Crosstalk falls with the **square of spacing** — give parallel signal runs room.

## C. USB D± (`USB_DP`/`USB_DM`) — 90 Ω differential
- Route as a **tight parallel pair**, equal length (**mismatch <0.5 mm**), **continuous GND directly beneath** extending ≥5× spacing each side.
- **45° bends / curves**, never 90°. Keep the pair **as short as possible** (USB-C is region E right; MCU is region A left — this is the longest critical net; route it as a clean pair on the top with GND pour below).
- Exact 90 Ω on 2-layer needs a thin dielectric; we approximate (0.3 mm/0.2 mm) and rely on short length + solid reference (FS, 12 Mb/s tolerant).

## D. Ground strategy (the #1 rule for 2-layer)
- **BOTTOM layer = continuous GND pour** (the main reference / return path) — do not fragment it.
- **TOP layer = GND pour** in the gaps too; **stitch the two pours with vias every 10–15 mm**, and around the RF/sensor/USB areas.
- **GNDA** (analog/sensor island, region B) = its own bottom pour, tied to GND at **exactly one star point** at the B/F seam.
- Decoupling caps: shortest possible pad→via→pour; multiple GND vias to cut inductance.

## E. Layer usage (2-layer)
- **TOP**: components + short signal jogs + the high-current power traces (Mn, VSYS) where they must be on the component side.
- **BOTTOM**: GND pour + the crossing/long signals (PWM, I²C-to-fuel-gauge, status, USB pair reference). Cross the board on bottom, return on the pour.

## F. Routing ORDER (senior-HW workflow)
1. **Pour GND on BOTTOM** (whole board, minus GNDA island) + GNDA island; stitch vias.
2. **Power first**: VSYS (pour/wide) to the 4 motor channels + LDO; BAT+/B- pack loop; VBUS charge loop — all wide, tight, local.
3. **Critical signal**: USB D± pair (short, paired, GND ref); SPI A→B (short); each motor freewheel + gate loop (tight).
4. **Slow signal**: PWM, I²C, status, button — route on bottom, fill remaining.
5. **Pour TOP GND** in the gaps; stitch.
6. **DRC** → fix → re-DRC, recursively to clean.

## G. Placement-for-routability (co-optimize)
- If a net can't route cleanly, **move the part** (placement and routing are one loop).
- USB-C region (E) must not pack so tight that pads violate clearance (the cross-marks) — keep ≥0.3 mm pad-pad there; spread protection/CC parts.
- Keep each motor's FET+flyback+pads in a tight triangle so the high-di/dt loop is small.

## H. Schematic-vs-rules check (to verify before/with routing)
- [ ] CC1/CC2 = 5.1 kΩ to GND (Type-C sink) — present (R1/R2).
- [ ] USB D± has ESD (USBLC6) in-line before the MCU — present (D5).
- [ ] Each motor gate has series R (47Ω) + pulldown — present.
- [ ] Each motor has a flyback to VSYS — present (SS54).
- [ ] GNDA→GND single star point — enforce at layout.
- [ ] Bulk caps on VSYS (22µF) near the motor cluster — present (C26/C27).

---
*Sources:* [IPC-2221 trace width (DigiKey)](https://www.digikey.com/en/resources/conversion-calculators/conversion-calculator-pcb-trace-width) · [Schemalyzer IPC-2221 guide](https://www.schemalyzer.com/en/blog/pcb-design/basics/pcb-trace-width-guide) · [Altium USB on 2-layer](https://resources.altium.com/p/routing-requirements-usb-20-2-layer-pcb) · [Silabs USB HW guidelines](https://www.silabs.com/documents/public/application-notes/an0046-efm32-usb-hardware-design-guidelines.pdf) · [Sierra high-speed routing](https://www.protoexpress.com/blog/best-high-speed-pcb-routing-practices/) · [FastTurn ground plane / return paths](https://www.fastturnpcbs.com/blog/pcb-ground-plane-return-paths-emi-rf/)
