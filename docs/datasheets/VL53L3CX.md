# VL53L3CX (U12, live) — ToF ranging sensor — datasheet compliance

- **Live part:** `vl53l3cxv0dh/1`, LCSC **C1864163**, 12-pin optical LGA (`opto-smd_12p_vl53l3cxv0dh`).
- **Doc intent:** `VL53L4CD` (docs/net_connection.md §13). Live is the **VL53L3CX** — pin-compatible sibling in the same 12-lead optical module family (VL53L0X/L1X/L3CX/L4CD share the footprint & pinout), so the substitution is **electrically pin-for-pin valid** (I2C, 3.3 V, XSHUT, GPIO1). Differences are functional, not wiring: VL53L3CX = multi-target histogram, ~3 m+, higher VCSEL current; VL53L4CD = ultra-low-power ≤1.3 m. Both keep default I2C addr **0x29** (no bus conflict with MAX17048 0x36 / PCF8574 0x20). Driver/firmware ULD API differs.
- **Datasheet:** ST DS13204 — https://www.st.com/resource/en/datasheet/vl53l3cx.pdf (pin table via radiolocman mirror). Combined family app schematic: https://www.pololu.com/file/0J1188/vl53l0x-vl53l1x-vl53l3cx-vl53l4cd-time-of-flight-sensor-schematic.pdf

## Datasheet pinout (12-lead) and required connection
| Pin | Name | Datasheet requirement | Live net | Verdict |
|---|---|---|---|---|
| 1 | AVDDVCSEL | VCSEL supply → main supply (2.6–3.5 V), 100 nF close | +3V3 | OK (no dedicated 100 nF at pin — see DS-note) |
| 2 | **AVSSVCSEL** | **VCSEL ground → main GND** | **+3V3** | **CRITICAL WRONG** |
| 3 | GND | main GND | GNDA | OK |
| 4 | GND2 | force to GND domain | GNDA | OK |
| 5 | XSHUT | must always be driven (no float) | TOF_XSHUT (+ 10k pull-up) | OK |
| 6 | GND3 | force to GND domain | GNDA | OK |
| 7 | GPIO1 | open-drain INT (needs pull-up) | TOF_INT (+ 10k pull-up) | OK |
| 8 | DNC | **must be left floating** | —UNCONN— | OK |
| 9 | SDA | I2C data | I2C_SDA | OK |
| 10 | SCL | I2C clock | I2C_SCL | OK |
| 11 | AVDD | main supply, 100 nF + bulk | +3V3 | OK |
| 12 | GND4 | force to GND domain | GNDA | OK |

## Decoupling
Doc allots C20 100 nF + C21 10 µF on +3V3/GNDA (shared). ST recommends 100 nF **each** at AVDD (pin 11) and AVDDVCSEL (pin 1) for the pulsed VCSEL current, plus bulk. Shared bulk is acceptable; a dedicated 100 nF at pin 1 is preferred.

## VERDICT: **FAIL — one CRITICAL wiring defect**
Pin 2 (AVSSVCSEL, the VCSEL ground return) is tied to **+3V3** instead of **GND/GNDA**. Consequences: AVDDVCSEL(pin1)=AVSSVCSEL(pin2)=+3V3 ⇒ **0 V across the VCSEL laser ⇒ sensor cannot emit / cannot range**; if AVSSVCSEL is internally bonded to the substrate ground it is a hard **+3V3→GND short**. Either way the ToF is non-functional. **Fix: rewire U12.2 from +3V3 to GNDA.** After the fix, add a 100 nF close to pin 1 (AVDDVCSEL).
