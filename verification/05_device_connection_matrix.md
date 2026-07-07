# 05 — Per-Device Pin→Net Connection Matrix (LIVE schematic)

### CN1  —  5017  (mfr 5017, C9900015874)
- pin      1  1                      → M1

### CN2  —  5017  (mfr 5017, C9900015874)
- pin      1  1                      → M2

### CN3  —  5017  (mfr 5017, C9900015874)
- pin      1  1                      → M3

### CN4  —  5017  (mfr 5017, C9900015874)
- pin      1  1                      → M4

### CN5  —  5017  (mfr 5017, C9900015874)
- pin      1  1                      → VSYS

### CN6  —  5017  (mfr 5017, C9900015874)
- pin      1  1                      → VSYS

### CN7  —  5017  (mfr 5017, C9900015874)
- pin      1  1                      → VSYS

### CN8  —  5017  (mfr 5017, C9900015874)
- pin      1  1                      → VSYS

### D1  —  ss54_c22452  (mfr SS54, C22452)
- pin      1  A                      → M1
- pin      2  K                      → VSYS

### D2  —  ss54_c22452  (mfr SS54, C22452)
- pin      1  A                      → M2
- pin      2  K                      → VSYS

### D3  —  ss54_c22452  (mfr SS54, C22452)
- pin      1  A                      → M3
- pin      2  K                      → VSYS

### D4  —  ss54_c22452  (mfr SS54, C22452)
- pin      1  A                      → M4
- pin      2  K                      → VSYS

### D5  —  ss14_c2480  (mfr SS14, C2480)
- pin      2  A                      → VBUS
- pin      1  K                      → VSYS

### D6  —  usblc6-2sc6  (mfr USBLC6-2SC6, C323793)
- pin      1  1                      → USB_DP
- pin      2  2                      → GND
- pin      3  3                      → USB_DM
- pin      4  4                      → USB_DM
- pin      5  5                      → VBUS
- pin      6  6                      → USB_DP

### LDO1  —  me6211c33m5g-n  (mfr ME6211C33M5G-N, C82942)
- pin      1  VIN                    → VSYS
- pin      2  VSS                    → GND
- pin      3  CE                     → LDO_EN
- pin      4  NC                     → —UNCONN—
- pin      5  VOUT                   → +3V3

### Q1  —  ao3400a_c20917  (mfr AO3400A, C20917)
- pin      3  D                      → M1
- pin      1  G                      → Q1_G
- pin      2  S                      → GND

### Q2  —  ao3400a_c20917  (mfr AO3400A, C20917)
- pin      3  D                      → M2
- pin      1  G                      → Q2_G
- pin      2  S                      → GND

### Q3  —  ao3400a_c20917  (mfr AO3400A, C20917)
- pin      3  D                      → M3
- pin      1  G                      → Q3_G
- pin      2  S                      → GND

### Q4  —  ao3400a_c20917  (mfr AO3400A, C20917)
- pin      3  D                      → M4
- pin      1  G                      → Q4_G
- pin      2  S                      → GND

### Q5  —  fs8205a  (mfr FS8205A, C14212)
- pin      1  D                      → Q7_DRAIN
- pin      2  S1                     → B-
- pin      3  S1                     → B-
- pin      4  G1                     → Q7_ODG
- pin      5  G2                     → Q7_OCG
- pin      6  S2                     → GND
- pin      7  S2                     → GND
- pin      8  D                      → Q7_DRAIN

### Q6  —  ao3401a_c15127  (mfr AO3401A, C15127)
- pin      3  D                      → VSYS
- pin      1  G                      → P_GATE
- pin      2  S                      → BAT+

### Q7  —  ao3400a_c20917  (mfr AO3400A, C20917)
- pin      3  D                      → P_GATE
- pin      1  G                      → Q6_G
- pin      2  S                      → GND

### Q8  —  ao3400a_c20917  (mfr AO3400A, C20917)
- pin      3  D                      → HOLD
- pin      1  G                      → OFF_TMR
- pin      2  S                      → GND

### SW1  —  ts-1187a-b-a-b  (mfr TS-1187A-B-A-B, C318884)
- pin      2  B                      → GND
- pin      1  A                      → PWR_BTN_N
- pin      4  D                      → —UNCONN—
- pin      3  C                      → —UNCONN—

### U2  —  ws2812b  (mfr WS2812B, C9900011976)
- pin      1  VDD                    → VSYS
- pin      2  DOUT                   → WS_D2
- pin      3  GND                    → GND
- pin      4  DIN                    → LED1_DIN

### U3  —  ws2812b  (mfr WS2812B, C9900011976)
- pin      1  VDD                    → VSYS
- pin      2  DOUT                   → WS_DOUT
- pin      3  GND                    → GND
- pin      4  DIN                    → WS_D2

### U4  —  esp32-c3-mini-1u-n4  (mfr ESP32-C3-MINI-1U-N4, C2911374)
- pin      1  GND                    → GND
- pin      2  GND                    → GND
- pin      3  3V3                    → +3V3
- pin      4  NC                     → —UNCONN—
- pin      5  IO2                    → I2C_SDA
- pin      6  IO3                    → IMU_INT
- pin      7  NC                     → —UNCONN—
- pin      8  EN                     → EN
- pin      9  NC                     → —UNCONN—
- pin     10  NC                     → —UNCONN—
- pin     11  GND                    → GND
- pin     12  IO0                    → PWM1
- pin     13  IO1                    → PWM2
- pin     14  GND                    → GND
- pin     15  NC                     → —UNCONN—
- pin     16  IO10                   → WS_DIN
- pin     17  NC                     → —UNCONN—
- pin     18  IO4                    → SPI_SCLK
- pin     19  IO5                    → SPI_MISO
- pin     20  IO6                    → SPI_MOSI
- pin     21  IO7                    → OF_CS
- pin     22  IO8                    → I2C_SCL
- pin     23  IO9                    → IMU_CS
- pin     24  NC                     → —UNCONN—
- pin     25  NC                     → —UNCONN—
- pin     26  IO18                   → USB_DM
- pin     27  IO19                   → USB_DP
- pin     28  NC                     → —UNCONN—
- pin     29  NC                     → —UNCONN—
- pin     30  RXD0                   → PWM3
- pin     31  TXD0                   → PWM4
- pin     32  NC                     → —UNCONN—
- pin     33  NC                     → —UNCONN—
- pin     34  NC                     → —UNCONN—
- pin     35  NC                     → —UNCONN—
- pin     36  GND                    → GND
- pin     37  GND                    → GND
- pin     38  GND                    → GND
- pin     39  GND                    → GND
- pin     40  GND                    → GND
- pin     41  GND                    → GND
- pin     42  GND                    → GND
- pin     43  GND                    → GND
- pin     44  GND                    → GND
- pin     45  GND                    → GND
- pin     46  GND                    → GND
- pin     47  GND                    → GND
- pin     48  GND                    → GND
- pin     49  GND                    → GND
- pin     50  GND                    → GND
- pin     51  GND                    → GND
- pin     52  GND                    → GND
- pin     53  GND                    → GND
- pin     54  GND                    → GND
- pin     55  GND                    → GND
- pin     56  GND                    → GND
- pin     57  GND                    → GND
- pin     58  GND                    → GND
- pin     59  GND                    → GND
- pin     60  GND                    → GND
- pin     61  GND                    → GND

### U5  —  pmw3901mb-txqt  (mfr PMW3901MB-TXQT, C9900000235)
- pin      1  GND                    → GNDA
- pin      2  VDD                    → +1V8
- pin      3  VDDIO                  → +3V3
- pin      4  VREG                   → OF_VREG
- pin      5  NC                     → —UNCONN—
- pin      6  NC                     → —UNCONN—
- pin      7  NRESET                 → +3V3
- pin      8  NC                     → —UNCONN—
- pin      9  NC                     → —UNCONN—
- pin     10  NC                     → —UNCONN—
- pin     11  NC                     → —UNCONN—
- pin     12  NC                     → —UNCONN—
- pin     13  NC                     → —UNCONN—
- pin     14  NC                     → —UNCONN—
- pin     15  MOTION                 → OF_INT
- pin     16  MOSI                   → SPI_MOSI
- pin     17  SCLK                   → SPI_SCLK
- pin     18  MISO                   → SPI_MISO
- pin     19  NCS                    → OF_CS
- pin     20  LED_N                  → —UNCONN—
- pin     21  GND                    → GNDA
- pin     22  NC                     → —UNCONN—
- pin     23  NC                     → —UNCONN—
- pin     24  NC                     → —UNCONN—
- pin     25  NC                     → —UNCONN—
- pin     26  NC                     → —UNCONN—
- pin     27  NC                     → —UNCONN—
- pin     28  NC                     → —UNCONN—
- pin     29  GND                    → GNDA

### U6  —  max17048g+t10  (mfr MAX17048G+T10, C2682616)
- pin      1  CTG                    → GND
- pin      2  CELL                   → BAT+
- pin      3  VDD                    → BAT+
- pin      4  GND                    → GND
- pin      5  ALRT#                  → FG_ALRT
- pin      6  QSTRT                  → GND
- pin      7  SCL                    → I2C_SCL
- pin      8  SDA                    → I2C_SDA
- pin      9  EP                     → GND

### U7  —  pcf8574t  (mfr PCF8574T, C398075)
- pin      1  A0                     → GND
- pin      2  A1                     → GND
- pin      3  A2                     → GND
- pin      4  P0                     → HOLD
- pin      5  P1                     → BTN_SENSE
- pin      6  P2                     → CHG_STAT
- pin      7  P3                     → FG_ALRT
- pin      8  VSS                    → GND
- pin      9  P4                     → TOF_XSHUT
- pin     10  P5                     → TOF_INT
- pin     11  P6                     → OF_INT
- pin     12  P7                     → —UNCONN—
- pin     13  #INT                   → EXP_INT
- pin     14  SCL                    → I2C_SCL
- pin     15  SDA                    → I2C_SDA
- pin     16  VDD                    → +3V3

### U8  —  icm-42688-p  (mfr ICM-42688-P, C1850418)
- pin      1  AP_SDO/AP_AD0          → SPI_MISO
- pin      2  RESV                   → —UNCONN—
- pin      3  RESV                   → —UNCONN—
- pin      4  INT1/INT               → IMU_INT
- pin      5  VDDIO                  → +3V3
- pin      6  GND                    → GNDA
- pin      7  RESV                   → —UNCONN—
- pin      8  VDD                    → +3V3
- pin      9  INT2/FSYNC/CLKIN       → —UNCONN—
- pin     10  RESV                   → —UNCONN—
- pin     11  RESV                   → —UNCONN—
- pin     12  AP_CS                  → IMU_CS
- pin     13  AP_SCL/AP_SCLK         → SPI_SCLK
- pin     14  AP_SDA/AP_SDIO/AP_SDI  → SPI_MOSI

### U9  —  me6211c18m5g-n  (mfr ME6211C18M5G-N, C236671)
- pin      1  VIN                    → +3V3
- pin      2  VSS                    → GNDA
- pin      3  CE                     → +3V3
- pin      4  NC                     → —UNCONN—
- pin      5  VOUT                   → +1V8

### U10  —  tp4056  (mfr TP4056, C9900002169)
- pin      9  EP                     → GND
- pin      8  CE                     → VBUS
- pin      7  CHRG                   → CHG_STAT
- pin      6  STDBY                  → —UNCONN—
- pin      5  BAT                    → BAT+
- pin      4  VCC                    → VBUS
- pin      3  GND                    → GND
- pin      2  PROG                   → CHG_PROG
- pin      1  TEMP                   → CHG_TEMP

### U11  —  dw01a  (mfr DW01A, C841289)
- pin      1  DOUT                   → Q7_ODG
- pin      2  VM                     → GND
- pin      3  COUT                   → Q7_OCG
- pin      4  NC                     → —UNCONN—
- pin      5  VDD                    → DW_VDD
- pin      6  VSS                    → B-

### U12  —  vl53l3cxv0dh/1  (mfr VL53L3CXV0DH/1, C1864163)
- pin     12  GND4                   → GNDA
- pin     11  AVDD                   → +3V3
- pin     10  SCL                    → I2C_SCL
- pin      9  SDA                    → I2C_SDA
- pin      8  DNC                    → —UNCONN—
- pin      7  GP1                    → TOF_INT
- pin      6  GND3                   → GNDA
- pin      5  SHT                    → TOF_XSHUT
- pin      4  GND2                   → GNDA
- pin      3  GND                    → GNDA
- pin      2  VSS                    → +3V3
- pin      1  VDD                    → +3V3

### USBC1  —  type-c-31-m-12  (mfr TYPE-C-31-M-12, C165948)
- pin  A1B12  GND                    → GND
- pin   A4B9  VBUS                   → VBUS
- pin     B8  SBU2                   → —UNCONN—
- pin     A5  CC1                    → CC1
- pin     B7  DN2                    → USB_DM
- pin     A6  DP1                    → USB_DP
- pin     A7  DN1                    → USB_DM
- pin     B6  DP2                    → USB_DP
- pin     A8  SBU1                   → —UNCONN—
- pin     B5  CC2                    → CC2
- pin   B4A9  VBUS                   → VBUS
- pin  B1A12  GND                    → GND
- pin      4  EH                     → GND
- pin      3  EH                     → GND
- pin      2  EH                     → GND
- pin      1  EH                     → GND
