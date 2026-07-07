# ESP32-C3-MINI-1U-N4X (U4, live) — MCU module — datasheet compliance

- **Live part:** `esp32-c3-mini-1u-n4`, LCSC **C2911374**, 61-pad module (IPEX/-1U variant, no PCB antenna, no RF pad — antenna via onboard IPEX).
- **Datasheet:** Espressif ESP32-C3-MINI-1/1U — https://www.espressif.com/sites/default/files/documentation/esp32-c3-mini-1_datasheet_en.pdf

## Power / reset / strapping
| Item | Requirement | Live | Verdict |
|---|---|---|---|
| 3V3 (pin 3) | 3.0–3.6 V, 10 µF + 100 nF close | +3V3 (C13 10µF, C14 100nF) | OK |
| GND (all) | ground | GND (pins 1,2,11,14,36–61) | OK |
| EN (pin 8) | pull-up + RC delay | EN (R19 10k↑, C15 100nF↓) | OK |
| **IO2** (pin 5) | strap: **high/float at boot** | I2C_SDA (4.7k pull-up→high) | OK |
| **IO8** (pin 22) | strap: **must be HIGH at boot** | I2C_SCL (4.7k pull-up→high) | OK |
| **IO9** (pin 23) | strap: high=SPI/normal boot | IMU_CS (10k pull-up→idle high) | OK |
| IO18/IO19 (pins 26/27) | fixed native USB D−/D+ | USB_DM / USB_DP | OK |

All three strapping pins (IO2, IO8, IO9) resolve HIGH at reset via pull-ups → **normal boot guaranteed**. IO8 (the one that must be high or boot stalls) is held by the 4.7k I2C pull-up. Motor PWM gates (IO0/1/20/21) have 100k gate pulldowns → motors off at boot. Flashing over native USB (no FTDI). RF internal to the -1U module (IPEX), no board ANT net.

## VERDICT: **PASS.** Supply/decoupling, EN reset RC, USB pins and all boot-strapping pins are datasheet-compliant (idle-high straps, boot-safe motor gates).
