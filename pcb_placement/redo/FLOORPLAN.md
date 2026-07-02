# Light Dome - FLOORPLAN (40x55 portrait, 4-layer) - REDO

Frame: x 0->40 (L->R), y 0->55 (TOP->BOTTOM). Centre (20,27.5). Stackup F.Cu / In1 GND / In2 VSYS / B.Cu.
Grid 0.25mm. Corner M2 keep-outs r2.6 @ (3.5,3.5)(36.5,3.5)(3.5,51.5)(36.5,51.5).
Signal airwire (norm HPWL, crit x2): before 20.4 -> after 15.3 = **-25%**.

## Partition logic (noise -> quiet)
- **Quiet / logic UP** (USB, MCU, expander) - **Sensors CENTRE on BOTTOM** (float over dead-centre, floor-facing) - **Noisy power+motors DOWN/RIGHT**.
- 10A path runs the RIGHT edge top->down (battery/protect/load-switch) and dumps into the motor FET rows directly below via the In2 VSYS plane + C36 bulk (Q6->bulk 2.2mm).
- 4 identical motor cells stamped L->R sit directly above their own bottom-edge wire terminals.

## ASCII zone map (approx, y increases downward)
```
 x0        10        20        30      40
 +----------------------------------------+ y0
 | [D7 D8 D9]  <<USBC1>>     [U2 U3]      |     Z1 TOP_IO  (status | USB-C mouth | dome LEDs)
 |                [D6/CC/VBUS]            | y6  Z2 USB_SUP
 |  +-----------+        +-------------+  |
 |  |   U4      |        |    U7       |  |     Z3 MCU(+bot decaps) | Z4 EXPANDER(+bot)
 |  | ESP32-C3  |        | PCF8574     |  |
 |  +-----------+        +-------------+  | y21
 |[SW1]                          [U6]     |
 |  .  . . . . . . . . . . . . . .[U10 ] |     Z9 BUTTON(L edge) | Z6 POWER island (R):
 |  .   (BOTTOM) U5  U12  .        [BT1] || 24     U6 fuel / BT1 BT2 batt(R edge) /
 |  . U8   [flow][ToF]   .    [U11][BT2]||       U10 chg / U11+Q5 protect /
 |  .    (optical keepout).   [Q5 ]      |       U13 / Q6 load-switch
 |  .       U9(1V8)       .   [U13]      | y37
 | [====Z5 SENSORS (BOTTOM)====] [Q6]    |
 |         [LDO1] [C2 C1 C36-bulk]       | y41  Z10 PWR_DIST + VSYS bulk row
 |  ch1     ch2      ch3      ch4         |     Z7 MOTORS: Q|D|Rg|Rpd|snub x4
 |  Q D R   Q D R    Q D R    Q D R       | y48  (identical cells, pitch 7.5)
 |                                        |
 |  CN1 CN5 CN2 CN6 CN3 CN7 CN4 CN8       | y54  Z8 CN_ROW (wire terminals, edge)
 +----------------------------------------+ y55
```

## Zone table
| Zone | rect x1,y1,x2,y2 | layer | block | parts | area mm2 | used(T/B) | fill | rationale |
|---|---|---|---|---|---|---|---|---|
| Z1_TOP_IO | 3.5,0.0,36.5,6.5 | TOP | USB-C + status/dome LED strips | 10 | 214 | 85/0 | 40% | USB-C mouth flush @ top edge; status LED strip + dome LEDs share the visible top edge |
| Z2_USB_SUP | 18.0,6.5,31.0,12.0 | TOP | USB ESD/CC/VBUS support | 6 | 72 | 18/0 | 25% | ESD/CC/VBUS caps hug USBC1 pads; shortest D+/D- to U4 |
| Z3_MCU | 2.0,6.5,18.0,23.0 | TOP+BOTTOM | ESP32-C3 + decaps(bottom) | 8 | 264 | 141/14 | 53% | ESP32 central-upper, decaps on BOTTOM under it (relieves top, enables rows) |
| Z4_EXPANDER | 20.5,6.5,37.0,20.5 | TOP+BOTTOM | PCF8574 expander + decap/pullups(bottom) | 5 | 231 | 117/8 | 51% | big SOP-16 expander upper-right by I2C/charger; decap+pullups on bottom |
| Z5_SENSORS | 2.0,22.5,26.5,40.0 | BOTTOM | optical-flow+ToF+IMU island (BOTTOM, GNDA) | 19 | 429 | 0/92 | 21% | BOTTOM island, floor-facing, GNDA; U12 dead-centre, U5 abutting, U8/U9 satellites; optical rings clear |
| Z6_POWER | 26.5,20.0,40.0,44.0 | TOP | battery/charge/protection/load-switch + primary bulk (10A island) | 23 | 324 | 140/0 | 43% | 10A island on right edge, battery tabs out the right; loop stays <20mm and feeds motors below |
| Z7_MOTORS | 4.0,42.0,35.5,48.5 | TOP | 4x identical motor half-bridge channels | 20 | 205 | 98/0 | 48% | 4 identical stamped half-bridge cells, each above its terminal pair, >=10mm from sensors |
| Z8_CN_ROW | 4.0,52.0,35.5,55.0 | TOP | motor + VSYS wire terminals, bottom edge | 8 | 94 | 49/0 | 52% | 8 wire terminals, one row, pads off the bottom edge, uniform pitch |
| Z9_BUTTON | 0.0,23.0,8.5,32.0 | TOP | power button, left edge | 1 | 76 | 32/0 | 41% | power button on the open left edge, clear top press zone |
| Z10_PWR_DIST | 14.0,35.0,26.5,42.0 | TOP | 3V3 LDO + VSYS reservoir/decoupling (transition band) | 8 | 88 | 22/0 | 25% | 3V3 LDO + VSYS reservoir/decoupling in the sensor->motor transition band (declares that gap) |

Gutters: >=1.5mm between adjacent same-layer blocks (Z3<->Z4 6.5mm, Z3<->Z2, MCU<->sensors, power<->motors 1.5mm). Cross-layer overlaps (Z5 bottom under Z9/Z10 top) are intentional double-sided use.

## Key anchors (mm, board centre positions)
| ref | x | y | rot | side | note |
|---|---|---|---|---|---|
| USBC1 | 20.00 | 3.25 | 0 | TOP | mouth flush top edge y=0 (body 0..6.5); signal pads inboard to D6/U4;  |
| D6 | 20.00 | 8.75 | 0 | TOP | USB ESD below USBC1 signal row: shortest USB_DP/DM path |
| U4 | 11.00 | 15.00 | 0 | TOP | ESP32-C3-MINI-1U upper, IPEX corner to top-left edge, far from motor n |
| U7 | 28.00 | 13.00 | 0 | TOP | PCF8574 expander upper-right; short I2C to U4 |
| U5 | 13.50 | 27.50 | 0 | BOTTOM | PMW3901 BOTTOM adjacent U12 (1.6mm gap) floor-facing, 2.5mm ring |
| U12 | 20.00 | 27.50 | 0 | BOTTOM | ToF EXACT centre (client) BOTTOM floor-facing, 2.5mm ring |
| U8 | 6.75 | 31.75 | 0 | BOTTOM | IMU BOTTOM left of sensors on shared SPI daisy; outside optical rings |
| U9 | 13.50 | 34.50 | 0 | BOTTOM | 1V8 LDO BOTTOM below U5 x-aligned; +1V8 stays BOTTOM zero vias |
| U6 | 36.00 | 21.00 | 0 | TOP | MAX17048 fuel gauge at BAT+ sense near battery; I2C to U4 |
| BT1 | 37.00 | 24.50 | 0 | TOP | BAT+ wire terminal RIGHT edge, grouped w/ protection/charger |
| BT2 | 37.00 | 28.00 | 0 | TOP | B- wire terminal RIGHT edge under BT1 |
| U10 | 32.00 | 25.50 | 0 | TOP | TP4056 charger beside battery; BAT+ short to BT1 |
| U11 | 30.00 | 33.00 | 0 | TOP | DW01A protection at B-/BAT+ node, feeds Q5 |
| Q5 | 33.50 | 33.50 | 0 | TOP | FS8205A dual-FET B- path (tall), core 10A protection loop |
| U13 | 29.50 | 37.00 | 0 | TOP | LTC2954 power controller drives Q6 P_GATE |
| Q6 | 33.00 | 39.50 | 0 | TOP | P-FET load switch; VSYS pad faces C36 bulk (<=4mm); top of 10A path to |
| LDO1 | 20.50 | 38.00 | 0 | TOP | 3V3 LDO in centre transition band (VSYS-plane tap); +3V3 fans out |
| C36 | 28.25 | 40.75 | 0 | TOP | primary VSYS bulk (big) <=4mm from Q6 VSYS pad; injects In2 plane at m |
| SW1 | 4.50 | 26.00 | 90 | TOP | power button LEFT edge, top-accessible clear press zone |
| R33 | 16.00 | 38.00 | 0 | BOTTOM | GNDA<->GND single-point net-tie at analog island boundary |
| U2 | 27.00 | 2.50 | 0 | TOP | dome WS2812B top-edge pair, WS chain start |
| U3 | 30.00 | 2.50 | 0 | TOP | dome WS2812B top-edge pair, WS chain end |
| D7 | 8.00 | 2.50 | 0 | TOP | PWR LED top-left aligned status strip (y2.5, pitch2.75); visible after |
| D8 | 10.75 | 2.50 | 0 | TOP | HB LED status strip |
| D9 | 13.50 | 2.50 | 0 | TOP | CHG LED status strip |
| Q1 | 7.00 | 43.75 | 0 | TOP | ch1 low-side NFET, drain above flyback M & M-out terminal |
| D1 | 8.50 | 46.25 | 180 | TOP | ch1 flyback rot180 (M left) 2.5mm from FET drain, cathode->VSYS |
| CN1 | 6.75 | 54.00 | 0 | TOP | ch1 M-out terminal |
| CN5 | 10.50 | 54.00 | 0 | TOP | ch1 VSYS return terminal |

## Motor channel cell (stamped x4 @ pitch 7.5, CXG=[8.5,16.0,23.5,31.0])
dx=offset from channel centre; y=absolute mm. Qn.drain aligns above Dn M-pad (2.50mm) above the M-out terminal.
| part | dx | y | rot | role |
|---|---|---|---|---|
| Qn | -1.50 | 43.75 | 0 |  |
| Dn | +0.00 | 46.25 | 180 |  |
| Cbulk | +2.00 | 43.75 | 0 |  |
| Rgate | -1.50 | 48.00 | 0 |  |
| Rpd | +1.50 | 48.00 | 0 |  |
| CN_out | -1.75 | 54.00 | 0 |  |
| CN_vsys | +2.00 | 54.00 | 0 |  |

## Design decision settled: where the power chain goes
Chosen = variant of rulebook default: USB-C top-centre (VBUS 0.5A travels ~24mm down the right - acceptable IR); battery + protection + load-switch on the **RIGHT edge adjacent to the motor block** (not the literal 'top-right' of design_facts) so the ~10A BAT+->U11/Q5->Q6->C36->motor-FET loop is short (Q6->bulk 2.2mm, loop ~19mm) and dumps straight into the FET rows via the In2 plane. Sensors sit dead-centre on BOTTOM; MCU upper-centre; expander upper-right; status LEDs top-edge strip; dome LEDs top-edge pair.

## Bottom-layer parts (30): sensor island + per-IC decaps
C13, C14, C15, C16, C17, C18, C19, C20, C21, C22, C23, C24, C33, C34, C7, C8, R10, R12, R14, R15, R16, R17, R33, R34, R35, R9, U12, U5, U8, U9
