# Per-Net Trace-Width Table — Light Dome 40×55 4-Layer (F / In1-GND / In2-power / B)

🔄 **2026-07-02** — Phase-3 width verdict, assembled from the reviewed width-agent output. Machine-readable rows: [`trace_width_table.json`](trace_width_table.json) (verbatim, 61 rows). Net classes to apply: [`design_rules_easyeda.json`](design_rules_easyeda.json).

**Overall verdict: CONDITIONAL PASS.** Widths and class map are sound; the board routes without any component move (**placement stays FROZEN**). Gating conditions before drive: (a) enforce pour/plane on the four POWER_HC rails (not 1.0 mm tracks), (b) fix USB to 0.25/0.15 if 90 Ω is desired, (c) M1–M4 at the **adopted 1.8 mm** (POWER_MOTOR) with zero 0.2 mm segments, (d) apply the Q6/CNx/Q5 via-array + F-pour reinforcements + the **parallel B.Cu BAT+ bridge** (R1-F1). EXP_INT and WS_DOUT are single-pad by design (method=none).

> ✅ **RESOLVED (R2-F5):** the M1–M4 rows are updated to **1.8 mm** in both this table and `trace_width_table.json` (cls → **POWER_MOTOR**), matching conflict-resolution **C4** and the POWER_MOTOR net class (track 1.8 / min 0.8 / max 2.5).
> ✅ **RESOLVED (R1-F5, honest restatement):** 1.8 mm @1oz = **4.97 A@ΔT20**, i.e. 0.03 A *under* the 5.0 A 2-motor stall (ΔT ≈ 20.3 °C) — a transient ragged edge, not a "covered" case. **CONTINGENCY:** if sustained 2-motor stall is confirmed (docs/01 OQ-06 open), widen M1–M4 to 2.0 mm or add the B.Cu pour-assist fallback.

**Ground rules enforced:** IPC-2221 (k_ext=0.048, k_int=0.024), 1oz outer / 0.5oz inner (JLC04161H-7628). No default widths — every width is number-justified. Signals sit at the 0.2 mm manufacturability floor (=0.74 A @ ΔT10, ≫10× their <20 mA load). Inner layers are dedicated planes → **width_inner = 0 for all 61 nets** (nothing signal-routes inner).

## EasyEDA net-class rollup (apply these classes)

| Class (cls) | EasyEDA class | Nets | Governing width |
|---|---|---|---|
| **POWER_HC** | HighCurrent | VSYS, BAT+, B-, Q7_DRAIN | pour/plane (2.8 mm eff) + via farms |
| **POWER_MOTOR** | Motor | M1-M4 | **1.8 mm** F.Cu (4.97 A@ΔT20; C4/R2-F5) — split into its own class in `design_rules_easyeda.json` |
| **GND_PLANE / GNDA_PLANE** | (planes, split) | GND (min 0.4) / GNDA (min 0.3) | In1 solid plane / B.Cu-only analog island *(GNDA = B.Cu-only per C1; classes split per R2-F11; see docs/47 §6–7)* |
| **POWER** | Power | VBUS(0.5), +3V3(0.5), DW_VDD(0.3) | 0.3–0.5 mm |
| **ANALOG_PWR** | Power | +1V8, OF_VREG | 0.3 mm, GNDA-referenced |
| **USB_DIFF** | USB | USB_DP, USB_DM | 0.25 mm / 0.15 gap (90 Ω) |
| **GATE** | Default | Q1_G–Q4_G, P_GATE, Q7_OCG, Q7_ODG | 0.25–0.3 mm, short |
| **SIGNAL** | Default | 37 nets (I2C/SPI/PWM/CHG_*/CC/sensor ctrl/status LED/WS data + 2 single-pad) | 0.2 mm |

## THREE enforcement findings (reclassify docs/35 applied classes)

1. **HighCurrent class "1.0 mm track" is WRONG for VSYS/BAT+/B-/Q7_DRAIN — FAIL as a trace.** 1.0 mm = 2.39 A; the rail carries 10.5 A peak / 3–5 A continuous. A 1.0 mm (or even 2.8 mm) trace CANNOT carry this — it **must be plane + pour**. IPC needs 7.69 mm@ΔT10 / 5.05 mm@ΔT20 for 10.5 A. Verdict: **enforce method=pour/plane (In2 + F.Cu spreader), not the 1.0 mm class track.**
2. **USB class "0.2 mm / 0.2 mm gap" does NOT give 90 Ω — reclassify.** On the F-over-In1 7628 microstrip (h=0.2104 mm, Er≈4.3), 0.20/0.20 computes to **~110 Ω** (too high). To hit the stated 90 Ω target use **w=0.25 mm / gap=0.15 mm (Zdiff≈92.6 Ω)** or w=0.30/gap 0.20 (89.4 Ω). *However*, ESP32-C3 USB is Full-Speed (12 Mbps); at the ~25 mm run length (USBC1 A6/A7 → D6 → U4.26/27) the pair is electrically short, so **strict impedance control is NOT mandatory** — symmetric routing over continuous In1 GND with matched length (skew ≤0.15 mm) is sufficient. The width correction is free, so apply 0.25/0.15 anyway. Priority 1 (route/hand-finish first, reserve the lane).
3. **Motor class "1.0 mm" is CONDITIONAL for M1–M4.** 1.0 mm = 2.39 A covers ~2 A hover, but a 2-motor **stall = 5 A** needs 1.82 mm@ΔT20. Verdict: **widen M1–M4 to 1.2 mm minimum (2.73 A@ΔT10); go to 1.8 mm or add a B.Cu pour if the client confirms sustained 2-motor stall.** Never leave a 0.2 mm series segment (docs/40 caught M3 as mostly-0.2 mm → local hot-spot). All Power-class nets (VBUS 0.5 mm@1 A, +3V3 0.5 mm) PASS.

## The real bottleneck is pad→plane connectivity, not trace width (placement FROZEN, no moves needed)

Every high-current pad (24 VSYS, 13 BAT+, all M1–M4, B-) is on **F.Cu**, but the power plane is **In2** — so each pad reaches its pour only through a stub + vias. This is the docs/40 CONDITIONAL. Mandatory reinforcements (all achievable without moving parts):
- **Q6.2 (BAT+) / Q6.3 (VSYS)** — AO3401A SOT-23 pads are only **1.0×0.8 mm**: no trace width can carry 10.5 A here. Drop **≥4× 0.4/0.5 mm via arrays at Q6.2 and Q6.3** into In2 + widen adjacent copper to ≥2.5 mm (or local F pour). NOTE the SOT-23 package itself thermally limits sustained current — a part-rating concern (docs/05 §7 flags the 8205A/switch chain as "thin") outside routing scope, flagged for the schematic owner.
- **CN5/CN6/CN8 (VSYS motor feeds)** — add ≥3× 0.4 mm vias each into the In2/F VSYS pour (CN7.1 is already via-in-pad). 3.43 mm connector pads accept full width.
- **FS8205A Q5 (B-, Q7_DRAIN)** — 0.4 mm-wide TSSOP pads → use pour + multiple vias; Q7_DRAIN is a short drain-drain node fully inside the Q5 footprint (fat local fill).
- **GND** — stitch every motor-FET source (Q1–Q4.2) and connector return to In1 with ≥2 vias; λ/20 stitching board-wide.

## Routing order — ⚠️ SUPERSEDED (R2-F6)

> ✅ **RESOLVED (R2-F6): this width-agent order is SUPERSEDED.** The **canonical** routing order is **docs/47 §10 + `route_sequence.json`** (HC power/pours FIRST → switching loops → USB → analog → sensors → bulk autoroute → GND LAST). The width-agent's original "USB-first" ordering below is retained only as historical context — **do not drive from it.**

*(Historical, superseded)* ~~1 = USB_DIFF · 2 = critical signals · 3 = other signals + GATE · 4 = POWER + ANALOG_PWR · 5 = M1–M4 · 6 = VSYS/BAT+/B-/Q7_DRAIN pours · 7 = GNDA then GND planes · 8 = single-pad.~~

## Full 61-net table

Widths in mm. Icont/Ipk in A. "Neck" = min_neck_mm. Priority 1 = route first. Notes with per-net rationale live verbatim in `trace_width_table.json`.

| Net | Class | V | Icont | Ipk | W outer | W inner | Neck | Layers | Pri | Method | Source |
|---|---|---|---|---|---|---|---|---|---|---|---|
| GND | GND_PLANE | 0 V (return) | 5 | 10.5 | 5 | 0 | 0.4 | In1 solid plane (0.5oz) + F/B 1oz fill | 7 | plane | docs/05 §5 (return of 10.5A pk); docs/35 stackup In1; docs/40 §2 |
| GNDA | GND_PLANE | 0 V (analog return) | 0.05 | 0.1 | 0.5 | 0 | 0.3 | In1 island + B.Cu fill (sensor side) | 7 | plane | verification/00 (GNDA star-tie R33, 26 pads); docs/05 §4a |
| VSYS | POWER_HC | 3.0–4.5 V | 5 | 10.5 | 2.8 | 0 | 0.5 | In2 plane + F.Cu pour over Q6→CN5-8 motor region | 6 | pour | docs/05 §4b,§5 (~5A cont / 10.5A pk); docs/40 §4 (highest-priority fix) |
| BAT+ | POWER_HC | 3.0–4.2 V | 5 | 10.5 | 2.8 | 0 | 0.5 | In2 plane (601mm²) + local F.Cu pour Q6.2↔cell | 6 | pour | docs/05 §5,§7; docs/40 §4 (Q6.2 = full discharge current) |
| B- | POWER_HC | ~0 V (pack neg, pre-protection) | 5 | 10.5 | 2.8 | 0 | 0.4 | In2 pour + F.Cu (protection cluster) | 6 | pour | docs/05 §10; verification/00 (B- returns through FS8205A, NOT GND) |
| Q7_DRAIN | POWER_HC | ~0 V (FS8205A common drain) | 5 | 10.5 | 2 | 0 | 0.4 | F.Cu local pour (within Q5 footprint) | 6 | wide-trace | docs/35 L3 HighCurrent; docs/05 §10 |
| M1 | POWER_MOTOR | 0–4.2 V (PWM switched) | 2.5 | 5 | **1.8** | 0 | 0.8 | F.Cu (Q1/CN1/D1 all top) + optional B pour | 5 | wide-trace | docs/05 §4b (2.5A cont, up to 2 motors/ch); docs/40 §4 |
| M2 | POWER_MOTOR | 0–4.2 V (PWM switched) | 2.5 | 5 | **1.8** | 0 | 0.8 | F.Cu + optional B pour | 5 | wide-trace | docs/05 §4b; docs/40 §4 |
| M3 | POWER_MOTOR | 0–4.2 V (PWM switched) | 2.5 | 5 | **1.8** | 0 | 0.8 | F.Cu + optional B pour | 5 | wide-trace | docs/05 §4b; docs/40 §4 (M3 was worst offender) |
| M4 | POWER_MOTOR | 0–4.2 V (PWM switched) | 2.5 | 5 | **1.8** | 0 | 0.8 | F.Cu + optional B pour | 5 | wide-trace | docs/05 §4b; docs/40 §4 |
| VBUS | POWER | 5 V | 0.75 | 1 | 0.5 | 0 | 0.3 | F.Cu | 4 | wide-trace | docs/05 §8 (charge ≤0.6A); docs/40 §4 (≤1A, widen to 0.5mm) |
| +3V3 | POWER | 3.3 V | 0.11 | 0.4 | 0.5 | 0 | 0.3 | In2 polygon + F/B stubs (36 pads) | 4 | pour | docs/05 §4a (0.11A typ / 0.4A pk at TX+ToF+optical coincidence) |
| +1V8 | ANALOG_PWR | 1.8 V | 0.009 | 0.009 | 0.3 | 0 | 0.25 | B.Cu (local U9→U5, all pads on B) | 4 | trace | docs/05 §4a (PMW3901 core 8-9mA); verification/00 |
| OF_VREG | ANALOG_PWR | ~1.8 V (PMW3901 internal reg) | 0.005 | 0.01 | 0.3 | 0 | 0.25 | B.Cu (local, U5.4↔C23/C24) | 4 | trace | verification/00 (PMW3901 VREG bypass); docs/35 Power class |
| DW_VDD | POWER | 3.0–4.2 V | 0.001 | 0.001 | 0.3 | 0 | 0.2 | F.Cu (protection cluster) | 4 | trace | verification/00 (DW01A VDD via R31 from BAT+); docs/35 Power class |
| USB_DP | USB_DIFF | 0–3.3 V (USB2.0 FS) | 0.05 | 0.05 | 0.25 | 0 | 0.15 | F.Cu over continuous In1 GND | 1 | trace | docs/35 L4 (USB critical); ESP32-C3 native USB FS; JLC04161H-7628 stack |
| USB_DM | USB_DIFF | 0–3.3 V (USB2.0 FS) | 0.05 | 0.05 | 0.25 | 0 | 0.15 | F.Cu over continuous In1 GND | 1 | trace | docs/35 L4; ESP32-C3 native USB FS; JLC04161H-7628 stack |
| I2C_SCL | SIGNAL | 0–3.3 V | 0.005 | 0.02 | 0.2 | 0 | 0.15 | F/B (U4 F, U12/U6 F, sensors) | 2 | trace | verification/00 (I2C: ToF 0x29, FG 0x36, expander 0x20; 4.7k pull-ups); net_connection §19 |
| I2C_SDA | SIGNAL | 0–3.3 V | 0.005 | 0.02 | 0.2 | 0 | 0.15 | F/B | 2 | trace | verification/00; net_connection §19 |
| SPI_SCLK | SIGNAL | 0–3.3 V | 0.01 | 0.02 | 0.2 | 0 | 0.15 | F→B (U4 F to U5/U8 on B) | 2 | trace | verification/00 (SPI shared IMU U8 + optflow U5); net_connection §19 |
| SPI_MOSI | SIGNAL | 0–3.3 V | 0.01 | 0.02 | 0.2 | 0 | 0.15 | F→B | 2 | trace | verification/00; net_connection §19 |
| SPI_MISO | SIGNAL | 0–3.3 V | 0.01 | 0.02 | 0.2 | 0 | 0.15 | F→B | 2 | trace | verification/00; net_connection §19 |
| IMU_CS | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F→B | 2 | trace | verification/00 (IMU_CS/IO9 idle-high boot strap); net_connection §19 |
| OF_CS | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F→B | 2 | trace | verification/00 (OF_CS/IO7 idle-high via R12); net_connection §19 |
| IMU_INT | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F→B | 2 | trace | verification/00 (only hardware IRQ → IO3); net_connection §19 |
| OF_INT | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F/B | 2 | trace | verification/00 (slow line on PCF8574 expander); net_connection §19 |
| TOF_INT | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F/B | 2 | trace | verification/00 (ToF GPIO1 int → expander); net_connection §19 |
| TOF_XSHUT | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F/B | 2 | trace | verification/00 (ToF shutdown → expander); net_connection §19 |
| WS_DIN | SIGNAL | 0–3.3 V (WS2812 data) | 0.01 | 0.02 | 0.2 | 0 | 0.15 | F.Cu | 2 | trace | verification/00 (IO10, 330R series R11); net_connection §19 |
| LED1_DIN | SIGNAL | 0–VSYS (WS2812 data) | 0.01 | 0.02 | 0.2 | 0 | 0.15 | F.Cu | 2 | trace | verification/00; net_connection §19 |
| WS_D2 | SIGNAL | 0–VSYS (WS2812 data) | 0.01 | 0.02 | 0.2 | 0 | 0.15 | F.Cu | 2 | trace | verification/00; net_connection §19 |
| PWM1 | SIGNAL | 0–3.3 V | 0.005 | 0.02 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/05 §11 (4 PWM → low-side FET gates via 47R); net_connection §19 |
| PWM2 | SIGNAL | 0–3.3 V | 0.005 | 0.02 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/05 §11; net_connection §19 |
| PWM3 | SIGNAL | 0–3.3 V | 0.005 | 0.02 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/05 §11; net_connection §19 |
| PWM4 | SIGNAL | 0–3.3 V | 0.005 | 0.02 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/05 §11; net_connection §19 |
| Q1_G | GATE | 0–3.3 V | 0.01 | 0.07 | 0.25 | 0 | 0.2 | F.Cu (Q1/R3/R4 all top) | 3 | trace | docs/05 §11 (47R gate R + 100k pulldown); net_connection §19 |
| Q2_G | GATE | 0–3.3 V | 0.01 | 0.07 | 0.25 | 0 | 0.2 | F.Cu | 3 | trace | docs/05 §11; net_connection §19 |
| Q3_G | GATE | 0–3.3 V | 0.01 | 0.07 | 0.25 | 0 | 0.2 | F.Cu | 3 | trace | docs/05 §11; net_connection §19 |
| Q4_G | GATE | 0–3.3 V | 0.01 | 0.07 | 0.25 | 0 | 0.2 | F.Cu | 3 | trace | docs/05 §11; net_connection §19 |
| P_GATE | GATE | 0–4.2 V (P-FET gate) | 0.01 | 0.05 | 0.3 | 0 | 0.2 | F.Cu | 3 | trace | docs/05 §11 (master latch); verification/00 (Q6 gate, R21 100k pull-up, U13 drive) |
| Q7_OCG | GATE | ~0–4.2 V | 0.001 | 0.005 | 0.25 | 0 | 0.2 | F.Cu (Q5↔U11 local) | 3 | trace | verification/00 (DW01A OC drive → FS8205A); net_connection §19 |
| Q7_ODG | GATE | ~0–4.2 V | 0.001 | 0.005 | 0.25 | 0 | 0.2 | F.Cu (Q5↔U11 local) | 3 | trace | verification/00 (DW01A OD drive → FS8205A); net_connection §19 |
| CHG_STAT | SIGNAL | 0–3.3 V (open-drain) | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/00 (TP4056 /CHRG → expander P2); net_connection §19 |
| CHG_PROG | SIGNAL | ~1.2 V | 0.001 | 0.001 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/05 §8 (Vprog 1.2V, R28 2k sets ~0.58A); net_connection §19 |
| CHG_TEMP | SIGNAL | ~1.5 V | 0.001 | 0.001 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/00 (TEMP disabled via R29 10k→GND, no NTC); net_connection §19 |
| EN | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/00 (EN reset RC: R16 10k + C16); net_connection §19 |
| FG_ALRT | SIGNAL | 0–3.3 V (open-drain) | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/00 (MAX17048 ALRT → expander); net_connection §19 |
| LDO_EN | SIGNAL | 0–VSYS | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/05 §11 (LDO EN tied to latch via R32); net_connection §19 |
| PWR_INT | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/07 (LTC2954 U13.5 INT); net_connection §19 |
| PWR_KILL | SIGNAL | 0–3.3 V | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/07 (LTC2954 KILL); net_connection §19 |
| PWR_BTN_N | SIGNAL | 0–BAT+ | 0.001 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/07 (SW1 → LTC2954 /ONB); net_connection §19 |
| PDT_T | SIGNAL | analog RC | 0.001 | 0.001 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/07 (LTC2954 PB timer, C38 sets turn-off delay); net_connection §19 |
| LED_CHG | SIGNAL | 0–3.3 V | 0.003 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/44 + verification/00 (D9 CHG LED via TP4056 /STDBY U10.6); net_connection §19 |
| LED_HB | SIGNAL | 0–3.3 V | 0.003 | 0.005 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/44 (D8 heartbeat via expander P7); net_connection §19 |
| LEDPWR_A | SIGNAL | 3.3 V (LED anode) | 0.005 | 0.01 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/44 (D7 PWR LED, R36 from +3V3); net_connection §19 |
| LEDHB_A | SIGNAL | 3.3 V (LED anode) | 0.005 | 0.01 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/44 (D8 anode, R37 from +3V3); net_connection §19 |
| LEDCHG_A | SIGNAL | 5 V (LED anode from VBUS) | 0.005 | 0.01 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | docs/44 (D9 anode, R38 from VBUS); net_connection §19 |
| CC1 | SIGNAL | 0–3.3 V (USB-C CC) | 0.001 | 0.001 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/00 (USB-C sink Rd 5.1k, R26); net_connection §19 |
| CC2 | SIGNAL | 0–3.3 V (USB-C CC) | 0.001 | 0.001 | 0.2 | 0 | 0.15 | F.Cu | 3 | trace | verification/00 (Rd 5.1k, R27); net_connection §19 |
| EXP_INT | SIGNAL | 0–3.3 V | 0 | 0 | 0 | 0 | 0 | n/a | 8 | none | verification/00 M9 (PCF8574 /INT, single pad U7.13 — polled-only) |
| WS_DOUT | SIGNAL | 0–VSYS (WS2812 data) | 0 | 0 | 0 | 0 | 0 | n/a | 8 | none | verification/00 (WS2812B chain end, single pad U3.2 — intentional) |

## Width assumptions (stated, per hard-rule 3)

- Layer codes in `net_pad_map.json`: layer 1 = F.Cu (top, 1oz), layer 2 = B.Cu (bottom, 1oz outer), layer 12 = multi-layer TH (USBC1). In1/In2 are the inner 0.5oz planes and are NOT in the pad map because no component pad lands on an inner layer.
- Stackup per docs/35 + task: F(1oz) / In1 = solid GND plane (0.5oz) / In2 = power plane+pours VSYS/BAT+/+3V3 (0.5oz) / B(1oz). Therefore NO signal routes on an inner layer → width_inner_mm = 0 for every net; inner copper is dedicated planes only (width there is "plane", not a trace width).
- IPC-2221: w = (I/(k·ΔT^0.44))^1.379 / (1.378·oz), k_ext=0.048 / k_int=0.024, 1oz=1.378 mils. Verified widths (1oz ext): 0.2 mm=0.74 A@ΔT10; 0.5 mm=1.45 A; 1.0 mm=2.39 A; 1.2 mm=2.73 A; 1.8 mm=3.66 A; 2.5 mm=4.65 A (ΔT10) / 6.30 A (ΔT20). 10.5 A needs 7.69 mm@ΔT10 or 5.05 mm@ΔT20 → a trace is impossible, hence plane/pour.
- Currents from `docs/05_Power_Architecture.md`: VSYS ~0.12 A idle / 3.4–4.9 A active / 10.5 A peak (§4b,§5,§7); +3V3 0.11 A typ / 0.4 A peak (§4a); PMW3901 core (+1V8) 8–9 mA (§4a); WS2812B ≤0.06 A total (§4b); TP4056 charge ≤0.6 A set by R28 2k (§8).
- Per-motor-channel current: docs/05 §4b says per-motor 0.8–1.2 A hover / 1.5–2.5 A stall, up to 2 motors/channel. Adopted M1–M4 = 2.5 A continuous / 5.0 A peak (2-motor stall), consistent with docs/35 (2.5 A cont, 5 A stall) and docs/40 §4. ASSUMPTION: stall is transient; if the client confirms sustained 2-motor stall, widen M-nets to 1.8 mm or add B.Cu pour assist (per-motor stall pending 01 OQ-06).
- BAT+ / B- / Q7_DRAIN carry the full pack discharge = VSYS current (single-cell series path): 3–5 A continuous, 10.5 A peak. B- and Q7_DRAIN are constrained by the FS8205A (Q5) pad geometry (0.4 mm-wide TSSOP pads), and Q6 (AO3401A, SOT-23) VSYS/BAT+ pads are only 1.0×0.8 mm.
- VBUS current = TP4056 charge (~0.6 A) + idle system via D5 OR (~0.15 A) ≈ 0.75 A; sized to 1.0 A per docs/40 §4. Motors are battery-only (USB capped at 3 A, cannot source motor peaks — docs/05 §5).
- USB is ESP32-C3 native USB Full-Speed (12 Mbps) only (no High-Speed). USB diff impedance computed on JLC04161H-7628: F.Cu microstrip over In1 GND, h=0.2104 mm (7628 prepreg), Er≈4.3, t=0.035 mm (1oz). Edge-coupled-microstrip model.
- Via ampacity (JLCPCB ~25 µm plating, docs/40 §1c): 0.3 mm drill ~0.9 A(ΔT10)/1.22 A(ΔT20); 0.4 mm ~1.11/1.50 A; 0.5 mm ~1.30/1.76 A. High-current pad→plane junctions sized by paralleling vias (conservatively 1–1.5 A each).
- Signal-net currents (I2C/SPI/PWM/gate/status/CC/sensor control) are all <100 mA (mostly <20 mA); the 0.2 mm floor (0.74 A) is manufacturability-driven (JLC design floor 0.127 mm capability, 0.2 mm chosen for yield), not thermal.
- GND (In1 solid plane) and GNDA (In1 island) return currents were taken as the mirror of the source rails (GND peak 10.5 A return; GNDA <50 mA sensor return). Placement is FROZEN — no net required a component move to route; the high-current constraints are pad→plane via/pour issues, not routing blockages.
