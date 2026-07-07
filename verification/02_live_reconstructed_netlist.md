# 02 — Reconstructed Netlist from LIVE Schematic (pin→net by wire connectivity)

**61 nets** reconstructed from 336 net-bearing wires. Pin refs use LIVE designators (see map 03).

Format: `NET → live-pin(value) …`

### +1V8  (4 pins)
  C20.1 (1uF), C21.1 (100nF), U5.2, U9.5

### +3V3  (36 pins)
  C13.1 (100nF), C14.1 (10uF), C15.1 (100nF), C17.1 (100nF), C18.1 (1uF), C19.1 (1uF), C22.1 (100nF), C33.1 (10uF), C34.1 (1uF), C35.1 (100nF), C7.1 (100nF), C8.1 (10uF), LDO1.5, R10.2 (10kohm), R12.2 (10kohm), R13.2 (10kohm), R14.2 (4.7kohm), R15.2 (4.7kohm), R16.2 (10kohm), R17.2 (10kohm), R30.2 (1kohm), R34.2 (100kohm), R35.2 (100kohm), R36.1 (3.3kohm), R37.1 (2.2kohm), R9.2 (10kohm), U12.1, U12.11, U4.3, U5.3, U5.7, U7.16, U8.5, U8.8, U9.1, U9.3

### B-  (5 pins)
  BT2.1, C31.2 (100nF), Q5.2, Q5.3, U11.6

### BAT+  (13 pins)
  BT1.1, C11.1 (1uF), C12.1 (100nF), C26.2 (1uF), C29.1 (10uF), C37.1 (100nF), Q6.2, R21.2 (100kohm), R31.1 (100ohm), U10.5, U13.1, U6.2, U6.3

### CC1  (2 pins)
  R26.1 (5.1kohm), USBC1.A5

### CC2  (2 pins)
  R27.1 (5.1kohm), USBC1.B5

### CHG_PROG  (2 pins)
  R28.1 (2kohm), U10.2

### CHG_STAT  (3 pins)
  R30.1 (1kohm), U10.7, U7.6

### CHG_TEMP  (2 pins)
  R29.1 (10kohm), U10.1

### DW_VDD  (3 pins)
  C31.1 (100nF), R31.2 (100ohm), U11.5

### EN  (3 pins)
  C16.1 (100nF), R16.1 (10kohm), U4.8

### EXP_INT  (1 pins)
  U7.13

### FG_ALRT  (3 pins)
  R13.1 (10kohm), U6.5, U7.7

### GND  (90 pins)
  C1.2 (22uF), C10.2 (100nF), C11.2 (1uF), C12.2 (100nF), C13.2 (100nF), C14.2 (10uF), C15.2 (100nF), C16.2 (100nF), C2.2 (22uF), C27.2 (10uF), C28.2 (100nF), C29.2 (10uF), C30.2 (1uF), C32.2 (1uF), C33.2 (10uF), C34.2 (1uF), C35.2 (100nF), C36.2, C37.2 (100nF), C38.2 (1uF), C9.2 (100nF), D6.2, D7.2, LDO1.2, Q1.2, Q2.2, Q3.2, Q4.2, Q5.6, Q5.7, R2.2 (100kohm), R26.2 (5.1kohm), R27.2 (5.1kohm), R28.2 (2kohm), R29.2 (10kohm), R33.2 (0ohm), R4.2 (100kohm), R6.2 (100kohm), R8.2 (100kohm), SW1.2, U10.3, U10.9, U11.2, U13.4, U2.3, U3.3, U4.1, U4.11, U4.14, U4.2, U4.36, U4.37, U4.38, U4.39, U4.40, U4.41, U4.42, U4.43, U4.44, U4.45, U4.46, U4.47, U4.48, U4.49, U4.50, U4.51, U4.52, U4.53, U4.54, U4.55, U4.56, U4.57, U4.58, U4.59, U4.60, U4.61, U6.1, U6.4, U6.6, U6.9, U7.1, U7.2, U7.3, U7.8, USBC1.1, USBC1.2, USBC1.3, USBC1.4, USBC1.A1B12, USBC1.B1A12

### GNDA  (26 pins)
  C17.2 (100nF), C18.2 (1uF), C19.2 (1uF), C20.2 (1uF), C21.2 (100nF), C22.2 (100nF), C23.2 (4.7uF), C24.2 (100nF), C7.2 (100nF), C8.2 (10uF), R33.1 (0ohm), U12.12, U12.2, U12.3, U12.4, U12.6, U5.1, U5.21, U5.29, U8.10, U8.11, U8.2, U8.3, U8.6, U8.7, U9.2

### I2C_SCL  (5 pins)
  R15.1 (4.7kohm), U12.10, U4.22, U6.7, U7.14

### I2C_SDA  (5 pins)
  R14.1 (4.7kohm), U12.9, U4.5, U6.8, U7.15

### IMU_CS  (3 pins)
  R17.1 (10kohm), U4.23, U8.12

### IMU_INT  (2 pins)
  U4.6, U8.4

### LDO_EN  (2 pins)
  LDO1.3, R32.1 (100kohm)

### LED1_DIN  (2 pins)
  R11.2 (330ohm), U2.4

### LEDCHG_A  (2 pins)
  D9.1, R38.2 (2.2kohm)

### LEDHB_A  (2 pins)
  D8.1, R37.2 (2.2kohm)

### LEDPWR_A  (2 pins)
  D7.1, R36.2 (3.3kohm)

### LED_CHG  (2 pins)
  D9.2, U10.6

### LED_HB  (2 pins)
  D8.2, U7.12

### M1  (4 pins)
  C3.1 (100nF), CN1.1, D1.1, Q1.3

### M2  (4 pins)
  C4.1 (100nF), CN2.1, D2.1, Q2.3

### M3  (4 pins)
  C5.1 (100nF), CN3.1, D3.1, Q3.3

### M4  (4 pins)
  C6.1 (100nF), CN4.1, D4.1, Q4.3

### OF_CS  (3 pins)
  R12.1 (10kohm), U4.21, U5.19

### OF_INT  (2 pins)
  U5.15, U7.11

### OF_VREG  (3 pins)
  C23.1 (4.7uF), C24.1 (100nF), U5.4

### PDT_T  (2 pins)
  C38.1 (1uF), U13.7

### PWM1  (2 pins)
  R3.1 (47ohm), U4.12

### PWM2  (2 pins)
  R5.1 (47ohm), U4.13

### PWM3  (2 pins)
  R7.1 (47ohm), U4.30

### PWM4  (2 pins)
  R1.1 (47ohm), U4.31

### PWR_BTN_N  (2 pins)
  SW1.1, U13.2

### PWR_INT  (3 pins)
  R34.1 (100kohm), U13.5, U7.5

### PWR_KILL  (3 pins)
  R35.1 (100kohm), U13.8, U7.4

### P_GATE  (4 pins)
  C26.1 (1uF), Q6.1, R21.1 (100kohm), U13.6

### Q1_G  (3 pins)
  Q1.1, R3.2 (47ohm), R4.1 (100kohm)

### Q2_G  (3 pins)
  Q2.1, R5.2 (47ohm), R6.1 (100kohm)

### Q3_G  (3 pins)
  Q3.1, R7.2 (47ohm), R8.1 (100kohm)

### Q4_G  (3 pins)
  Q4.1, R1.2 (47ohm), R2.1 (100kohm)

### Q7_DRAIN  (2 pins)
  Q5.1, Q5.8

### Q7_OCG  (2 pins)
  Q5.5, U11.3

### Q7_ODG  (2 pins)
  Q5.4, U11.1

### SPI_MISO  (3 pins)
  U4.19, U5.18, U8.1

### SPI_MOSI  (3 pins)
  U4.20, U5.16, U8.14

### SPI_SCLK  (3 pins)
  U4.18, U5.17, U8.13

### TOF_INT  (3 pins)
  R10.1 (10kohm), U12.7, U7.10

### TOF_XSHUT  (3 pins)
  R9.1 (10kohm), U12.5, U7.9

### USB_DM  (5 pins)
  D6.3, D6.4, U4.26, USBC1.A7, USBC1.B7

### USB_DP  (5 pins)
  D6.1, D6.6, U4.27, USBC1.A6, USBC1.B6

### VBUS  (10 pins)
  C27.1 (10uF), C28.1 (100nF), C30.1 (1uF), D5.2, D6.5, R38.1 (2.2kohm), U10.4, U10.8, USBC1.A4B9, USBC1.B4A9

### VSYS  (24 pins)
  C1.1 (22uF), C10.1 (100nF), C2.1 (22uF), C3.2 (100nF), C32.1 (1uF), C36.1, C4.2 (100nF), C5.2 (100nF), C6.2 (100nF), C9.1 (100nF), CN5.1, CN6.1, CN7.1, CN8.1, D1.2, D2.2, D3.2, D4.2, D5.1, LDO1.1, Q6.3, R32.2 (100kohm), U2.1, U3.1

### WS_D2  (2 pins)
  U2.2, U3.4

### WS_DIN  (2 pins)
  R11.1 (330ohm), U4.16

### WS_DOUT  (1 pins)
  U3.2
