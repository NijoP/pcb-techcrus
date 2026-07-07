# Remaining ICs — LDOs, expander, LEDs, MOSFETs, diodes — compliance notes

## LDO1 = ME6211C33M5G-N (3V3 LDO), U9(live) = ME6211C18M5G-N (1V8 LDO)
Datasheet: MicrOne ME6211 (SOT-23-5, EN pin, ≥1 µF in/out). https://robu.in/product/me6211c33m5g-n-...
| | VIN | GND | CE(EN) | VOUT | Verdict |
|---|---|---|---|---|---|
| LDO1 (3V3) | VSYS | GND | LDO_EN (R14 100k→VSYS = tracks-on) | +3V3 (C8 10µF+C9 1µF+C10 100nF) | OK |
| U9 (1V8) | +3V3 (C34 1µF) | GNDA | +3V3 (always-on) | +1V8 (C19 1µF+C18 100nF) | OK |
Both have ≥1 µF input + output caps and a driven EN. **PASS.** (ME6211 500 mA is marginal vs ESP32 TX peak per docs — a budget note, not a wiring defect.)

## U7(live) = PCF8574T — I2C GPIO expander
Datasheet: NXP/TI PCF8574. A0/A1/A2=GND → addr **0x20** (non-A part; distinct from MAX17048 0x36, ToF 0x29). VDD=+3V3 (C30 100nF), VSS=GND, SDA/SCL on bus. /INT (pin13)=EXP_INT, polled (no pull-up per design; open-drain INT usually wants a pull-up if used as an interrupt — LOW note). **PASS** (addr strapping + supply correct; add pull-up on /INT only if edge-interrupt is used).

## U2, U3 (live) = WS2812B — addressable RGB
VDD→VSYS, GND→GND, DIN←(U2 from R11 330Ω series off WS_DIN), DOUT(U2)→WS_D2→DIN(U3), DOUT(U3)→WS_DOUT (spare). 100 nF local decap each (C28/C29). Data direction and chain order correct; series R + per-LED decap per WS2812B app notes. **PASS.** Note (R-04, from docs): WS2812B Vdd(min)~3.5 V vs VSYS at low battery — headroom/color risk, not a wiring error.

## Q6(live) = AO3401A — P-FET master load switch; Q1–Q4/Q7/Q8 = AO3400A — N-FETs
- Q6 (AO3401A): S→BAT+, G→P_GATE, D→VSYS; gate pull-up R7 100k→BAT+ (default OFF), turn-on pulls P_GATE low. Vgs within −12 V max. **OK.**
- Q1–Q4 (motor low-side): D→Mn, G→Qn_G (47Ω series off PWMn + 100k gate pulldown), S→GND. Logic-level Vgs(th)~1.4 V, driven by 3.3 V — **OK.** Boot-safe (gate pulldown).
- Q7 (latch N-FET): D→P_GATE, G→Q6_G, S→GND. Q8 (hardware-kill N-FET): D→HOLD, G→OFF_TMR, S→GND. **OK.**
**PASS** — all FET source/drain/gate orientations correct, gate drive in-spec, boot-safe pulldowns present.

## D1–D4 = SS54 (5 A Schottky flyback), D5 = SS14 (1 A Schottky OR-ing)
- D1–D4: Anode→Mn, Cathode→VSYS (freewheel across motor). Polarity correct. **OK.**
- D5: Anode→VBUS, Cathode→VSYS (USB→VSYS OR/reverse-block). Polarity correct. **OK.**
**PASS.**
