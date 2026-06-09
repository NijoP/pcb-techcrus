# 12 — Hardware Validation & Test Plan

**Project:** Techcrus "Light Dome" · 7 June 2026 · **Updated 9 June 2026 (client call)**

> **🔄 9 Jun 2026 update:** added **§6b Optical-Flow (PMW3901) tests**; power test confirms the **whole-board master latch** kills the PCB with the battery connected; motor tests cover **2 motors/channel**; battery/charge figures use **1800 mAh**.
**Cross-refs:** [05 Power](05_Power_Architecture.md) · [06 RF](06_RF_Design_Guide.md) · [07 Schematic Plan](07_Schematic_Design_Plan.md) · [11 Manufacturing](11_Manufacturing_Guide.md) · [13 Risk](13_Project_Risk_Report.md)

> Bring-up order: **power → charging → MCU/USB → RF → sensors → motors → thermal → firmware → production.** Power on a **current-limited bench supply first** (never the LiPo) for first article. Each test has explicit **Pass/Fail**.

---

## 1. Power Tests
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| PWR-1 | Rail bring-up | Bench PSU 3.7 V @ 0.5 A current-limit on VSYS; measure 3.3 V | 3.27–3.33 V, no smoke, I_quiescent sane | out of range / overcurrent |
| PWR-2 | LDO across LiPo range | Sweep VSYS 3.3→4.2 V | 3.3 V holds (low-dropout, R-06) | droops below 3.3 V |
| PWR-3 | LDO load/TX headroom | Run Wi-Fi TX + ToF ranging; scope 3.3 V | no dip below ~3.2 V, no MCU brownout | brownout/reset |
| PWR-4 | Soft-latch ON | hold button ≥2 s | VSYS on, MCU boots, HOLD asserted | no latch / auto-off |
| PWR-5 | Master-latch OFF | long-press, **battery still connected** | **whole board dead**, VSYS off, **I_off < 20 µA** | residual current / any rail alive / restart |
| PWR-6 | Deep sleep | firmware sleep | < 100 µA | excess current |

## 2. Charging Tests
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| CHG-1 | CC/CV profile | USB-C 5 V, log VBAT/Ichg | CC then CV @ 4.20 V ±1 %, Ichg ≈ Rprog target | wrong V/I |
| CHG-2 | Charge current | measure CC current | within ±10 % of 0.5–0.6 A design | over/under |
| CHG-3 | Charge while idle | system on + USB | power-path works, charges | conflict/reset |
| CHG-4 | STAT reporting | read STAT/GPIO | charging/done state correct in app | wrong state |
| CHG-5 | Charge thermal | thermal cam at end of CC | TP4056 within safe rise ([§7](#7-thermal-tests)) | overheat |

## 3. Battery / Protection Tests
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| BAT-1 | Over-discharge cutoff | drain to UV threshold | DW01A disconnects ~2.4–3.0 V | no cutoff |
| BAT-2 | Over-current/short | controlled OC/short at protection | 8205A trips, recovers | no trip / damage |
| BAT-3 | SoC accuracy (idle) | compare MAX17048 % vs coulomb ref | within ±5 % idle | >±10 % |
| BAT-4 | SoC under motor load | run motors, observe % | usable trend, recovers (noisy expected, R-02) | wild/unusable |
| BAT-5 | 15 % alert | discharge to 15 % | app alert + RGB warning fires (FR-13) | no alert |

## 4. RF Tests
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| RF-1 | BLE advertise/connect | scanner app | auto-advertise, connects (FR-10) | no adv |
| RF-2 | Wi-Fi join | provision via app | associates, IP obtained | fails |
| RF-3 | Coexistence | BLE link + Wi-Fi traffic | both function (time-shared) | drops |
| RF-4 | Range / RSSI | measure RSSI vs distance, antenna vs PCB | meets target; external≥PCB antenna | poor/desense |
| RF-5 | Motor-on desense | RSSI/throughput with motors running | minimal degradation | large desense → fix isolation ([10 §11](10_Routing_Guide.md)) |
| RF-6 | OTA | push update | completes + verifies + boots (FR-12) | fails/bricks |

## 5. IMU Tests
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| IMU-1 | ID/comms | read WHO_AM_I | 0x47 over SPI/I²C | no comms |
| IMU-2 | Static noise | board still, log | within datasheet noise | excessive |
| IMU-3 | Orientation | rotate known angles | accel/gyro track correctly | wrong axes/sign |
| IMU-4 | Data-ready INT | scope INT1 | toggles at ODR | none |
| IMU-5 | Thermal/vibration bias | heat + motor vibration | bias drift within control tolerance | unstable (PL-4) |

## 6. Optical Distance Sensor (ToF VL53L4CD) Tests
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| TOF-1 | Comms/init | I²C init | responds, boots | no comms |
| TOF-2 | Ranging accuracy | known distances 10–1000 mm | within ±~7 mm spec | large error |
| TOF-3 | Near-center/downward | mounted board, measure ground | reads true height, axis ⟂ | offset/tilt error |
| TOF-4 | Crosstalk/cover | with shell window | no false short reads; **no crosstalk from adjacent optical-flow** | crosstalk (MF-4/PL-3) |
| TOF-5 | Ground calibration | run app calibration | stores reference (FR-14) | fails |

## 6b. Optical-Flow Sensor (PMW3901) Tests — *NEW 9 Jun 2026*
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| OF-1 | Comms/ID | SPI read product ID | correct ID, shares bus w/ IMU (no contention) | no comms / SPI clash |
| OF-2 | Centre/downward | mounted board, exact-centre aperture | sensor sits dead-centre, optical axis ⟂, lens unobstructed | off-centre / blocked |
| OF-3 | Motion tracking | translate board over textured surface at focus distance | reports coherent ΔX/ΔY | no/garbage motion |
| OF-4 | Standoff/focus | vary height to ground vs lens focus | tracks across the working range | loses lock |
| OF-5 | Lighting/surface | low-texture & low-light ground | degrades gracefully; documented limits | unusable (note for UX) |
| OF-6 | Crosstalk | ToF VCSEL active nearby | flow unaffected | interference (PL-3) |

## 7. Motor Tests
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| MOT-1 | Boot-safe off | power-on, no command | all motors OFF (gate pulldowns) | spurious spin |
| MOT-2 | Independent PWM | drive each channel (each ≤2 motors) | each channel speed-controls independently; both motors on a channel spin | crosstalk/wrong ch |
| MOT-3 | Gate integrity | scope gate + drain | clean switching, no shoot-through/ring | ringing |
| MOT-4 | Flyback clamp | scope motor node at turn-off | clamped by Schottky | overshoot/spikes |
| MOT-5 | Peak current | run to high thrust, measure VSYS/I | rail holds, FETs OK, no protection trip | sag/trip (R-02) |
| MOT-6 | Self-test | power-on MOSFET/motor check | reports OK (FR-15) | false fail |

## 8. Thermal Tests
| ID | Test | Method | Pass | Fail |
|----|------|--------|------|------|
| THM-1 | Charge thermal | thermal cam, full CC | TP4056 junction safe, surface touch-safe | overheat (PA-3) |
| THM-2 | LDO worst-case | full battery + sustained TX | LDO within rating | over-temp |
| THM-3 | Motor FETs | sustained high thrust | FETs within rating | over-temp |
| THM-4 | System hotspot map | full operation | no part exceeds derated limit | hotspot |

## 9. Firmware Tests
| ID | Test | Pass |
|----|------|------|
| FW-1 | USB enumerates as USB-Serial, flash from Arduino IDE | yes (FR-03) |
| FW-2 | Boot self-test sequence | runs, reports |
| FW-3 | Sensor fusion + control loop timing | meets loop rate, deterministic |
| FW-4 | Telemetry to app (battery/charge/status) | correct (FR-11) |
| FW-5 | Calibration routine (one-time) | stores + persists (FR-14) |
| FW-6 | Low-batt + safe shutdown | motors stop, state saved |
| FW-7 | OTA update | succeeds + rollback safe |

## 10. Production Tests (per-unit, fixture)
| ID | Test | Pass |
|----|------|------|
| PRD-1 | ICT/flying-probe shorts/opens (IPC-356) | clean |
| PRD-2 | Power-up + rail check via test points | rails in spec |
| PRD-3 | MCU programming + ID readback | OK |
| PRD-4 | Peripheral presence (IMU/**PMW3901**/ToF/FG IDs) | all detected |
| PRD-5 | Motor channel quick pulse | all 4 respond |
| PRD-6 | RF quick link (BLE) | advertises |
| PRD-7 | Charge quick check | CC current present |
| PRD-8 | Final AOI/X-ray sign-off | pass ([11 §9](11_Manufacturing_Guide.md)) |

## 11. Global Pass / Fail Criteria
**PASS (board release):**
- All PWR/CHG/BAT power-domain tests pass; I_off < 20 µA.
- MCU programs over USB; BLE+Wi-Fi function; OTA works.
- IMU + **optical-flow (PMW3901)** + ToF meet datasheet accuracy at centre/down.
- 4 channels (each ≤2 motors) independently controlled, boot-safe-off, flyback OK, no rail sag at peak.
- **Master latch kills the whole board with the battery connected** (I_off < 20 µA).
- No part exceeds derated thermal limit; surface touch-safe at charge.
- Protection trips correctly; SoC + 15 % alert function.

**FAIL (block release / iterate):**
- Any safety failure (protection no-trip, thermal runaway, charge OV).
- LDO brownout under TX (R-06) → escalate LDO.
- RF desense with motors → fix isolation/routing.
- Optical-flow/ToF tilt or crosstalk error at centre → mechanical/optical fix.
- Battery rail sag at motor peak → cell C-rating/copper/connector fix (R-02/PA-2).

## 12. Test equipment
Bench PSU (current-limit), DMM, oscilloscope (≥100 MHz), thermal camera, electronic load, BLE/Wi-Fi scanner + RSSI tool, USB protocol/serial, coulomb-counter reference for SoC, flying-probe/ICT for production, X-ray/AOI at assembler.

---

### Validation gate
This plan validates every requirement in [01](01_Project_Requirement_Analysis.md). Critical bench gates: **PWR-2/3 (LDO), PWR-5 (master latch off), MOT-5 (2-motor peak current), RF-5 (motor desense), TOF-3 + OF-2/3 (centre optical sensors), THM (no airflow).** Results feed [13](13_Project_Risk_Report.md)/[14](14_Design_Readiness_Review.md).
