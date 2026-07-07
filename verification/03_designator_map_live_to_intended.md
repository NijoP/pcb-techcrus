# 03 — Live → Intended Designator / Device Map

Maps every non-passive live part to the `net_connection.md` designator by device. **CRITICAL: verify nets by this map, never by raw refdes.**

| Live | Device | Intended | Role |
|---|---|---|---|
| CN1 | 5017 | CN | 1-pin wire terminal |
| CN2 | 5017 | CN | 1-pin wire terminal |
| CN3 | 5017 | CN | 1-pin wire terminal |
| CN4 | 5017 | CN | 1-pin wire terminal |
| CN5 | 5017 | CN | 1-pin wire terminal |
| CN6 | 5017 | CN | 1-pin wire terminal |
| CN7 | 5017 | CN | 1-pin wire terminal |
| CN8 | 5017 | CN | 1-pin wire terminal |
| D1 | ss54_c22452 | D | Schottky 5A (motor flyback) |
| D2 | ss54_c22452 | D | Schottky 5A (motor flyback) |
| D3 | ss54_c22452 | D | Schottky 5A (motor flyback) |
| D4 | ss54_c22452 | D | Schottky 5A (motor flyback) |
| D5 | ss14_c2480 | D6 | Schottky 1A (USB->VSYS OR) |
| D6 | usblc6-2sc6 | D5 | USB ESD TVS array |
| D7 | kt-0603w | ? | kt-0603w |
| D8 | kt-0603w | ? | kt-0603w |
| D9 | kt-0603w | ? | kt-0603w |
| LDO1 | me6211c33m5g-n | U7 | 3.3V LDO |
| Q1 | ao3400a_c20917 | Q | N-FET (motor / latch / kill) |
| Q2 | ao3400a_c20917 | Q | N-FET (motor / latch / kill) |
| Q3 | ao3400a_c20917 | Q | N-FET (motor / latch / kill) |
| Q4 | ao3400a_c20917 | Q | N-FET (motor / latch / kill) |
| Q5 | fs8205a | Q7 | Dual N-FET (protection switch) |
| Q6 | ao3401a_c15127 | Q5 | P-FET master load switch |
| SW1 | ts-1187a-b-a-b | SW1 | Tactile button |
| U10 | tp4056 | U4 | Li-ion linear charger |
| U11 | dw01a | U5 | Battery protection controller |
| U12 | vl53l3cxv0dh/1 | U3 | ToF ranging sensor (I2C)  [DOC SPEC = VL53L4CD] |
| U13 | ltc2954its8-2#trmpbf | ? | ltc2954its8-2#trmpbf |
| U2 | ws2812b | LED | Addressable RGB LED |
| U3 | ws2812b | LED | Addressable RGB LED |
| U4 | esp32-c3-mini-1u-n4 | U1 | MCU module (RISC-V, Wi-Fi/BLE) |
| U5 | pmw3901mb-txqt | U8 | Optical-flow sensor (SPI, bare COB) |
| U6 | max17048g+t10 | U6 | Fuel gauge (I2C) |
| U7 | pcf8574t | U9 | I2C GPIO expander |
| U8 | icm-42688-p | U2 | 6-axis IMU (SPI) |
| U9 | me6211c18m5g-n | U10 | 1.8V LDO (PMW3901 VDD) |
| USBC1 | type-c-31-m-12 | J1 | USB-C receptacle (16P) |