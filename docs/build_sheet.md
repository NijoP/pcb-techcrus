# Schematic Build Sheet — Techcrus "Light Dome" (EasyEDA Pro)

**Purpose:** a print-and-tick checklist to capture the schematic by hand in **EasyEDA Pro** — *place each part → name each pin's net*. Derived 1:1 from [`net_connection.md`](net_connection.md); if anything here disagrees with that file, the net list wins.

> **EasyEDA Pro wiring method (net-label style, like your reference board):**
> 1. Place a part (Library panel → search the term in the **Lib** column).
> 2. Draw a short **wire** off each pin (`Place ▸ Wire`, hotkey **W**).
> 3. Put a **Net Label** on it (`Place ▸ Net Label`, hotkey **N**) and type the **NET** name from the tables below. *In Pro the label is virtual — it just names the wire; all wires with the same name are one node.*
> 4. For the global rails **`GND`, `+3V3`, `VSYS`, `BAT+`, `VBUS`** use a **Net Port / power flag** so they tie everywhere automatically.
> 5. Snap to a 100-mil grid; keep one block per region (mirrors `net_connection.md` §2–§16).
>
> **Sourcing note:** pick any matching **symbol/footprint** from the EasyEDA/LCSC library for *capture*; **procurement stays Robu.in** per [04](04_BOM_Selection.md). Verify each symbol's real pin numbers against its datasheet.

---

## Build order (do in this sequence)
1. Power rails & ports → 2. USB-C + ESD → 3. Charger → 4. Protection → 5. Master latch (+HW-OFF) → 6. LDO → 7. Fuel gauge → 8. I²C pull-ups + expander → 9. MCU → 10. RF/U.FL → 11. IMU → 12. Optical-flow → 13. ToF → 14. Motors → 15. Light dome → 16. Headers → 17. Compile/DRC.

Global power ports to drop first: `[ ] GND  [ ] +3V3  [ ] VSYS  [ ] BAT+  [ ] VBUS`

---

## 1. USB-C input + ESD

**`[ ] J1` — USB Type-C 16P** · *Lib:* `Type-C 16P SMD` / `TYPE-C-31-M-12` / `U262-161N`
| Pin | NET |
|-----|-----|
| VBUS (×2) | `VBUS` |
| GND (×2) + SHIELD | `GND` |
| D+ (DP1/DP2) | `USB_DP` |
| D− (DN1/DN2) | `USB_DM` |
| CC1 | `CC1` |
| CC2 | `CC2` |

**`[ ] D5` — USB ESD array** · *Lib:* `USBLC6-2SC6`
| Pin | NET |
|-----|-----|
| I/O1 | `USB_DP` |
| I/O2 | `USB_DM` |
| VBUS | `VBUS` |
| GND | `GND` |

Passives: `[ ] R1` 5.1 kΩ `CC1`–`GND` · `[ ] R2` 5.1 kΩ `CC2`–`GND` · `[ ] C1` 10 µF `VBUS`–`GND` · `[ ] C2` 100 nF `VBUS`–`GND`

---

## 2. Charger — TP4056 (U4)

**`[ ] U4` — TP4056** · *Lib:* `TP4056` (SOP-8)
| Pin | NET |
|-----|-----|
| VCC | `VBUS` |
| CE | `VBUS` |
| BAT | `BAT+` |
| PROG | `CHG_PROG` |
| TEMP | `CHG_TEMP` |
| /CHRG | `CHG_STAT` |
| /STDBY | `GND` (via LED, optional) |
| GND | `GND` |

Passives: `[ ] R3` 2.0 kΩ `CHG_PROG`–`GND` · `[ ] R4` 10 kΩ `CHG_TEMP`–`GND` · `[ ] R5` 1 kΩ `CHG_STAT`–`+3V3` · `[ ] C3` 10 µF `BAT+`–`GND` · `[ ] C4` 1 µF `VBUS`–`GND`

---

## 3. Cell Protection — DW01A (U5) + FS8205A (Q7)

**`[ ] U5` — DW01A** · *Lib:* `DW01A` (SOT-23-6)
| Pin | NET |
|-----|-----|
| VDD | `DW_VDD` (← `BAT+` via R6) |
| GND | `B-` |
| OD | `Q7_ODG` |
| OC | `Q7_OCG` |
| CS | `GND` (pack-negative, after FETs) |

**`[ ] Q7` — FS8205A** dual N-FET · *Lib:* `FS8205A` / `8205A` (SOT-23-6)
| Pin | NET |
|-----|-----|
| G1 | `Q7_ODG` |
| G2 | `Q7_OCG` |
| S1 (V−) | `B-` |
| S2 (P−) | `GND` |

Passives: `[ ] R6` 100 Ω `BAT+`–`DW_VDD` · `[ ] C5` 100 nF `DW_VDD`–`B-`
`[ ] Option (~10 A, C-2):` place a **second FS8205A `Q7b` in parallel** (same `Q7_ODG`/`Q7_OCG`/`B-`/`GND`). Battery wired by **solder tabs**.

---

## 4. Whole-board Master Latch (Q5, Q6, SW1) + Hardware-OFF (Q8)

**`[ ] Q5` — AO3401A** P-FET load switch · *Lib:* `AO3401A`
| Pin | NET |
|-----|-----|
| S | `BAT+` |
| D | `VSYS` |
| G | `P_GATE` |

**`[ ] Q6` — AO3400A** latch N-FET · *Lib:* `AO3400A` — D=`P_GATE`, S=`GND`, G=`HOLD`
**`[ ] Q8` — AO3400A** HW-kill N-FET — D=`HOLD`, S=`GND`, G=`OFF_TMR`
**`[ ] SW1` — tactile button** · *Lib:* `SMD tactile switch` — pin1=`PWR_BTN_N`, pin2=`GND`
**`[ ] D6` — Schottky** (USB→VSYS OR) · *Lib:* `SS14` — A=`VBUS`, K=`VSYS`

Passives: `[ ] R7` 100 kΩ `P_GATE`–`BAT+` · `[ ] R8` 10 kΩ `PWR_BTN_N`–`P_GATE` · `[ ] R9` 100 kΩ `PWR_BTN_N`–`BAT+` · `[ ] C6` 1 µF `P_GATE`–`BAT+` · `[ ] R10` 100 kΩ `HOLD`–`GND` · `[ ] R11` 10 kΩ `HOLD`–`Q6.G` · `[ ] R12` 47 kΩ `Q6.G`–`GND` · `[ ] R13` 10 kΩ `BTN_SENSE`–`BAT+`
HW-off timer: `[ ] R34` 1 MΩ `OFF_TMR`–`VSYS` · `[ ] C32` 4.7 µF `OFF_TMR`–`GND` · `[ ] R35` 1 MΩ `OFF_TMR`–`GND` · `[ ] R36` 100 kΩ `OFF_TMR`–`GND` · `[ ] D7` signal diode `OFF_TMR`–`PWR_BTN_N`
`HOLD` ← `U9.P0`; `BTN_SENSE` ← `U9.P1`. *(Simulate the long-press timer at capture.)*

---

## 5. 3.3 V LDO — ME6211 (U7)

**`[ ] U7` — ME6211C33M5G-N** · *Lib:* `ME6211C33` (SOT-23-5)
| Pin | NET |
|-----|-----|
| VIN | `VSYS` |
| GND | `GND` |
| EN | `LDO_EN` |
| VOUT | `+3V3` |

Passives: `[ ] R14` 100 kΩ `LDO_EN`–`VSYS` · `[ ] C7` 1 µF `VSYS`–`GND` · `[ ] C8` 10 µF `+3V3`–`GND` · `[ ] C9` 1 µF `+3V3`–`GND` · `[ ] C10` 100 nF `+3V3`–`GND`
*(Reserve a ≥600 mA LDO footprint — C-8.)*

---

## 6. Fuel Gauge — MAX17048 (U6)

**`[ ] U6` — MAX17048G+T10** · *Lib:* `MAX17048` (TDFN-8)
| Pin | NET |
|-----|-----|
| VDD (CELL) | `BAT+` |
| GND | `GND` |
| SDA | `I2C_SDA` |
| SCL | `I2C_SCL` |
| ALRT | `FG_ALRT` |
| QSTRT | `GND` (or pad) |

Passives: `[ ] C11` 1 µF `BAT+`–`GND` · `[ ] C12` 100 nF `BAT+`–`GND` · `[ ] R15` 10 kΩ `FG_ALRT`–`+3V3`

---

## 7. I²C bus pull-ups + GPIO Expander

Pull-ups: `[ ] R17` 4.7 kΩ `I2C_SDA`–`+3V3` · `[ ] R18` 4.7 kΩ `I2C_SCL`–`+3V3`

**`[ ] U9` — PCF8574(A)** · *Lib:* `PCF8574T` / `PCF8574AT`
| Pin | NET |
|-----|-----|
| VDD | `+3V3` |
| GND | `GND` |
| SDA | `I2C_SDA` |
| SCL | `I2C_SCL` |
| A0/A1/A2 | `GND` (addr 0x20) |
| P0 | `HOLD` |
| P1 | `BTN_SENSE` |
| P2 | `CHG_STAT` |
| P3 | `FG_ALRT` |
| P4 | `TOF_XSHUT` |
| P5 | `TOF_INT` |
| P6 | `OF_INT` |
| P7 | (spare) |
| /INT | test pad |

Passive: `[ ] C30` 100 nF `+3V3`–`GND`

---

## 8. MCU — ESP32-C3-MINI-1U-N4X (U1)

**`[ ] U1`** · *Lib:* `ESP32-C3-MINI-1U-N4` (Espressif module)
| Module pin | NET | Function |
|------------|-----|----------|
| 3V3 | `+3V3` | supply |
| GND (all) | `GND` | ground |
| EN | `EN` | reset |
| RF / ANT pad | `ANT` | to U.FL |
| IO18 | `USB_DM` | USB D− |
| IO19 | `USB_DP` | USB D+ |
| IO0 | `PWM1` | motor ch1 |
| IO1 | `PWM2` | motor ch2 |
| IO20 | `PWM3` | motor ch3 |
| IO21 | `PWM4` | motor ch4 |
| IO4 | `SPI_SCLK` | SPI clk |
| IO5 | `SPI_MISO` | SPI MISO |
| IO6 | `SPI_MOSI` | SPI MOSI |
| IO7 | `OF_CS` | optical-flow CS |
| IO9 | `IMU_CS` | IMU CS (strap, idle-hi) |
| IO3 | `IMU_INT` | IMU interrupt |
| IO2 | `I2C_SDA` | I²C SDA (strap) |
| IO8 | `I2C_SCL` | I²C SCL (strap) |
| IO10 | `WS_DIN` | light-dome data |

Passives: `[ ] C13` 10 µF `+3V3`–`GND` · `[ ] C14` 100 nF `+3V3`–`GND` · `[ ] R19` 10 kΩ `EN`–`+3V3` · `[ ] C15` 100 nF `EN`–`GND` · `[ ] R20` 10 kΩ `IO9`–`+3V3`
*(Flash over USB native; break out `EN`/`IO9` with a download pad on `IO9`.)*

---

## 9. RF — U.FL (J2)

**`[ ] J2` — U.FL-R-SMT01** · *Lib:* `U.FL-R-SMT` / `IPEX`
| Pin | NET |
|-----|-----|
| Center | `ANT` |
| Shell/GND | `GND` |
50 Ω GCPW < 5 mm from U1 RF pad. Off-board: J2 → IPEX 2.4 GHz antenna.

---

## 10. IMU — ICM-42688-P (U2, SPI)

**`[ ] U2`** · *Lib:* `ICM-42688-P` (LGA-14)
| Pin | NET |
|-----|-----|
| VDD / VDDIO | `+3V3` |
| GND | `GNDA` |
| SCLK | `SPI_SCLK` |
| SDI (MOSI) | `SPI_MOSI` |
| SDO (MISO) | `SPI_MISO` |
| CS | `IMU_CS` |
| INT1 | `IMU_INT` |
| INT2 | `GND`/pad |

Passives: `[ ] C16` 100 nF `+3V3`–`GNDA` · `[ ] C17` 1 µF `+3V3`–`GNDA`

---

## 11. Optical-Flow — PMW3901 (U8, SPI) — exact bottom-centre

**`[ ] U8`** · *Lib:* `PMW3901` (or `PAA5100JE` near-field if hover < 80 mm — C-5)
| Pin | NET |
|-----|-----|
| VDD / VDDIO | `+3V3` |
| GND | `GNDA` |
| SCLK | `SPI_SCLK` |
| MOSI | `SPI_MOSI` |
| MISO | `SPI_MISO` |
| NCS | `OF_CS` |
| MOTION | `OF_INT` |
| RESET | `+3V3` (via R) |

Passives: `[ ] C18` 100 nF `+3V3`–`GNDA` · `[ ] C19` 1 µF `+3V3`–`GNDA` · `[ ] R21` 10 kΩ `OF_CS`–`+3V3`

---

## 12. ToF — VL53L4CD (U3, I²C) — adjacent to centre

**`[ ] U3`** · *Lib:* `VL53L4CD`
| Pin | NET |
|-----|-----|
| AVDD/VDD | `+3V3` |
| GND | `GNDA` |
| SDA | `I2C_SDA` |
| SCL | `I2C_SCL` |
| XSHUT | `TOF_XSHUT` |
| GPIO1 | `TOF_INT` |

Passives: `[ ] C20` 100 nF `+3V3`–`GNDA` · `[ ] C21` 10 µF `+3V3`–`GNDA` · `[ ] R22` 10 kΩ `TOF_XSHUT`–`+3V3` · `[ ] R23` 10 kΩ `TOF_INT`–`+3V3`

---

## 13. Motor Drivers ×4 (Q1–Q4, D1–D4) — each ≤2 motors

Repeat for **n = 1…4** (Q1/D1/J_M1 use `PWM1`/`M1`, etc.):

**`[ ] Qn` — AO3400A** — G=`PWMn` (via Rg), D=`Mn`, S=`GND`
**`[ ] Dn` — SS14/B5819W** flyback — A=`Mn`, K=`VSYS`
**`[ ] J_Mn` — 2-pin motor header** — pin1=`VSYS`, pin2=`Mn` *(both motors in parallel)*

Per-channel passives (n=1..4): `[ ] Rg(n)` 33 Ω `PWMn`–`Qn.G` · `[ ] Rgs(n)` 100 kΩ `Qn.G`–`GND` · `[ ] C(n)` 100 nF `Mn`–`VSYS`
Shared: `[ ] C26` 22 µF `VSYS`–`GND` · `[ ] C27` 22 µF `VSYS`–`GND`
`[ ] Option:` parallel FET **Qn′** per channel (DNP) for thermal — C-10. Route `Mn`/`VSYS` on **2 oz / planes**.

---

## 14. Light Dome — WS2812B / SK6812 (LED1, LED2)

**`[ ] LED1`** · *Lib:* `WS2812B` (prefer `SK6812` 3.3 V — C-9) — VDD=`VSYS`, GND=`GND`, DIN=`WS_DIN`(via R32), DOUT=`WS_D2`
**`[ ] LED2`** — VDD=`VSYS`, GND=`GND`, DIN=`WS_D2`, DOUT=`WS_DOUT`

Passives: `[ ] R32` 330 Ω `WS_DIN`–`LED1.DIN` · `[ ] C28` 100 nF `VSYS`–`GND` (@LED1) · `[ ] C29` 100 nF `VSYS`–`GND` (@LED2)

---

## 15. Break-out headers / castellations (H1) — FR-17

Place a header/castellation pad per net (label only): `[ ] VBUS [ ] VSYS [ ] +3V3 [ ] BAT+ [ ] GND [ ] USB_DP [ ] USB_DM [ ] EN [ ] IO9 [ ] I2C_SDA [ ] I2C_SCL [ ] SPI_SCLK [ ] SPI_MOSI [ ] SPI_MISO [ ] IMU_CS [ ] OF_CS [ ] IMU_INT [ ] WS_DIN [ ] PWM1 [ ] PWM2 [ ] PWM3 [ ] PWM4 [ ] M1 [ ] M2 [ ] M3 [ ] M4 [ ] CHG_STAT [ ] FG_ALRT [ ] TOF_XSHUT [ ] TOF_INT [ ] OF_INT`

---

## 16. Verify before PCB
- `[ ]` `Design ▸ Convert/Compile to PCB` (or **Check / DRC**) runs clean — no floating pins, no single-pin nets.
- `[ ]` Net membership matches **[net_connection.md §19](net_connection.md)** (e.g. `I2C_SDA` = U1.IO2 + U3.SDA + U6.SDA + U9.SDA + R17).
- `[ ]` `GNDA` ties to `GND` at exactly **one** point (star).
- `[ ]` Every motor channel boot-safe (gate pulldown), flyback present.
- `[ ]` USB CC resistors, EN/IO9 straps correct.
- `[ ]` Power-on test on bench supply (not LiPo) per [12](12_Validation_Test_Plan.md).

---

### Quick reference — global rails (use Net Ports)
`VBUS` (5 V) · `BAT+` (cell, protected) · `VSYS` (post-latch) · `+3V3` (logic) · `GND` · `GNDA` (analog/RF → 1-point to GND).

*Full net dictionary and per-net membership: [`net_connection.md`](net_connection.md) §0 / §19. BOM & part rationale: [04](04_BOM_Selection.md). Constraints/verdict: [16](16_Engineering_Constraints_Verdict.md).*
