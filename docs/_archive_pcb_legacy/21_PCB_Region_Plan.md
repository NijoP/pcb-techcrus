# 21 — PCB Region Plan (70 × 35 mm, 2-layer) — the floorplan contract

**Purpose:** Before any placement/rotation/routing, divide the board outline into named
regions and fix *which* parts live where and *why*. Every later phase (place → rotate →
route → verify) must serve this contract. Origin (0,0) = bottom-left; centre = (35, 17.5).

```
  y35 ┌──────────────┬───────────────────────┬──────────────────┐
      │              │   C  3V3/I²C/DOME      │   G(top) MOTORS  │
      │              ├───────────────────────┤   1 & 2          │
      │   A  MCU     │   B  SENSOR ISLAND     ├──────────────────┤
      │  (ESP32,     │  optical+ToF (BOTTOM)  │   E  POWER INLET  │
   y17│   antenna←)  │  IMU+1V8 (TOP)         │   USB-C/charge/   │
      │              │   quiet GNDA           │   protect/gauge   │
      │              ├───────────────────────┤                  │
      │              │      (routing channel) │                  │
      │              │   F  LATCH + BUTTON    │   G(bot) MOTORS   │
   y0 └──────────────┴───────────────────────┴───3 & 4───────────┘
      x0            x22                     x46                 x70
```

## Region contract

| Region | Bounds (mm) | Parts | Why here (client req · physics · electrical law) |
|---|---|---|---|
| **A — Digital core / MCU** | x 0–22, full H. **Antenna keep-out x 0–4 (no copper, no parts).** | ESP32-C3-MINI (U5) + 3V3 decaps + EN strap (R+C) + IO9 strap R | Module's **on-edge antenna must radiate off-board** → left edge = max distance from motor switching EMI. Core **abuts region B** so the only timing-critical nets (SPI 24 MHz, I²C) are the shortest on the board. Quietest corner. |
| **B — Sensor island** | x 22–46, y 7–28 | PMW3901 optical (U7, **BOTTOM**), VL53L4 ToF (U9, **BOTTOM**), ICM-42688 IMU (U6, TOP), 1V8 LDO (U8) + each chip's decaps | **Board centroid = sphere CoM** → mass balance + optical/ToF **see the floor through the board bottom**; IMU at CoM for clean inertial fusion. **Quiet GNDA analog island**, single star-point to GND. Max distance from motor di/dt. |
| **C — 3V3 reg + I²C bridge + dome** | x 22–46, y 28–35 | 3V3 LDO (ME6211C33) + caps, PCF8574 expander, I²C pull-ups R17/R18, WS2812 LED1/2 + caps | 3V3 generated **centrally** → short, symmetric distribution to A and B. Expander **bridges** MCU-side I²C (left) and latch control (right). Dome LEDs at the **physical top** of the sphere; short WS data hop from MCU. |
| **E — Power inlet + battery mgmt** | x 54–70, y 6–35 | USB-C (edge), USBLC6 ESD, TP4056 charger, DW01+FS8205 protection, MAX17048 gauge, **battery solder tabs (edge)** | USB plug needs a **board edge**; the **high-energy "dirty" charge/protection domain** is isolated far-right, max distance from the antenna (A) and MEMS (B). Charge + protection loops kept **tight & local**. |
| **F — Latch + power switching** | x 40–58, y 0–13 | AO3401 load switch + latch N-FETs + SW1 button (bottom edge) + HW-off timer + SS14 OR-diode | Latch **gates VSYS** between the battery (E) and the loads it feeds (LDO in C, motors in G) → sits between them. **Button on the bottom edge** for the user to press through the shell. |
| **G — Motor drivers ×4** | top band y 28–35 & bottom band y 0–7, x 34–66 | per channel: AO3400 FET + **47 Ω gate-R at the gate** + SS54 flyback **across the motor** + snubber + **solder pads on the board edge** | Motor wires **exit the board edge**; the ~5 A loops must be **short, fat, local**. 4 channels **spread top/bottom** for thermal (no airflow in a sealed sphere). Far from sensors (B) & antenna (A); **fed by VSYS from E/F** (short power distribution). |

## Routing intent (drives rotation + the route phase)
- **Mid-board horizontal channel (y≈17):** SPI/I²C from A→B; slow control (PWM, CHG_STAT, FG_ALRT) A↔E/F cross here on the **bottom** layer.
- **Top layer:** components + short signal + power fills; **bottom layer:** GND/GNDA pour + the crossing slow nets.
- **GNDA (B) ties to GND at exactly one star point** at the B/F boundary.
- **Rotation rule:** every 2-pin passive is oriented so **pad-1 sits on its IC pin and pad-2 points outboard toward the ground pour / its net** (decap aligned to the power-pin→GND current path; series gate-R aligned PWM→gate). Connectors rotated so their opening faces the board edge.

## Fast vs slow nets (what must be short)
- **MUST be short (fast):** SPI (SCLK/MOSI/MISO/CS) A↔B; +1V8 within B; each gate-drive and motor freewheel loop within a G channel; charge loop within E.
- **MAY be long (slow, route on bottom):** USB D± (FS 12 Mb), I²C (400 kHz), PWM (47 Ω-limited), CHG_STAT/FG_ALRT/BTN_SENSE (status).

## Antenna / RF keep-out note — ESP32-C3-MINI-**1U** (important correction)
The module is the **-1U** variant → RF is routed **internally to its onboard IPEX/U.FL**;
**there is no PCB antenna.** Therefore a **copper "antenna keep-out" under the module is NOT
applicable** (it would only delete useful ground reference — *wrong* for this variant). What
*is* required:
1. **IPEX cable mechanical clearance** at the module's connector edge — confirm from the module
   silkscreen which edge the IPEX sits on (the pad geometry is symmetric, so it can't be inferred
   programmatically) and **orient that edge to the board edge** (region A is on the left, so face
   the IPEX to the left edge) with ≥3–4 mm clear for the pigtail.
2. **No high-speed / noisy traces** routed under or adjacent to the module's RF/IPEX section.
3. Ground pour **under** the module is fine and recommended (it's the module's reference).

*(Status: USB-C rotated 90° so its opening faces the right board edge — verified by pad geometry.
Passive rotations applied in `pcb_place.js` v10. The functional EasyEDA keep-out object was not
created via the script API — and per the above, a copper keep-out is the wrong feature here.)*

*Verify against [build_sheet.md](build_sheet.md) + [net_connection.md](net_connection.md). This plan supersedes the zone notes in [19](19_PCB_2Layer_Plan.md)/[20](20_PCB_Placement_Rules.md) for the 70×35 board.*
