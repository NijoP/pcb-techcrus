# Light Dome — Final Component Placement Table (40x55mm, 4-layer)

Frame: mx 0..40 (L->R), my 0..55 (top->bottom). TOP=F.Cu, BOTTOM=B.Cu. Board center=(20,27.5).
Total 108 parts. TOP=92 BOTTOM=16.
NOTE: assembly CPL/pick-place MUST be exported from EasyEDA (true footprint rotation), not this table.

## MCU (1)
- **U4** @(7.5,18.5) TOP rot0 — +3V3, EN, GND, I2C_SCL, I2C_SDA, IMU_CS

## USB (4)
- **D6** @(12.6,10.3) TOP rot0 — GND, USB_DM, USB_DP, VBUS
- **R26** @(9.7,10.3) TOP rot0 — CC1, GND
- **R27** @(9.8,8.8) TOP rot0 — CC2, GND
- **USBC1** @(12.0,4.2) TOP rot0 — CC1, CC2, GND, USB_DM, USB_DP, VBUS

## TOF (1)
- **U12** @(20.0,27.5) BOTTOM rot0 — +3V3, GNDA, I2C_SCL, I2C_SDA, TOF_INT, TOF_XSHUT

## OPTFLOW (1)
- **U5** @(14.5,27.5) BOTTOM rot0 — +1V8, +3V3, GNDA, OF_CS, OF_INT, OF_VREG

## IMU (1)
- **U8** @(16.4,18.6) TOP rot0 — +3V3, GNDA, IMU_CS, IMU_INT, SPI_MISO, SPI_MOSI

## LDO_1V8 (1)
- **U9** @(20.3,18.5) BOTTOM rot0 — +1V8, +3V3, GNDA

## GND_TIE (1)
- **R33** @(15.0,20.9) BOTTOM rot0 — GND, GNDA

## EXPANDER (1)
- **U7** @(17.5,47.0) TOP rot0 — +3V3, CHG_STAT, EXP_INT, FG_ALRT, GND, I2C_SCL

## FUELGAUGE (1)
- **U6** @(24.5,22.0) TOP rot0 — BAT+, FG_ALRT, GND, I2C_SCL, I2C_SDA

## CHARGE (1)
- **U10** @(8.0,34.0) TOP rot0 — BAT+, CHG_PROG, CHG_STAT, CHG_TEMP, GND, LED_CHG

## PROTECTION (2)
- **Q5** @(33.8,15.2) TOP rot0 — B-, GND, Q7_DRAIN, Q7_OCG, Q7_ODG
- **U11** @(29.3,10.7) TOP rot0 — B-, DW_VDD, GND, Q7_OCG, Q7_ODG

## PWRCTRL (2)
- **Q6** @(33.6,21.1) TOP rot0 — BAT+, P_GATE, VSYS
- **U13** @(26.9,2.4) TOP rot0 — BAT+, GND, PDT_T, PWR_BTN_N, PWR_INT, PWR_KILL

## BATTERY (2)
- **BT1** @(37.5,8.2) TOP rot0 — BAT+
- **BT2** @(37.5,10.7) TOP rot0 — B-

## BUTTON (1)
- **SW1** @(22.4,8.1) TOP rot0 — GND, PWR_BTN_N

## LDO_3V3 (1)
- **LDO1** @(15.5,10.5) TOP rot0 — +3V3, GND, LDO_EN, VSYS

## MOTOR (24)
- **CN1** @(26.6,41.2) TOP rot0 — M1
- **CN2** @(34.2,31.6) TOP rot0 — M2
- **CN3** @(27.4,49.8) TOP rot0 — M3
- **CN4** @(25.5,36.1) TOP rot0 — M4
- **CN5** @(25.6,38.7) TOP rot0 — VSYS
- **CN6** @(28.8,33.5) TOP rot0 — VSYS
- **CN7** @(21.3,39.7) TOP rot0 — VSYS
- **CN8** @(17.1,38.4) TOP rot0 — VSYS
- **D1** @(29.8,45.1) TOP rot0 — M1, VSYS
- **D2** @(34.8,33.9) TOP rot0 — M2, VSYS
- **D3** @(29.2,53.6) TOP rot0 — M3, VSYS
- **D4** @(34.8,29.3) TOP rot0 — M4, VSYS
- **Q1** @(30.5,41.0) TOP rot0 — GND, M1, Q1_G
- **Q2** @(36.0,40.7) TOP rot0 — GND, M2, Q2_G
- **Q3** @(31.3,49.6) TOP rot0 — GND, M3, Q3_G
- **Q4** @(35.4,47.3) TOP rot0 — GND, M4, Q4_G
- **R1** @(35.1,44.9) TOP rot0 — PWM4, Q4_G
- **R2** @(38.0,44.8) TOP rot0 — GND, Q4_G
- **R3** @(31.4,43.2) TOP rot0 — PWM1, Q1_G
- **R4** @(28.6,43.3) TOP rot0 — GND, Q1_G
- **R5** @(36.9,38.5) TOP rot0 — PWM2, Q2_G
- **R6** @(38.2,43.2) TOP rot0 — GND, Q2_G
- **R7** @(32.2,51.8) TOP rot0 — PWM3, Q3_G
- **R8** @(29.3,51.9) TOP rot0 — GND, Q3_G

## POWER_BULK (3)
- **C1** @(29.8,35.6) TOP rot0 — GND, VSYS
- **C2** @(36.1,37.1) TOP rot0 — GND, VSYS
- **C36** @(31.0,37.8) TOP rot0 — GND, VSYS

## LIGHTDOME (3)
- **R11** @(5.1,47.5) TOP rot0 — LED1_DIN, WS_DIN
- **U2** @(2.1,47.5) TOP rot0 — GND, LED1_DIN, VSYS, WS_D2
- **U3** @(2.0,45.5) TOP rot0 — GND, VSYS, WS_D2, WS_DOUT

## STATUS_LED (6)
- **D7** @(21.5,3.0) TOP rot0 — GND, LEDPWR_A
- **D8** @(24.0,1.6) TOP rot0 — LEDHB_A, LED_HB
- **D9** @(28.0,6.6) TOP rot0 — LEDCHG_A, LED_CHG
- **R36** @(21.0,1.6) TOP rot0 — +3V3, LEDPWR_A
- **R37** @(27.9,5.3) TOP rot0 — +3V3, LEDHB_A
- **R38** @(27.9,8.0) TOP rot0 — LEDCHG_A, VBUS

## PASSIVE_UNASSIGNED (51)
- **C10** @(2.0,43.7) TOP rot0 — GND, VSYS
- **C11** @(23.8,19.9) TOP rot0 — BAT+, GND
- **C12** @(38.2,12.7) TOP rot0 — BAT+, GND
- **C13** @(15.4,53.5) TOP rot0 — +3V3, GND
- **C14** @(6.5,12.1) TOP rot0 — +3V3, GND
- **C15** @(9.3,12.0) TOP rot0 — +3V3, GND
- **C16** @(5.5,24.9) TOP rot0 — EN, GND
- **C17** @(23.5,27.5) BOTTOM rot0 — +3V3, GNDA
- **C18** @(20.9,30.9) BOTTOM rot0 — +3V3, GNDA
- **C19** @(16.2,16.2) TOP rot0 — +3V3, GNDA
- **C20** @(19.9,16.3) BOTTOM rot0 — +1V8, GNDA
- **C21** @(9.9,28.7) BOTTOM rot0 — +1V8, GNDA
- **C22** @(20.6,20.8) BOTTOM rot0 — +3V3, GNDA
- **C23** @(16.5,23.5) BOTTOM rot0 — GNDA, OF_VREG
- **C24** @(9.8,27.3) BOTTOM rot0 — GNDA, OF_VREG
- **C26** @(25.6,15.6) TOP rot0 — BAT+, P_GATE
- **C27** @(19.0,4.3) TOP rot0 — GND, VBUS
- **C28** @(12.0,35.4) TOP rot0 — GND, VBUS
- **C29** @(11.9,32.3) TOP rot0 — BAT+, GND
- **C3** @(28.6,26.7) TOP rot0 — M1, VSYS
- **C30** @(4.2,36.3) TOP rot0 — GND, VBUS
- **C31** @(31.9,5.8) TOP rot0 — B-, DW_VDD
- **C32** @(18.3,11.6) TOP rot0 — GND, VSYS
- **C33** @(15.7,14.5) TOP rot0 — +3V3, GND
- **C34** @(19.1,13.2) TOP rot0 — +3V3, GND
- **C35** @(18.9,14.6) TOP rot0 — +3V3, GND
- **C37** @(32.5,3.1) TOP rot0 — BAT+, GND
- **C38** @(32.0,7.2) TOP rot0 — GND, PDT_T
- **C4** @(34.4,35.7) TOP rot0 — M2, VSYS
- **C5** @(31.3,47.4) TOP rot0 — M3, VSYS
- **C6** @(35.4,43.2) TOP rot0 — M4, VSYS
- **C7** @(13.7,23.6) BOTTOM rot0 — +3V3, GNDA
- **C8** @(12.2,31.7) BOTTOM rot0 — +3V3, GNDA
- **C9** @(4.8,45.8) TOP rot0 — GND, VSYS
- **D5** @(9.1,38.9) TOP rot0 — VBUS, VSYS
- **R10** @(19.9,25.5) BOTTOM rot0 — +3V3, TOF_INT
- **R12** @(15.1,31.4) BOTTOM rot0 — +3V3, OF_CS
- **R13** @(25.2,24.1) TOP rot0 — +3V3, FG_ALRT
- **R14** @(18.2,53.5) TOP rot0 — +3V3, I2C_SDA
- **R15** @(16.8,40.5) TOP rot0 — +3V3, I2C_SCL
- **R16** @(8.6,24.9) TOP rot0 — +3V3, EN
- **R17** @(16.4,20.9) TOP rot0 — +3V3, IMU_CS
- **R21** @(29.7,3.6) TOP rot0 — BAT+, P_GATE
- **R28** @(12.0,34.0) TOP rot0 — CHG_PROG, GND
- **R29** @(4.0,33.5) TOP rot0 — CHG_TEMP, GND
- **R30** @(4.1,34.9) TOP rot0 — +3V3, CHG_STAT
- **R31** @(32.9,10.1) TOP rot0 — BAT+, DW_VDD
- **R32** @(16.3,13.2) TOP rot0 — LDO_EN, VSYS
- **R34** @(23.8,4.4) TOP rot0 — +3V3, PWR_INT
- **R35** @(29.7,2.1) TOP rot0 — +3V3, PWR_KILL
- **R9** @(21.3,32.3) BOTTOM rot0 — +3V3, TOF_XSHUT
