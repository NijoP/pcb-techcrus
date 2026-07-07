# 33 — Light Dome PCB: Codified Engineering Model & Knowledge Graph

> Single source of truth for component placement. Built deterministically from `kicad/LightDome/LightDome.kicad_pcb` (2026-06-29). Geometry is exact (pcbnew), not estimated. Drives the 6-agent placement workflow (`.claude/agents/pcb-*`).

## Board
- Outline **55.1×35.1 mm**, centre [148.5, 105.0], 4-layer, 1 oz.
- Stackup: F.Cu signal · In1.Cu GND plane · In2.Cu VSYS plane · B.Cu signal.
- Mounting holes (untouchable keep-outs): H4[172.5, 119.0], H3[124.5, 119.0], H2[172.5, 91.0], H1[124.5, 91.0]
- Utilization: board 1934.0 mm², courtyard 1211.0 mm² → **62.6%** density; side balance {'F': 50, 'B': 54}.

## Functional zones
- **LOGIC_LEFT** x[121.8,138.9] y[88.2,121.8] (F top / B decaps): ESP32 MCU + boot/EN
- **SENSORS_CENTRE** x[138.9,154.9] y[88.2,121.8] (F IMU / B optical+ToF): GNDA island, downward optics
- **POWER_MOTOR_RIGHT** x[154.9,175.2] y[88.2,121.8] (F): charge/protect/reg + 4 motor channels
- **USB_EDGE** x[132.9,144.9] y[113.5,122.5] (F bottom edge): USB-C charge/program + ESD

## Functional blocks (knowledge-graph nodes)
- **BATTERY_PROTECTION** (14): C11, C12, C26, C29, C31, Q5, Q6, R19, R21, R22, R23, R31, U11, U6
- **CHARGER** (3): R28, R29, U10
- **EXPANDER** (1): U7
- **LIGHT_DOME** (2): U2, U3
- **MCU** (4): C16, R11, SW1, U4
- **MECH** (4): H1, H2, H3, H4
- **MOTOR_CH1** (4): D1, Q1, R3, R4
- **MOTOR_CH2** (4): D2, Q2, R5, R6
- **MOTOR_CH3** (4): D3, Q3, R7, R8
- **MOTOR_CH4** (4): D4, Q4, R1, R2
- **MOTOR_PADS** (18): C1, C10, C2, C3, C32, C4, C5, C6, C9, CN1, CN2, CN3, CN4, CN5, CN6, CN7, CN8, R32
- **POWER_ENTRY** (8): C27, C28, C30, D5, D6, R26, R27, USBC1
- **REGULATION** (2): LDO1, U9
- **SENSORS** (29): C13, C14, C15, C17, C18, C19, C20, C21, C22, C23, C24, C33, C34, C35, C7, C8, R10, R12, R13, R14, R15, R16, R17, R30, R33, R9, U1, U5, U8
- **SPARE_SW** (7): C25, Q7, Q8, R18, R20, R24, R25

## Dependency graph (block ↔ block, weight = shared critical-net pressure)
- MCU — SENSORS: **21.5**
- EXPANDER — SENSORS: **17.5**
- MCU — POWER_ENTRY: **12.5**
- EXPANDER — MCU: **12.5**
- BATTERY_PROTECTION — EXPANDER: **10.5**
- BATTERY_PROTECTION — MCU: **9.5**
- BATTERY_PROTECTION — SENSORS: **9.5**
- MOTOR_CH4 — MOTOR_PADS: **6.5**
- MOTOR_PADS — REGULATION: **6.5**
- MOTOR_CH1 — MOTOR_PADS: **6.5**
- MOTOR_CH3 — MOTOR_PADS: **6.5**
- MOTOR_CH2 — MOTOR_PADS: **6.5**
- MOTOR_CH4 — REGULATION: **5.5**
- MOTOR_CH4 — POWER_ENTRY: **5.5**
- MOTOR_PADS — POWER_ENTRY: **5.5**
- REGULATION — SENSORS: **5.5**
- MOTOR_CH1 — MOTOR_CH4: **5.5**
- MOTOR_CH1 — REGULATION: **5.5**

## Power flow
- USBC1(VBUS)
- D5/D6
- U10 TP4056 charge
- BAT+ cell
- U11 DW01A + Q5 FS8205A protect
- VSYS spine (In2 plane)
- LDO1 ->+3V3 (In2/plane+trace)
- U9 ->+1V8 (PMW3901 only)

## Signal flow
- USB_DP/DM: USBC1<->D6<->U4
- SPI(OF_*): U4<->U5
- I2C(SDA/SCL): U4<->U7,U6,U1
- PWM/M1-4: U4<->U7<->Q1-4 gates -> CN pads
- WS2812 data: U4->U2->U3

## Ground strategy
- plane: In1.Cu solid GND
- analog_island: GNDA under U5/U1 sensors, single star tie
- isolated_rail: +1V8 local to U5
- stitching: lambda/20 vias plane-to-plane

## Thermal
- Hot: U10 charger, LDO1 3V3 LDO, Q1-4 motor FETs (4x, spread), Q5 FS8205A
- Rule: spread FETs, copper pour for VSYS/M+ heat-spreading, keep hot parts off sensors

## Routing prediction (no routing performed)
- **Signal-trace airwire ≈ 1041.3 mm** (GND/VSYS/+3V3/+1V8 excluded — plane-routed on In1/In2).
- Total via estimate ≈ **238** (plane stitching + signal layer-changes).
- Impedance-sensitive: USB_DP, USB_DM (90ohm diff, short+symmetric).
- High-current (wide copper/pour): VSYS, BAT+, M1, M2, M3, M4 (wide copper/pour).
- Congestion hotspots (5mm cells, x,y→score): (136,102:168.5), (151,102:124.8), (141,102:104.5), (156,92:87.8), (136,107:70.4), (161,97:50.2)

| net | pins | airwire mm | route | via est | difficulty | critical |
|---|---|---|---|---|---|---|
| GND | 91 | 77.0 | plane | 91 | high |  |
| +3V3 | 32 | 62.8 | plane | 32 | high | yes |
| VBUS | 9 | 59.0 | plane | 9 | high | yes |
| VSYS | 23 | 51.8 | plane | 23 | high | yes |
| GNDA | 21 | 48.5 | plane | 21 | high |  |
| I2C_SDA | 5 | 44.6 | trace | 3 | high | yes |
| P_GATE | 5 | 41.1 | trace | 3 | high |  |
| M3 | 4 | 40.4 | trace | 2 | high |  |
| PWM1 | 2 | 37.4 | trace | 0 | med |  |
| I2C_SCL | 5 | 36.8 | trace | 3 | med | yes |
| BAT+ | 12 | 36.0 | plane | 12 | high | yes |
| SPI_SCLK | 3 | 34.5 | trace | 1 | med |  |
| SPI_MISO | 3 | 33.5 | trace | 1 | med |  |
| SPI_MOSI | 3 | 32.9 | trace | 1 | med |  |
| PWR_BTN_N | 3 | 31.9 | trace | 1 | med |  |
| WS_DIN | 2 | 30.2 | trace | 0 | med |  |
| Q2_G | 3 | 29.7 | trace | 1 | med |  |
| IMU_INT | 2 | 29.7 | trace | 0 | med |  |
| PWM2 | 2 | 29.1 | trace | 0 | med |  |
| PWM4 | 2 | 29.0 | trace | 0 | med |  |

## Final placement — executed by the multi-agent workflow (2026-06-29)

Constraint-solver directive applied deterministically (occupancy-grid spiral, 0 courtyard overlap). DRC = 0; signal-trace airwire **998 mm (−17% vs the 1208 mm collision-pack baseline)**.

| Block | side | centre (mm) | engineering justification |
|---|---|---|---|
| MCU | B | (133,99) | ESP32-C3 moved east to (133,104) — fills the empty left third, relieves the (136,102) pin-escape hotspot, shortens MCU↔SENSORS (wt 21.5) and USB D± |
| SENSORS | B | (146,102) | U8 IMU top-centre, U5 optical exact centre + U1 ToF +7mm on the BOTTOM (downward optics) over the GNDA island |
| EXPANDER | F | (151,107) | PCF8574 pulled WEST to (151,107) — was the worst defect at 24.7mm from U4; now serves I²C + 4×PWM at the sensor boundary |
| POWER_ENTRY | B | (140,115) | USB-C flush on bottom-left edge (opening crosses y=122.5), ESD D6 on the D± pins, VBUS bulk caps adjacent to the charger |
| CHARGER | B | (159,95) | TP4056 right of USB-C on the VBUS→BAT+ path |
| BATTERY_PROTECTION | B | (159,104) | DW01A+FS8205A+fuel-gauge clustered right, off the sensor island |
| REGULATION | F | (152,92) | 3V3 LDO centre-right feeding logic/sensors; 1V8 LDO local to PMW3901 (+1V8 isolated) |
| MOTOR_CH1 | F | (160,97) | FET on its CN-pair row (x162.6,y98.5); flyback + gate-R adjacent; di/dt loop tight |
| MOTOR_CH2 | F | (158,103) | FET row x162.6,y103.5 |
| MOTOR_CH3 | F | (161,111) | FET row x162.6,y108.5 |
| MOTOR_CH4 | F | (160,114) | FET row x162.6,y113.5 |
| MOTOR_PADS | B | (161,112) | CN1–8 in 4 aligned edge pairs (outer x173.2 / inner x168.1) between corner holes |
| LIGHT_DOME | F | (154,89) | WS2812 on the open top edge — visible, clear of H2 keepout |
