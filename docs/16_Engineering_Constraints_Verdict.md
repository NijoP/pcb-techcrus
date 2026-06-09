# 16 — Engineering Constraints & Verdict

**Project:** Techcrus "Light Dome" · Senior hardware / PCB-design review · 9 June 2026
**Reviewer role:** Senior Hardware Engineer + PCB Design Engineer (independent constraint audit)
**Cross-refs:** [01](01_Project_Requirement_Analysis.md) · [04 BOM](04_BOM_Selection.md) · [05 Power](05_Power_Architecture.md) · [08 PCB](08_PCB_Design_Plan.md) · [09 Placement](09_Component_Placement.md) · [10 Routing](10_Routing_Guide.md) · [13 Risk](13_Project_Risk_Report.md) · [14 Readiness](14_Design_Readiness_Review.md) · [net_connection.md](net_connection.md)

> **Purpose.** A hard, quantified constraint audit of the *whole* package after the 9 Jun client call — separating what the docs already flag from where the package is **too optimistic** — with a single engineering verdict. Constraint IDs **C-1…C-12** map to the existing risk register (§4); severities here **supersede** [13](13_Project_Risk_Report.md) where they differ.

---

## 1. The dominant constraint — area/placement on 25×25 mm

On audit this is **not "tight," it is infeasible at 25×25 mm with the current feature set**, and adding the **PMW3901 optical-flow** sensor + **PCF8574 expander** pushed it past the line.

- ESP32-C3-MINI-1U module = 13.2×16.6 mm = **219 mm² = 35 % of one 625 mm² side**.
- Component-body sum ≈ **640 mm²** ([04 §2](04_BOM_Selection.md)) — *bodies only*. Real dense double-sided placement runs ~**50–60 % area efficiency** once courtyards, the **RF keepout**, **two centre optical apertures**, **USB-C edge + plug overhang**, the **battery connector**, and **routing channels for a 10 A plane + 50 Ω RF + USB diff** are included.
- Effective need ≈ **1,100–1,300 mm² usable**. Two sides = 1,250 mm² gross, dropping to ~**900–1,000 mm² usable** after the module shadow + keepouts + apertures. **The math does not close.**

**Resolution — ADOPTED (9 Jun 2026):** the **prototype is now specified at 32 × 32 mm (≈1,024 mm²/side; ~2,048 mm² over two sides)**, expandable to 35 × 35 mm. This closes the area math with margin and relieves **area, RF keepout, thermal spread, two-aperture spacing, and routing simultaneously** — one fix, four problems. **25 × 25 mm is reframed as the Rev-B cost-down** target after the proto proves the architecture. All docs ([01 NFR-01](01_Project_Requirement_Analysis.md), [08](08_PCB_Design_Plan.md), [09](09_Component_Placement.md), [11](11_Manufacturing_Guide.md)) updated to 32 mm. **C-1 is therefore resolved-by-decision; the only residual is a placement-mockup sign-off + the two-aperture mechanics.**

---

## 2. Constraint register

Severity key: 🔴 Showstopper (blocks capture as scoped) · 🟠 Major (needs a design decision/part change) · 🟡 Moderate (manageable at design).

| ID | Constraint | Sev. | Quantified basis | Resolution | Maps to |
|----|-----------|:----:|------------------|------------|---------|
| **C-1** | **Fit on 25×25 mm** → **RESOLVED: proto adopted at 32 × 32 mm** | 🟢→🟠 | §1 — at 25 mm the area math didn't close; **32 mm closes it**. Residual = 2-aperture mechanics + mockup | **Done** (board = 32 mm); confirm via full-scale placement mockup before routing | T-1, R-01 |
| **C-2** | **Battery peak-current path** | 🔴 | ~10 A peak through **8205A ~6 A rated**; **JST-PH ~2 A**; 10 A on 1 oz ≈ 6 mm trace (impossible) | Upsize protection (parallel/2× 8205A or higher-I 1S protection IC); **solder tabs not JST**; **2 oz outer + VSYS/GND planes + via farms**; confirm transient vs continuous | B-2, B-3, R-02 |
| **C-3** | **High-C 1S 1800 mAh cell** | 🔴 | ~10 A needs ≥6 C; most 1800 mAh 1S cells are 1–2 C; high-C ones are **~35–40 g** (fights "jump" mass) | Confirm a real high-C cell exists; or **drop capacity** to a high-C drone cell (≈850–1100 mAh, 30–50 C) and accept shorter runtime | B-1 |
| **C-4** | **<3 g electronics weight** | 🟠 | Module ~0.7–1 g + **U.FL+cable+ant 0.4–0.8 g** + USB-C ~0.5 g + **optical-flow breakout 1–2 g** + bare 0.8 mm board ~0.6–0.8 g → **>3 g** | **Bare PMW3901 (not breakout)**; minimise U.FL cable; flag the U.FL-vs-flight-mass trade to client; track <3 g as a live budget | M-5 |
| **C-5** | **Optical-flow geometry/suitability** | 🟠 | PMW3901 focus ~**80 mm→∞**; a small sphere may hover closer; two devices can't share the *exact* centre | **PAA5100 (near-field ~15 mm)** if ground distance is short; ToF a few mm off-centre; **two shell windows + lens standoff**; treat optical-flow as validate-only, not primary control | T-3b, M-1, PL-7 |
| **C-6** | **Master latch behind I²C expander** | 🟠 (new) | HOLD via PCF8574 → if I²C hangs you cannot turn OFF; expander default-high self-holds | Add a **hardware-only auto-off** (button directly discharges P-FET gate) so OFF never depends on firmware/I²C; RC holds through boot; watchdog | **T-9 (new)** |
| **C-7** | **Motor control authority** | 🟠 | Single low-side FET = **unidirectional, no brake/reverse**; **2 motors/channel run together** → only 4 independent thrust groups, not 8 | **Confirm with client** ([OQ-05]); H-bridge ⇒ ~4× FET count ⇒ won't fit even at 32 mm → would be a **mechanical/control redesign** | T-7 |
| **C-8** | **LDO headroom (ME6211 500 mA)** | 🟡 | 3.3 V peak ~400 mA (TX+ToF+flow+IMU+expander) → ~100 mA margin | Bulk caps + bursty TX; reserve **≥600 mA LDO** footprint | T-4, R-06 |
| **C-9** | **WS2812B < 3.5 V at low battery** | 🟡 | VSYS sags to 3.0–3.4 V < WS2812B 3.5 V min | **Switch to SK6812** (3.3 V-capable); confirm count ([OQ-13]) | T-5, R-04 |
| **C-10** | **Thermal — no airflow at charge / FET at 2 motors** | 🟡 | TP4056 ~0.65 W @0.5 A; **FET ~1.25 W @5 A/channel** in SOT-23 | Limit charge ≤0.6 A; copper pour + thermal vias; **parallel 2 FETs/channel** or lower-Rds FET | B-5, B-7 |
| **C-11** | **Bare optical parts on Robu** | 🟡 | VL53L4CD + PMW3901 mostly sold as breakouts → height/weight/area | Confirm bare reflow parts; else breakout sub-assemblies (worsens C-1/C-4) | T-3, T-3b |
| **C-12** | **5-day design schedule** | 🔴 | Custom RF + 10 A power + dense double-sided + new sensor + expander | **Replan to phase-gated timeline**; 5 days is not real for this | S-1 |

---

## 3. Priority resolutions — status

1. ✅ **Board grown to 32 × 32 mm** (C-1 cleared by decision; eases C-2/C-5/C-10) — *mockup sign-off pending.*
2. ⏳ **Re-architect the power path for peak current** — solder tabs, 2 oz + planes + via farms, upsized protection FETs, **confirmed high-C cell** (C-2/C-3). *Baked into [net_connection.md](net_connection.md) §3–§5/§14.*
3. ⏳ **Lock the motor-control topology with the client** — unidirectional + 2-per-channel vs braking/independent (C-7). *The unknown that can still invalidate the board.*
4. ⏳ **De-risk the optical-flow** — PMW3901 vs PAA5100 by actual hover height; bare vs breakout; confirm not load-bearing (C-5/C-4/C-11).
5. ✅ **OFF made hardware-guaranteed** — hardware-only auto-off added to the latch so it never depends on I²C/firmware (C-6) — *see [net_connection.md](net_connection.md) §5.*

---

## 4. Constraint → risk-register reconciliation

| This doc | [13](13_Project_Risk_Report.md) risk(s) | Change made in 13 |
|----------|------------------|-------------------|
| C-1 🔴 | T-1 (🔴25) | already 🔴25; resolution note → board growth |
| C-2 🔴 | B-2, B-3, R-02 | severities held; grouped as "peak-current path" |
| C-3 🔴 | B-1 (🔴20) | held; capacity-vs-C trade added |
| C-4 🟠 | M-5 | held |
| C-5 🟠 | T-3b, M-1, PL-7 | held |
| **C-6 🟠** | **T-9 (NEW)** | **added** — latch behind I²C expander |
| C-7 🟠 | T-7 | enhanced — "2/channel not independent" angle |
| C-8 🟡 | T-4 | held |
| C-9 🟡 | T-5 | held |
| C-10 🟡 | B-5, B-7 | held |
| C-11 🟡 | T-3 | held |
| C-12 🔴 | S-1 (🔴20) | held |

---

## 5. Engineering Verdict

> ### 🟡 **CONDITIONAL GO** — board adopted at **32 × 32 mm**; remaining conditions below
>
> **Reasoning.** The architecture is electrically *coherent* and every block has a justified, Robu-sourced part. The previously-blocking **fit (C-1) is now resolved by adopting the 32 × 32 mm prototype**, and **OFF is now hardware-guaranteed (C-6)**. Two **🔴 blocking** items remain before schematic capture: **(C-2/C-3)** the ~10 A peak-current path + a real high-C 1S cell, and **(C-7)** the unconfirmed motor-control topology (which could still force a control/mechanical redesign). Optical-flow de-risk (C-5) and the schedule (C-12) are open but manageable.
>
> **Path to GO:** confirm the **high-C cell + connector**, the **motor topology with the client**, complete a **placement mockup at 32 mm**, and **replan the schedule**. Then capture.
>
> **Confidence: High.** The hard part was never the schematic — it was the **physics of high current + two optical apertures + a module + RF + <3 g on a coin-sized board.** With the board at 32 mm and OFF hardware-safe, this is a very achievable nano-drone-class board; the last real gate is the **battery/current path and the motor-control answer.**

**Single most important next step:** a **full-scale placement mockup at ~32 mm** (½ day) — it proves or kills C-1 immediately and sizes the board *before* any net is drawn.

---

*Feeds the consolidated gate in [14_Design_Readiness_Review.md](14_Design_Readiness_Review.md). No schematic/PCB files generated — pre-capture review per project rules.*
