# Techcrus "Light Dome" — Hardware Design Package

Pre-schematic engineering study for a compact, battery-powered, IMU + ToF-stabilized,
BLE/Wi-Fi illuminated sphere (nano-drone-class flight-controller PCB).

**Client:** Techcrus Labs Enterprises Pvt Ltd · **Source spec:** `Prototype PCB Requirement.pdf` (3 June 2026)
**Also incorporates (9 June 2026):** client call → [`detials/transcription.md`](detials/transcription.md) / [`detials/transcription_roadout.md`](detials/transcription_roadout.md), WhatsApp brief, hand sketch.
**Status:** Pre-schematic Design Readiness Review — **🟡 CONDITIONAL GO** · **prototype board adopted at 32 × 32 mm** (25 × 25 mm = Rev-B); remaining blockers = peak-current path + high-C cell, motor-control topology, schedule (see [doc 16](docs/16_Engineering_Constraints_Verdict.md) & [doc 14](docs/14_Design_Readiness_Review.md)) · **updated 9 June 2026**

> ⚠ **No schematic, PCB, EasyEDA, KiCad, or Altium files are in this package** — by design. This is the *engineering analysis and design-preparation* package that precedes schematic capture.

## Ground rules baked into this package
- **All electronic components sourced from Robu.in only** (LCSC/Mouser/Digikey/Arrow/Farnell prohibited). PCB fab & SMT are services, not Robu items.
- Every part is RoHS + active + production-suitable, with **why-selected / why-alternatives-rejected / tradeoffs / cost / PCB / thermal / manufacturing** impact documented.
- Robu links/availability verified by web search on 7 June 2026; **prices are estimates — re-confirm live before PO**.

## Key engineering calls (resolved contradictions + 9 Jun client call)
- **IMU = ICM-42688-P** (BOM-authoritative; "MPU6050" in prose treated as stale).
- **Optical sensing = PMW3901 optical-flow** (exact board-bottom centre, facing down) **+ VL53L4CD ToF** (adjacent, ground distance) — *client named "optical flow"; ToF retained for altitude (updated 9 Jun)*.
- **Battery % IC = MAX17048** fuel gauge (retained; client preferred ESP32-ADC — pending sign-off).
- **LDO = ME6211** low-dropout (AMS1117 rejected — browns out on 1S LiPo).
- **Charger = TP4056** + external **DW01A/8205A** protection (bare IC has none).
- **Motors = 4× AO3400A** low-side, unidirectional, **1 FET per channel, each driving up to 2 motors (≤8 total)** + flyback.
- **Battery = 1S LiPo ≤1800 mAh** high-C (was 1200; client brief).
- **MCU = ESP32-C3-MINI-1U-N4X** (U.FL) — **client-confirmed intent**; Robu stock to confirm.
- **Power button = true whole-board master latch** — cuts the PCB even with the battery connected.

## 9 June 2026 client-call update
The client call/brief/sketch **confirmed** the purpose (hover/"jumping" sphere), the **ESP32-C3-MINI-1U-N4X**, and a **true whole-board power latch**; and **added/changed**: a **PMW3901 optical-flow** sensor at the exact centre (alongside the ToF), **1800 mAh** battery, **2 motors per channel**, an **illuminated top light dome**, and **prototype size relief**. Every doc carries a `🔄 9 Jun 2026` banner; the consolidated list is in [doc 01 §16](docs/01_Project_Requirement_Analysis.md).

A full **end-to-end net-connection list** for EasyEDA capture is now in [`docs/net_connection.md`](docs/net_connection.md) (net-label style, every pin → net, all passives end-to-end). To keep the **IMU interrupt-driven** within the ESP32-C3's 15-GPIO budget, the net list adds one part — a **PCF8574 I²C GPIO expander (U9)** — folded into [doc 04](docs/04_BOM_Selection.md) and the [doc 02](docs/02_System_Architecture.md) AF-1 finding.

## Top open risks (see [doc 13](docs/13_Project_Risk_Report.md) · full audit [doc 16](docs/16_Engineering_Constraints_Verdict.md))
✅ Fit — **resolved (board = 32 × 32 mm)** · ✅ OFF hardware-guaranteed · 🔴 Peak-current path (8205A/JST/planes) + high-C cell · 🔴 5-day schedule · 🟠 Motor control authority (2/channel ≠ independent) · 🟠 optical-flow + ToF sourcing/geometry.

## Documents
| # | Phase | Doc |
|---|-------|-----|
| 01 | Requirement Analysis | [docs/01_Project_Requirement_Analysis.md](docs/01_Project_Requirement_Analysis.md) |
| 02 | System Architecture | [docs/02_System_Architecture.md](docs/02_System_Architecture.md) |
| 03 | Component Research | [docs/03_Component_Research.md](docs/03_Component_Research.md) |
| 04 | BOM Selection | [docs/04_BOM_Selection.md](docs/04_BOM_Selection.md) |
| 05 | Power Architecture | [docs/05_Power_Architecture.md](docs/05_Power_Architecture.md) |
| 06 | RF Design Guide | [docs/06_RF_Design_Guide.md](docs/06_RF_Design_Guide.md) |
| 07 | Schematic Design Plan | [docs/07_Schematic_Design_Plan.md](docs/07_Schematic_Design_Plan.md) |
| 08 | PCB Design Plan | [docs/08_PCB_Design_Plan.md](docs/08_PCB_Design_Plan.md) |
| 09 | Component Placement | [docs/09_Component_Placement.md](docs/09_Component_Placement.md) |
| 10 | Routing Guide | [docs/10_Routing_Guide.md](docs/10_Routing_Guide.md) |
| 11 | Manufacturing Guide | [docs/11_Manufacturing_Guide.md](docs/11_Manufacturing_Guide.md) |
| 12 | Validation Test Plan | [docs/12_Validation_Test_Plan.md](docs/12_Validation_Test_Plan.md) |
| 13 | Project Risk Report | [docs/13_Project_Risk_Report.md](docs/13_Project_Risk_Report.md) |
| 14 | Design Readiness Review | [docs/14_Design_Readiness_Review.md](docs/14_Design_Readiness_Review.md) |
| 15 | **Net Connection List** (EasyEDA net-label wiring, end-to-end) | [docs/net_connection.md](docs/net_connection.md) |
| 16 | **Engineering Constraints & Verdict** (senior HW/PCB audit) | [docs/16_Engineering_Constraints_Verdict.md](docs/16_Engineering_Constraints_Verdict.md) |
| — | **Schematic Build Sheet** (place-and-wire checklist for EasyEDA Pro) | [docs/build_sheet.md](docs/build_sheet.md) |

Diagrams are rendered with Mermaid (viewable directly on GitHub).

---
*Prepared as a principal-hardware-architect pre-release design review. All rights reserved — Techcrus Labs Enterprises Pvt Ltd.*
