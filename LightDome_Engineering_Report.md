# Techcrus "Light Dome" — Engineering Report (Client Handoff)

**Project:** Light Dome — BB‑8‑style illuminated, thrust‑stabilized robotic sphere (nano‑drone class)
**Prepared for:** Client (Techcrus)
**Date:** 2026‑07‑02
**Design tool:** EasyEDA Pro V3.2.148 (schematic + placement) → KiCad 10 (routing verification + fabrication)
**Fabrication class:** JLCPCB 4‑layer, 1 oz outer / 0.5 oz inner, 1.6 mm, 40 × 55 mm

---

## 1. Executive Summary

The Light Dome is a compact battery‑powered illuminated robotic sphere built around an **ESP32‑C3‑MINI‑1U** Wi‑Fi MCU with a full sensor suite (6‑axis IMU, optical‑flow, time‑of‑flight ranging), **4 independent motor channels**, an addressable **RGB light dome**, and a complete **1S LiPo power system** (USB‑C charge + program, cell protection, fuel gauge, latching push‑button power control).

| Metric | Value |
|---|---|
| Board size | **40 × 55 mm**, 4‑layer, 1.6 mm |
| Components | **109** (11 functional ICs + 2 RGB LED‑ICs, 7 FETs, 9 diodes/LEDs, 4 connectors + 8 motor terminals, 2 battery tabs, 1 button, ~76 passives) |
| Nets | **61** (59 routed + 2 single‑pad by design) |
| Routing | **100 % routed**, all 4 layers |
| DRC | **0 errors / 0 unconnected** (verified in KiCad against the JLCPCB 4‑layer ruleset) |
| Ground system | Full GND copper pour on top + bottom, **169 stitching vias** |
| Fabrication files | Gerbers + Excellon drill exported, JLCPCB‑ready |

**Status: routed, DRC‑clean, fabrication files generated — ready for prototype fabrication**, subject to the component‑rating sign‑offs in §10.

---

## 2. Product Overview & Requirements

A BB‑8‑style thrust‑stabilized illuminated sphere. Core capabilities:

- **Compute / connectivity:** ESP32‑C3 (RISC‑V, Wi‑Fi + BLE), native USB for programming.
- **Sensing:** 6‑axis IMU (attitude), optical‑flow (ground motion), 1‑D time‑of‑flight (height/proximity).
- **Actuation:** 4 low‑side motor channels (≤ 2 motors per channel).
- **Lighting:** 2 addressable WS2812B RGB LEDs (the "light dome") + 3 status LEDs (power / heartbeat / charge).
- **Power:** single‑cell (1S) LiPo, ≤ 1800 mAh; USB‑C charge & program; cell protection; fuel gauge; latching soft power button with hardware force‑off.
- **Mechanical:** downward‑facing optical/ToF apertures at board centre; motor wire terminals along one edge; USB‑C flush on the opposite edge; 4 × M2 mounting holes.

---

## 3. System Architecture

```
                 ┌──────────── USB‑C (charge + native USB program) ──────────┐
                 │  USBLC6 ESD ─ CC 5.1k ─ D5 OR‑diode                        │
                 ▼                                                            │
   1S LiPo ─ DW01A+2×FS8205A protection ─ Fuel gauge ─ TP4056 charger ────────┘
     │  (BAT+/B‑)                (MAX17048)      │
     ▼                                           ▼
   Q6 AO3401A P‑FET  ◄── LTC2954‑2 latch ◄── SW1 push‑button
   (master switch)        (U13)                                 
     │ VSYS (3.0–4.2 V, ≈10 A pk)
     ├──────────────► LDO1 ME6211C33 ──► +3V3 (logic/sensors)
     │                                     └─► U9 ME6211C18 ──► +1V8 (optical core)
     ├──► 4 × motor channels  (Q1‑Q4 AO3400A low‑side + SS54 flyback + terminals CN1‑CN8)
     └──► 2 × WS2812B RGB dome LEDs
                                   
   ESP32‑C3 (U4) ── SPI ──► IMU (ICM‑42688) + optical‑flow (PMW3901)
                 ── I²C ──► ToF (VL53L3CX) + fuel gauge + PCF8574 I/O expander
                 ── USB ──► USB‑C   ── PWM ──► motor gates   ── data ──► RGB dome
   PCF8574 expander (U7): power kill/int, charge status, fuel alert, ToF ctrl, optical int, status LED
```

**Partitioning on the PCB:** quiet logic (MCU, USB, expander) upper‑left; sensors bottom‑centre (downward apertures) with an isolated analog ground (**GNDA**); noisy power + motors on the right/lower‑right.

---

## 4. Bill of Materials (109 components)

### 4.1 Integrated circuits & active devices

| Ref | Part | Function | Package | Interface |
|---|---|---|---|---|
| **U4** | ESP32‑C3‑MINI‑1U‑N4 | MCU + Wi‑Fi/BLE (4 MB flash, IPEX ext. antenna) | 61‑pad module | USB / SPI / I²C / PWM |
| **U5** | PMW3901MB‑TXQT | Optical‑flow sensor (downward) | COB‑28 | SPI (≤ 2 MHz) |
| **U8** | ICM‑42688‑P | 6‑axis IMU (accel + gyro) | LGA‑14 | SPI (≤ 24 MHz) |
| **U12** | VL53L3CXV0DH/1 | Time‑of‑flight ranging (downward) | Opto‑12 | I²C (0x29) |
| **U6** | MAX17048G+ | Fuel gauge (ModelGauge) | TDFN‑8 | I²C (0x36) |
| **U7** | PCF8574T | 8‑bit I²C I/O expander | SOP‑16 | I²C (0x20) |
| **U10** | TP4056 | 1S Li‑ion linear charger (0.58 A) | ESOP‑8 | — |
| **U11** | DW01A | Cell‑protection controller | SOT‑23‑6 | — |
| **U13** | LTC2954ITS8‑2 | Push‑button on/off + hardware force‑off | TSOT‑23‑8 | — |
| **LDO1** | ME6211C33M5G‑N | 3.3 V LDO (500 mA) | SOT‑23‑5 | — |
| **U9** | ME6211C18M5G‑N | 1.8 V LDO (optical‑flow core) | SOT‑23‑5 | — |
| **U2, U3** | WS2812B | Addressable RGB LED (light dome) | LED‑4P | 800 kHz data |
| **Q1‑Q4** | AO3400A | Motor low‑side N‑FET (per channel) | SOT‑23 | — |
| **Q5, Q10** | FS8205A ×2 (parallel) | Dual protection N‑FET (10 A path) | TSSOP‑8 | — |
| **Q6** | AO3401A | Master load‑switch P‑FET | SOT‑23 | — |
| **D1‑D4** | SS54 | Motor flyback (5 A Schottky) | SMA | — |
| **D5** | SS14 | VBUS→VSYS OR‑diode | SMA | — |
| **D6** | USBLC6‑2SC6 | USB D± ESD protection | SOT‑23‑6 | — |
| **D7‑D9** | KT‑0603W | Status LEDs (power / heartbeat / charge) | 0603 | — |

### 4.2 Connectors & electromechanical

| Ref | Part | Function |
|---|---|---|
| **USBC1** | TYPE‑C‑31‑M‑12 | USB‑C receptacle (charge + native USB program) |
| **CN1‑CN4** | 5017 solder pad | Motor drive outputs (channels M1‑M4) |
| **CN5‑CN8** | 5017 solder pad | Motor power feeds (VSYS) |
| **BT1 / BT2** | 5017 solder pad | Battery tabs (BAT+ / B‑) |
| **SW1** | TS‑1187A | Push‑button (soft power on/off) |
| **MH1‑MH4** | M2 mounting hole, 2.2 mm NPTH | PCB‑to‑chassis mounting — one per corner, 3.5 mm inset (Ø2.2 non‑plated, copper kept ≥0.25 mm clear) |

### 4.3 Passives (summary)

- **Resistors (0603, ~30):** gate resistors 47 Ω (R1/R3/R5/R7) + 100 kΩ gate pulldowns; I²C pull‑ups 4.7 kΩ (R14/R15); CC 5.1 kΩ (R26/R27); charge‑set 2 kΩ (R28 → 0.58 A); LTC2954 pull‑ups 100 kΩ (R34/R35); WS2812B series 330 Ω (R11); status‑LED series; R33 = **0 Ω GNDA↔GND star‑tie**.
- **Capacitors (0603 + bulk, ~38):** MLCC decoupling 100 nF at every IC supply pin; bulk 22 µF (C1/C2), 10 µF (multiple), 1 µF; **C36 220 µF** VSYS reservoir; **C38 0.33 µF** LTC2954 hold‑off timer (≈ 2.1 s force‑off).

*Full per‑designator values are in the machine BOM (`build/…`) and the routed board file; procurement per the client's sourcing list.*

---

## 5. Detailed Subsystem Design

### 5.1 MCU — ESP32‑C3‑MINI‑1U (U4)
RISC‑V single‑core, Wi‑Fi + BLE, **native USB‑Serial‑JTAG** (only programming path — no external USB‑UART). IPEX external antenna (‑1U), so **no PCB antenna keep‑out** required. GPIO map:
- **SPI (shared):** IO4 SCLK / IO5 MISO / IO6 MOSI → IMU + optical‑flow; IO9 = IMU CS (boot strap), IO7 = optical CS, IO3 = IMU interrupt.
- **I²C (400 kHz):** IO2 SDA / IO8 SCL → ToF + fuel gauge + expander (IO8 is a boot strap held high by the 4.7 k pull‑up).
- **PWM:** IO0/IO1/RXD0/TXD0 → 4 motor gates via 47 Ω series resistors.
- **USB:** IO18 D‑ / IO19 D+ → USB‑C via USBLC6.
- **Dome data:** IO10 → 330 Ω → WS2812B chain.

### 5.2 Power Architecture

**Charge path:** USB‑C VBUS → TP4056 (U10, R28 = 2 kΩ → **0.58 A** CC) → BAT+. USB‑C CC pins pulled by 5.1 kΩ (sink role). D6 (USBLC6) clamps D± ESD.

**Discharge / protection:** cell BAT+ / B‑; **DW01A (U11) + 2 × FS8205A (Q5 ‖ Q10)** provide over‑charge / over‑discharge / over‑current protection. The two FS8205A in **parallel** were added to carry the ~10.5 A peak (a single FS8205A is ~6 A continuous). Protected pack‑negative becomes board **GND**.

**Master switch:** BAT+ → **Q6 AO3401A P‑FET** → **VSYS** (3.0–4.2 V, ~10 A peak: motors + LEDs + LDO input). Q6's gate (`P_GATE`) is held OFF by a 100 kΩ pull‑up to BAT+ and switched ON by the LTC2954.

**Power controller — LTC2954‑2 (U13):** a datasheet‑proven push‑button on/off controller that replaced an earlier non‑functional discrete latch. It provides:
1. **Latching push‑button ON** (SW1) — 512 ms guaranteed‑on window, MCU boots with no keep‑alive race.
2. **Button‑event interrupt** (`PWR_INT` → expander P1) — MCU runs a graceful shutdown.
3. **MCU‑commanded OFF** (`PWR_KILL` ← expander P0) — software power‑off.
4. **Hardware force‑OFF** — long‑press SW1 ≈ **2.1 s** (set by C38 0.33 µF) releases the load switch **independent of firmware** (safety kill). Off‑state draw ≈ 6 µA.

**Rails:** VSYS → **LDO1 (ME6211C33) → +3V3** (all logic/sensors, ~0.11 A typ / 0.4 A peak); +3V3 → **U9 (ME6211C18) → +1V8** (PMW3901 core only). D5 (SS14) ORs VBUS onto VSYS so the board also powers up on USB for programming.

### 5.3 Sensors (isolated analog ground GNDA)
- **IMU — ICM‑42688‑P (U8):** SPI, +3V3 / +1V8IO, INT → IO3. GND = **GNDA**.
- **Optical‑flow — PMW3901 (U5):** SPI, +3V3 (VDDIO) + **+1V8 core** (from U9), VREG bypass (`OF_VREG`), motion INT → expander. GND = **GNDA**. Downward aperture at board centre.
- **ToF — VL53L3CX (U12):** I²C (0x29), +3V3, XSHUT + GPIO1 via expander. GND = **GNDA**. Downward aperture.
- **Analog ground:** all sensor grounds join the main **GND** at exactly one point — **R33 (0 Ω) star‑tie** — for a clean, low‑noise return.

### 5.4 Motor drivers (4 identical channels)
Each channel: PWM (16–24 kHz) → 47 Ω gate resistor → **AO3400A low‑side N‑FET (Q1‑Q4)** → motor terminal (CN1‑CN4) → **SS54 flyback (D1‑D4)** across motor to VSYS → 100 nF snubber. Channel current 2.5 A continuous / ~5 A peak (2‑motor stall). VSYS motor power via CN5‑CN8.

### 5.5 RGB light dome + status LEDs
2 × **WS2812B (U2/U3)** addressable RGB LEDs, daisy‑chained (IO10 → 330 Ω → U2 → U3), VSYS‑powered. 3 × status LEDs (D7 power, D8 heartbeat via expander, D9 charge via TP4056).

### 5.6 I/O expander — PCF8574T (U7)
8 slow control lines on I²C: P0 = `PWR_KILL` (power off), P1 = `PWR_INT` (button event), P2 = charge status, P3 = fuel‑gauge alert, P4/P5 = ToF XSHUT/INT, P6 = optical INT, P7 = heartbeat LED. Frees the MCU's limited GPIO for the fast buses.

---

## 6. Netlist (61 nets)

**Power/ground (7):** `GND` (92 pads), `+3V3` (36), `GNDA` (26 — sensor analog ground), `VSYS` (24), `BAT+` (13), `VBUS` (10), `B‑` (7), plus `+1V8` (4), `DW_VDD` (3), `OF_VREG` (3).

**Motor (8):** `M1`‑`M4` (channel returns), `Q1_G`‑`Q4_G` (gate drives).

**Comm / bus (10):** `USB_DP` / `USB_DM` (USB 2.0 FS), `I2C_SCL` / `I2C_SDA`, `SPI_SCLK` / `SPI_MOSI` / `SPI_MISO`, `IMU_CS` / `OF_CS`, `WS_DIN` / `WS_D2` / `WS_DOUT` (dome data), `CC1` / `CC2`.

**Sensor / control (24):** `IMU_INT`, `OF_INT`, `TOF_INT`, `TOF_XSHUT`, `PWM1‑4`, `EN`, `CHG_STAT` / `CHG_PROG` / `CHG_TEMP`, `FG_ALRT`, `LDO_EN`, `PWR_KILL` / `PWR_INT` / `PWR_BTN_N` / `PDT_T` / `P_GATE`, `Q7_DRAIN` / `Q7_OCG` / `Q7_ODG` (protection), `LED_*` / `LED*_A` (status), `EXP_INT`.

*Single‑pad by design (no routing): `EXP_INT`, `WS_DOUT` (chain end).*

---

## 7. Per‑Device Pin → Net Matrix (as‑built, verified against the routed board)

The complete pin‑by‑pin connection matrix for every device is provided in the repository at
[`verification/05_device_connection_matrix.md`](verification/05_device_connection_matrix.md) (sensors, MCU, charger, USB, motors) and the current **LTC2954‑2 power controller** below (the verification matrix predates the LTC2954 revision):

| U13 (LTC2954‑2) pin | Net | Function |
|---|---|---|
| 1 V+ | `BAT+` | supply (decoupled by C37 100 nF) |
| 2 PB | `PWR_BTN_N` | push‑button (SW1), active‑low, internal pull‑up |
| 4 GND | `GND` | |
| 5 INT | `PWR_INT` | button‑event interrupt → expander P1 (R34 100 k → +3V3) |
| 6 EN̅ | `P_GATE` | open‑drain, drives Q6 gate = load switch ON |
| 7 PDT | `PDT_T` | hold‑off timer (C38 0.33 µF ≈ 2.1 s) |
| 8 KILL | `PWR_KILL` | MCU‑commanded off ← expander P0 (R35 100 k → +3V3) |

Q6 (AO3401A): S=`BAT+`, G=`P_GATE`, D=`VSYS`. Q5 ‖ Q10 (FS8205A): D=`Q7_DRAIN`, S1=`B‑`, S2=`GND`, gates `Q7_ODG` / `Q7_OCG`. DW01A (U11): VDD=`DW_VDD`, VM=`GND`, VSS=`B‑`, OD/OC=`Q7_ODG`/`Q7_OCG`.

---

## 8. PCB Design & Routing

| Item | Detail |
|---|---|
| Stackup | 4‑layer, 1.6 mm — F.Cu (1 oz sig) / In1 (0.5 oz) / In2 (0.5 oz) / B.Cu (1 oz sig) |
| Size | 40 × 55 mm; USB‑C flush one edge, 8 motor terminals opposite edge, battery tabs right side |
| Routing | **100 % routed**, all 4 layers used; 1428 signal tracks + your manual finishing |
| Vias | 279 total incl. **169 GND stitching vias** |
| Ground system | Full GND copper pour on F.Cu + B.Cu, via‑stitched; sensor analog ground (GNDA) star‑tied at R33 |
| Design rules | JLCPCB 4‑layer: 0.1 mm clearance, 0.09 mm track, 0.2/0.4 mm via, 0.2 mm hole‑to‑hole |
| **DRC** | **0 errors, 0 unconnected nets** (KiCad 10 `kicad-cli` DRC against the JLCPCB ruleset) |

**Design highlights:** solid GND reference under the USB pair and MCU for EMI; wide copper + via farms at the high‑current battery/FET nodes (10 A path is copper‑pour + via‑farm, not traces); flyback loops < 3 mm; optical FoV cones kept copper/via‑free; hand‑solder‑friendly clearances.

---

## 9. Manufacturing / Deliverables

| Deliverable | File |
|---|---|
| Routed board (KiCad) | `LightDome_gnd_stitched.kicad_pcb` (+ `.kicad_pro` ruleset) |
| **Gerbers + drill** (JLCPCB‑ready, 4‑layer) | `LightDome_Gerbers_2026‑07‑02.zip` — F/In1/In2/B copper, silk, mask, paste, edge cuts, PTH+NPTH Excellon |
| DRC report | `drc_delivered.json` (0/0) |
| Netlist / device matrix | `verification/` |
| This report | `LightDome_Engineering_Report.md` |

Gerbers can be uploaded directly to JLCPCB; the 4‑layer stackup auto‑detects.

---

## 10. Open Items & Sign‑offs (before fabrication)

These are **component‑rating / firmware decisions**, not layout defects — the copper is complete and DRC‑clean:

1. **Q6 (AO3401A) & Q5 ‖ Q10 (2×FS8205A) ratings vs the ~10.5 A peak** — the parallel FS8205A pair now shares the discharge/protection path; confirm the continuous‑vs‑peak duty (hover ≈ 3.4–4.9 A) is acceptable, or upsize.
2. **C36 (220 µF, 6.3 V) on VSYS** — VSYS reaches ~4.5 V via USB; recommend a ≥ 10 V part (2× derating) before fab.
3. **Per‑motor stall current & battery C‑rating** — the 6 A / 10.5 A sizing rests on the client brief; confirm the actual motor + cell.
4. **VL53L3CX vs VL53L4CD** — the live BOM uses VL53L3CX (pin‑compatible, higher VCSEL current); confirm the shipped part.
5. **Programming / recovery** — programming is USB‑C native only (no external header); confirm this is acceptable for the prototype.
6. **Firmware:** poll expander P1 (`PWR_INT`) for button events; drive P0 (`PWR_KILL`) low to power off; long‑press is a hardware backstop (no keep‑alive needed).

---

*Prepared from the live EasyEDA Pro design and the KiCad‑verified routed board. Full design history, routing strategy, and per‑subsystem analysis are in the repository `docs/` and `verification/` folders.*
