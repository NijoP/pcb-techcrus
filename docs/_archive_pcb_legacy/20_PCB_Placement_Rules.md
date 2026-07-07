# 20 — PCB Placement Rules (physics-grounded; the spec `pcb_place.js` implements)

**Project:** Techcrus "Light Dome" · 2-layer, **45 × 45 mm** prototype · 2026-06-10
**Purpose:** the engineering rules that decide *where every component goes*, derived from the
project's **physics, electrical constraints, and requirements** — and the **net→zone classifier**
the placement script uses so it can place all 104 parts with **no overlaps**.
**Cross-refs:** [17](17_PCB_Layer_Stackup_Verdict.md) · [18](18_PCB_Placement_Routing_EMI.md) · [19](19_PCB_2Layer_Plan.md) · [05 Power](05_Power_Architecture.md) · [net_connection §19](net_connection.md)

---

## 1. What the physics demands (the "why" behind every rule)
| Physical fact (this project) | Placement consequence |
|---|---|
| **MEMS sensors (IMU/ToF) need a quiet ground**; motor PWM injects switching noise | sensors + their decaps in a **QUIET zone** over a solid ground island; motors **far away** |
| **~10 A peak motor current + return** (2-layer, no inner plane) | motors + power in a **NOISY zone**; tight loops; return funnels straight to battery− |
| **Optical-flow is the bottom-centre mechanical anchor** (lens FoV ⟂ board) | U8 at **exact centre, bottom**; ToF adjacent; nothing in the two FoV cones |
| **IMU error grows with vibration & ground bounce** | IMU **near CoM**, rigid, over the quiet ground |
| **External antenna (IPEX)** | module at a board **edge**, antenna keep-out outward; no PCB RF |
| **di/dt ringing** from FET switching & supply transients | **decoupling AT the IC power pin**; **flyback tight** to FET/motor; bulk at FET cluster |
| **No airflow** (static hover); FET/LDO/charger dissipate | **spread** hot parts; thermal-via copper; don't cluster heat |
| **Mass balance** (the sphere hovers) | heavy parts balanced around centre |

## 2. Hard anchors (immovable — placed first)
| Part | Position (45 mm board, centre = 22.5,22.5) | Side |
|---|---|---|
| Optical-flow **U8 (PMW3901)** | **(22.5, 22.5) — exact centre** | **bottom** |
| ToF **U3 (VL53L4CD)** | **(27.5, 22.5)** adjacent | **bottom** |
| IMU **U2 (ICM-42688)** | (18.5, 26.5) near CoM | top |
| MCU **U1 (ESP32-1U)** | (22.5, 38) top edge, antenna out | top |
| USB-C **J1** | (22.5, 5) bottom edge | top |

## 3. Zone partition (the rule that makes 2-layer work)
- **QUIET (upper / centre):** MCU, IMU, ToF, optical-flow, fuel-gauge, expander, their decaps, +3V3.
- **NOISY (lower / edges):** USB, charger, protection, master-latch, the 4 motor channels, battery.
- **Star ground (R37 0 Ω)** at the single boundary; motor return never crosses the quiet zone.

## 4. The net→zone classifier (how the script assigns *every* part, including passives)
A component is assigned to the **first** zone whose **signature net** it touches (this resolves the
"which decap belongs where" problem from connectivity, not guesswork):

| Priority | Signature net(s) on the part | Zone (target mm) |
|---|---|---|
| 1 | `OF_VREG`, `+1V8` | **Optical-flow** (around 28,18 / centre) |
| 2 | `M1`/`Q1_G`/`PWM1` … `M4`/`Q4_G`/`PWM4` | **Motor ch 1–4** (perimeter: 4,38 / 4,30 / 40,38 / 40,30) |
| 3 | `WS_DIN`/`WS_D2`/`WS_DOUT`/`LED1_DIN` | **Light dome** (37,39) |
| 4 | `OFF_TMR`/`HOLD`/`P_GATE`/`Q6_G`/`BTN_SENSE`/`PWR_BTN_N` | **Master latch** (28,7) |
| 5 | `DW_VDD`/`B-` | **Protection** (15,7) |
| 6 | `CHG_*`/`CC1`/`CC2`/`USB_DP`/`USB_DM`/`VBUS` | **USB/Charger** (8,7) |
| 7 | `FG_ALRT` | **Fuel gauge** (9,25) |
| 8 | `TOF_XSHUT`/`TOF_INT` | **ToF** (27,20) |
| 9 | `LDO_EN` | **3V3 LDO** (38,9) |
| 10 | `EN`/`IMU_CS`/`IMU_INT`/`SPI_*`/`WS_DIN` | **MCU** (22.5,34) |
| 11 | `GNDA` only (+ rails) | **Quiet sensor decap cluster** (16,20) |
| 12 | else (only `+3V3`/`GND`/`VSYS`/`BAT+`) | **General decap cluster** (12,12, quiet/power boundary) |

> Caps/FETs/diodes/pads inherit their IC's zone via the signature net (e.g. a 4.7 µF on `OF_VREG`
> → optical-flow; an AO3400A on `M3`/`Q3_G` → motor ch 3; an SS54 on `M2`/`VSYS` → motor ch 2).
> Only generic `+3V3`/`GND` decaps stay ambiguous → clustered near the quiet/power boundary (rows 11–12);
> the human nudges those onto their exact IC power pin during finishing (rule §6).

## 5. No-overlap grid rule
Within each zone the script places parts on a **grid, spacing ≥ 2.8 mm** (≥ 0603 + clearance; SOT-23
fits), wrapping rows — so **nothing overlaps**. Anchors get fixed positions; their zone-mates grid
around them.

## 6. Human-finished (script can't perfect these — judgment/precision)
- **Decoupling caps onto the exact IC power pin** (smallest loop) — the single most important EMI move.
- **Flyback diode tight to its FET/motor pad**; gate parts on the gate side.
- **Thermal-via copper** under TP4056 / LDOs / FETs.
- **Fine mass-balance** + the two optical apertures / shell windows.

## 7. Layer ids (confirmed on this build)
Top copper = **1** · Bottom copper = **2** · **Board Outline = 11** · units = **mil** (39.37/mm).

---
**Script scope:** draw the 45 mm outline (layer 11) → place the 5 hard anchors → **net-classify and
grid-place all remaining parts into their zones with no overlap** → leave decap-at-pin + loop
tightening + thermal vias for interactive finishing.
