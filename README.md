# Techcrus "Light Dome" — Hardware Design Package

Pre-schematic engineering study for a compact, battery-powered, IMU + ToF-stabilized,
BLE/Wi-Fi illuminated sphere (nano-drone-class flight-controller PCB).

**Client:** Techcrus Labs Enterprises Pvt Ltd · **Source spec:** `Prototype PCB Requirement.pdf` (3 June 2026)
**Status:** Pre-schematic Design Readiness Review — **🟡 Conditional GO** (see [doc 14](docs/14_Design_Readiness_Review.md))

> ⚠ **No schematic, PCB, EasyEDA, KiCad, or Altium files are in this package** — by design. This is the *engineering analysis and design-preparation* package that precedes schematic capture.

## Ground rules baked into this package
- **All electronic components sourced from Robu.in only** (LCSC/Mouser/Digikey/Arrow/Farnell prohibited). PCB fab & SMT are services, not Robu items.
- Every part is RoHS + active + production-suitable, with **why-selected / why-alternatives-rejected / tradeoffs / cost / PCB / thermal / manufacturing** impact documented.
- Robu links/availability verified by web search on 7 June 2026; **prices are estimates — re-confirm live before PO**.

## Key engineering calls (resolved contradictions)
- **IMU = ICM-42688-P** (BOM-authoritative; "MPU6050" in prose treated as stale).
- **Optical sensor = VL53L4CD** ToF, mounted at exact board center facing down.
- **Battery % IC = MAX17048** fuel gauge (no sense resistor).
- **LDO = ME6211** low-dropout (AMS1117 rejected — browns out on 1S LiPo).
- **Charger = TP4056** + external **DW01A/8205A** protection (bare IC has none).
- **Motors = 4× AO3400A** low-side, unidirectional, 1 FET/motor + flyback.

## Top open risks (see [doc 13](docs/13_Project_Risk_Report.md))
🔴 Fit on 25×25 mm · 🔴 Battery high-current (C-rating) · 🔴 5-day schedule.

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

Diagrams are rendered with Mermaid (viewable directly on GitHub).

---
*Prepared as a principal-hardware-architect pre-release design review. All rights reserved — Techcrus Labs Enterprises Pvt Ltd.*
