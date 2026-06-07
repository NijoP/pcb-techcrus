# 13 — Project Risk Report

**Project:** Techcrus "Light Dome" · 7 June 2026
**Cross-refs:** all docs [01](01_Project_Requirement_Analysis.md)–[12](12_Validation_Test_Plan.md) · feeds [14 Readiness](14_Design_Readiness_Review.md)

**Scoring:** Likelihood (L) × Impact (I), 1–5 each → Score = L×I. 🔴 ≥15 · 🟠 8–14 · 🟡 ≤7.

---

## 1. Technical Risks
| ID | Risk | L | I | Score | Mitigation |
|----|------|--:|--:|------:|------------|
| T-1 | **25×25 mm can't fit** module + central ToF + USB + antenna + 4 motor outputs + all I/O | 4 | 5 | 🔴20 | Double-sided 4-layer; module top / ToF bottom; early placement mockup ([09](09_Component_Placement.md)) |
| T-2 | **ESP32-C3-MINI-1U-N4X** (U.FL) not confirmed on Robu | 4 | 4 | 🟠16 | Approve **-1-H4** fallback; layout supports both ([03 §1](03_Component_Research.md)) |
| T-3 | **VL53L4CD bare part** vs breakout on Robu | 4 | 4 | 🟠16 | Confirm bare; else breakout sub-assembly (weight/height) ([03 §3](03_Component_Research.md)) |
| T-4 | **LDO 500 mA marginal** vs ESP32 TX peak | 3 | 3 | 🟡9 | Bulk caps + bursty TX; ≥600 mA LDO footprint option (R-06) |
| T-5 | **WS2812B <3.5 V** behavior at low battery | 3 | 2 | 🟡6 | Power from VSYS; approve SK6812/3.3 V variant ([01 OQ-09](01_Project_Requirement_Analysis.md)) |
| T-6 | **GPIO budget** exceeds C3 count (AF-1) | 3 | 3 | 🟡9 | IMU on I²C, poll ToF, optional STAT ([02 §2](02_System_Architecture.md)) |
| T-7 | **Unidirectional motors** (no reverse/brake) limit control authority | 3 | 3 | 🟡9 | Confirm scope ([01 OQ-05](01_Project_Requirement_Analysis.md)); H-bridge if needed (redesign) |
| T-8 | Single-radio "simultaneous" Wi-Fi+BLE is time-shared | 2 | 2 | 🟡4 | Set expectation; firmware coexistence ([06](06_RF_Design_Guide.md)) |

## 2. Mechanical Risks
| ID | Risk | L | I | Score | Mitigation |
|----|------|--:|--:|------:|------------|
| M-1 | **ToF center/down + shell window** alignment & flatness | 4 | 4 | 🟠16 | Aperture ring, coplanar mount, mechanical window spec ([09 §3](09_Component_Placement.md)) |
| M-2 | **Battery larger than PCB** (~30×20×6) on a sphere | 3 | 3 | 🟡9 | Mechanical integration with client; mass balance |
| M-3 | **USB-C / U.FL mechanical fatigue** (SMD on thin board) | 3 | 3 | 🟡9 | Anchored pads, strain relief, edge cutout ([09 §5](09_Component_Placement.md)) |
| M-4 | **Mass imbalance** degrades hover | 3 | 3 | 🟡9 | Symmetric heavy-part placement ([09 §10](09_Component_Placement.md)) |
| M-5 | **<3 g** budget blown by U.FL+cable+connectors | 3 | 3 | 🟡9 | PCB-antenna variant, castellations vs headers, 0.8 mm board |

## 3. RF Risks
| ID | Risk | L | I | Score | Mitigation |
|----|------|--:|--:|------:|------------|
| RF-1 | **Antenna keepout vs battery/motors** on tiny board | 4 | 4 | 🟠16 | Antenna at corner outward, battery offset ([06 §6](06_RF_Design_Guide.md)) |
| RF-2 | **Motor noise desenses RX / dirties 3.3 V** | 3 | 4 | 🟠12 | LDO isolation, ground separation, supply filtering ([10 §11](10_Routing_Guide.md)) |
| RF-3 | **50 Ω RF trace** wrong (if -1U) | 2 | 3 | 🟡6 | GCPW, <5 mm, impedance-controlled fab ([06 §4](06_RF_Design_Guide.md)) |
| RF-4 | **Certification** (BIS/FCC/CE/EMC) scope/schedule | 3 | 4 | 🟠12 | Pre-certified module helps; confirm scope ([01 OQ-11](01_Project_Requirement_Analysis.md)) |

## 4. Battery / Power Risks
| ID | Risk | L | I | Score | Mitigation |
|----|------|--:|--:|------:|------------|
| B-1 | **1200 mAh cell can't source 6–10 A peaks** (low C) | 4 | 5 | 🔴20 | Specify high-C cell; confirm ([01 OQ-06](01_Project_Requirement_Analysis.md)); copper/connector sized |
| B-2 | **8205A protection FET marginal** (~6 A) vs peaks | 3 | 4 | 🟠12 | Verify/upsize protection or limit peak |
| B-3 | **JST-PH connector under-rated** (~2 A) | 4 | 4 | 🟠16 | Solder tabs / higher-current connector (PA-2) |
| B-4 | **LiPo safety** (charge/discharge/thermal) | 2 | 5 | 🟠10 | DW01A+8205A, NTC, TP4056 thermal reg, protected handling |
| B-5 | **Thermal with no airflow** (TP4056/LDO) | 3 | 3 | 🟡9 | Limit charge ≤0.6 A, copper + thermal vias ([05 §9](05_Power_Architecture.md)) |
| B-6 | **~10–15 min runtime** disappoints | 3 | 2 | 🟡6 | Set UX expectation; inherent to coreless thrust |

## 5. Manufacturing Risks
| ID | Risk | L | I | Score | Mitigation |
|----|------|--:|--:|------:|------------|
| MF-1 | **LGA/QFN hidden-joint defects** | 3 | 4 | 🟠12 | X-ray, ENIG, paste/profile control ([11 §9](11_Manufacturing_Guide.md)) |
| MF-2 | **Double-sided second-reflow part drop** | 2 | 3 | 🟡6 | Side ordering, adhesive |
| MF-3 | **ToF aperture contamination** | 3 | 4 | 🟠12 | Clean process, window protection |
| MF-4 | **Thermal-pad voiding** (TP4056) | 3 | 3 | 🟡9 | Via plug, paste windows, X-ray |
| MF-5 | **Off-Robu substitution** breaks AVL rule | 2 | 3 | 🟡6 | Locked Robu-only AVL ([04](04_BOM_Selection.md)); document deviations |
| MF-6 | **Robu stock-out mid-build** | 3 | 4 | 🟠12 | Buy kits up-front; 2nd-source within Robu (e.g., AO3400 alt brand) |

## 6. Schedule Risks
| ID | Risk | L | I | Score | Mitigation |
|----|------|--:|--:|------:|------------|
| S-1 | **5-day design** for custom RF + high-current + high-density + double-sided | 5 | 4 | 🔴20 | Phase-gate; resolve blockers first; realistic re-plan |
| S-2 | **7-day logistics** assumes Robu in-stock + fast PCB/SMT | 4 | 3 | 🟠12 | Pre-order long-lead (module, ToF, IMU); proto fab slot booked |
| S-3 | **2-day testing** too short for full validation ([12](12_Validation_Test_Plan.md)) | 4 | 3 | 🟠12 | Prioritize safety + power + RF gates; defer full DVT |
| S-4 | **Open questions unresolved** stall capture | 4 | 4 | 🟠16 | Get client answers to blocking OQs **now** ([14](14_Design_Readiness_Review.md)) |

## 7. Cost Risks
| ID | Risk | L | I | Score | Mitigation |
|----|------|--:|--:|------:|------------|
| C-1 | **Qty-1 proto cost** high (module+IMU+ToF+gauge dominate) | 3 | 2 | 🟡6 | Accept for proto; volume reduces ([04](04_BOM_Selection.md)) |
| C-2 | **4-layer + ENIG + controlled-Z + stencil** NRE | 3 | 2 | 🟡6 | Necessary for feasibility; budget it |
| C-3 | **Re-spin** if blockers wrong (variant/ToF/current) | 3 | 4 | 🟠12 | Resolve OQs pre-capture; placement mockup first |
| C-4 | **Robu single-source** premium / stock risk | 3 | 3 | 🟡9 | Per project rule; buy ahead |

## 8. Top risks (heat-map summary)
```mermaid
flowchart TB
    subgraph RED[🔴 Critical — resolve before capture]
      A[T-1 Fit on 25x25]
      B[B-1 Battery C-rating]
      C[S-1 5-day schedule]
    end
    subgraph ORANGE[🟠 High — manage actively]
      D[T-2 ESP32 variant]
      E[T-3 ToF bare part]
      F[B-3 Battery connector]
      G[RF-1 Antenna keepout]
      H[S-4 Open questions]
      I[MF-6 Robu stock]
    end
```

## 9. Recommended mitigations (priority actions)
1. **Get client answers** to blocking open questions **[OQ-01, OQ-03, OQ-04, OQ-06, OQ-07]** ([01 §15](01_Project_Requirement_Analysis.md)) — unblocks T-1/T-2/T-3/B-1/B-3.
2. **Placement-only mockup** at full scale to prove T-1 before any routing.
3. **Specify high-C 1S cell + current-rated connector** (B-1/B-3).
4. **Lock ESP32 variant** (-1U vs -1-H4) and ToF form (bare vs breakout).
5. **Pre-order long-lead Robu parts** (module, IMU, ToF, fuel gauge) to de-risk S-2/MF-6.
6. **Re-plan schedule** to a realistic phase-gated timeline (S-1/S-3).
7. **Reserve LDO upsize + protection upsize footprints** as DNP safety nets.

---

### Risk gate
Three 🔴 critical risks (**T-1 fit, B-1 battery, S-1 schedule**) and several 🟠 are **open at pre-capture**. None are fatal *if* the open questions are answered and a placement mockup confirms fit. Consolidated verdict in [14_Design_Readiness_Review.md](14_Design_Readiness_Review.md).
