# USBLC6-2SC6 (D6, live) — USB ESD TVS array — datasheet compliance

- **Live part:** `usblc6-2sc6`, LCSC **C323793**, SOT-23-6.
- **Datasheet:** ST USBLC6-2 — https://www.st.com/resource/en/datasheet/usblc6-2.pdf (functional diagram, top view: `1 6 / 2 5 / 3 4` = `I/O1 I/O1 / GND VBUS / I/O2 I/O2`).

**Authoritative ST pinout:** 1=I/O1, 2=GND, 3=I/O2, 4=I/O2, 5=VBUS, 6=I/O1. (Note: one AI search summary mis-stated pin2=I/O1 / pin4=VBUS — that is WRONG; the ST functional diagram confirms pin2=GND, pin5=VBUS.)

| Pin | Name | Live net | Verdict |
|---|---|---|---|
| 1 | I/O1 | USB_DP | OK |
| 2 | GND | GND | OK |
| 3 | I/O2 | USB_DM | OK |
| 4 | I/O2 | USB_DM | OK |
| 5 | VBUS | VBUS | OK |
| 6 | I/O1 | USB_DP | OK |

D+ on the I/O1 pair (1,6), D− on the I/O2 pair (3,4), GND on 2, VBUS clamp on 5 — shunt ESD placement on the USB_DP/USB_DM nets shared with USBC1 and ESP32 IO19/IO18.

## VERDICT: **PASS.** Pin map matches ST datasheet exactly (D+↔I/O1, D−↔I/O2, GND, VBUS).
