# Light Dome — Schematic Validation & Engineering Verdict

**Date:** 2026-07-01 · **Scope:** validate the LIVE EasyEDA schematic (electrical correctness) **before any PCB work** · **Board target:** 40 × 55 mm
**Source of truth:** live EasyEDA Pro project `6bc5d40…` (page P1.Schematic1), extracted via CDP into `verification/` (104 parts, 57 nets, 336 net-bearing wires).
**Method:** live pin→net reconstructed from the schematic's own wire-net data (not from docs), then cross-checked against `docs/net_connection.md §19` and every IC datasheet by a 9-agent review swarm + orchestrator cross-validation.

> ⚠ **Designator drift:** the live schematic was Annotate-renumbered, so live refdes ≠ the docs. All references below use **LIVE** designators; translate via `verification/03_designator_map_live_to_intended.md` (e.g. live U4=ESP32=doc U1; live U10=TP4056=doc U4; live U12=ToF; live Q6=AO3401A P-FET=doc Q5; live Q5=FS8205A=doc Q7).

---

## FINAL VERDICT: 🟡 MINOR SCHEMATIC FIXES REQUIRED — *do NOT start PCB yet*

The architecture is **sound** and the schematic is **~95 % electrically correct net-for-net** — power tree, both regulators, charge + protection chain, master-latch ON path, I²C/SPI buses, the exact 15-GPIO ESP32-C3 map, boot straps, the GNDA star-tie, and the PMW3901 1.8 V rail split are all **verified correct**. **No architectural rework is needed.** There were **2 critical** and **3 high** functionally-blocking defects; **C1 (ToF VSS) is now fixed in the live schematic**, leaving **1 critical + 3 high + mediums** to resolve before PCB layout. Every fix is *localized* (add one connector, add a few passives, wire one net, add a header) — hence "minor" in effort, but "must-fix" in function. See the Rev-B work-order: `verification/06_RevB_Fix_WorkOrder.md`.

**Applied to the live schematic 2026-07-01/02** (see `06_RevB_Fix_WorkOrder.md`): ✅ C1 ToF VSS→GNDA · ✅ C2 battery terminals BT1/BT2 · ✅ M2 220 µF VSYS bulk (C36, placeholder part) · ✅ M5 IMU RESV→GNDA · ✅ **H1+H2 → LTC2954-2 push-button controller (U13) installed** (replaces the broken discrete latch/timer + fixes button-sense; deleted Q7/Q8/OFF_TMR/R18–R25/R19; see `07_PowerController_LTC2954_Design.md`) · ✅ **Status LEDs (doc 44): D7 PWR (+3V3), D8 HB (U7.P7 heartbeat), D9 CHG (U10.6 /STDBY) + R36/R37/R38** (0603). **Both CRITICALs + both power-management HIGHs resolved; status-LED improvement done.** Live board now **108 parts**.

| Severity | Remaining before PCB | Notes |
|---|---|---|
| 🔴 CRITICAL | 0 | resolved (ToF fixed, battery terminals added) |
| 🟠 HIGH | 1 | **H3** FR-17 break-out header (add in UI). *(H1+H2 solved via LTC2954-2 U13.)* |
| 🟡 MEDIUM | 6 | M1 ToF part decision, M3 USB→batt back-charge, M4 SW1 pole-pairing (verify), M6 test points, M7 single-FS8205A, M9 EXP_INT (M8 PWR_FLAG = KiCad-only formality) |
| 🔵 LOW/IMP | — | status LEDs, SK6812, NTC, reverse-batt, TVS, fiducials/silk |

---

## Phase 5 — How the schematic works (verified understanding)

**Power flow.** USB-C `VBUS` (5 V) feeds (a) the **TP4056 linear charger** (U10, ~0.58 A set by R28 2 kΩ) which charges the cell on `BAT+`, and (b) an OR Schottky **D5 (SS14)** onto `VSYS`. The 1S cell sits between **`BAT+`** (cell +) and **`B-`** (raw cell −); its negative returns through the **DW01A (U11) + FS8205A (Q5)** low-side protection FETs, whose protected pack-negative *is* the board **`GND`**. `BAT+` reaches the system rail **`VSYS`** only through the **AO3401A P-FET master load switch (Q6)** (S=BAT+, D=VSYS, G=P_GATE). `VSYS` (battery-voltage, 3.0–4.2 V) powers the **motors, WS2812B LEDs, and the 3.3 V LDO (LDO1, ME6211C33)**. `+3V3` powers all logic/sensors and the **1.8 V LDO (U9, ME6211C18)** whose `+1V8` feeds **only** the PMW3901 core (VDD abs-max 2.1 V). Analog ground `GNDA` (IMU, ToF, PMW3901, 1V8-LDO) ties to `GND` at **one** 0 Ω net-tie (R33).

**Master power latch (ON) — verified.** Press SW1 → `PWR_BTN_N` low → R8 pulls `P_GATE` low → P-FET Q6 turns on → `VSYS` up → MCU boots → sets expander `HOLD` (U7.P0) high → Q7 (N-FET) holds `P_GATE` low → latch holds after release. Default state is safe: R21 100 kΩ holds P_GATE at BAT+ (P-FET off), all motor gates and the latch gate have pulldowns (boot-off).

**Signal flow / comms.** ESP32-C3 (U4) is the master. **I²C** (`I2C_SDA`/`SCL`, 4.7 kΩ pull-ups) carries ToF (U12, 0x29), fuel-gauge (U6, 0x36) and PCF8574 expander (U7, 0x20 via A0/A1/A2=GND). **SPI** (`SPI_SCLK/MOSI/MISO`) is shared by IMU (U8) and optical-flow (U5) with separate CS (IMU_CS/IO9, OF_CS/IO7, both idle-high). The **IMU is the only hardware interrupt** (`IMU_INT`→IO3); all slow lines (HOLD, BTN_SENSE, CHG_STAT, FG_ALRT, TOF_XSHUT, TOF_INT, OF_INT) are on the **PCF8574 expander**, polled over I²C. Four `PWM1..4` GPIOs drive the low-side motor FETs (Q1–Q4) via 47 Ω gate resistors; `WS_DIN` (IO10, 330 Ω series) drives the 2-LED WS2812B chain.

**Boot sequence.** EN RC (R16 10 kΩ↑ + C16) releases reset; straps **IO2/IO8/IO9 are all held high** (I²C pull-ups + IMU_CS idle-high) → normal SPI boot. Flashing is USB-native (IO18/IO19 = D−/D+). *(No exposed EN/IO9 recovery pad — see finding.)*

**Charge path.** VBUS→TP4056→BAT+; charge current via R28; TEMP disabled via R29 (10 kΩ→GND, no NTC); /CHRG status → expander P2. Fuel-gauge MAX17048 senses the cell directly on `BAT+`.

---

## Repository Status (Phase 0)

- **Cleaned.** 36 obsolete PCB-workflow docs + 4 root files (KiCad routing, 4-layer, DRC/manufacturing, migration, Curzor-tool, learning-DBs, `DELIVERY.md`, `LightDome_Review/`) → archived to `docs/_archive_pcb_legacy/` (moved, not deleted). `kicad/ build/ lab/ skills/` were already removed by the user.
- **Kept (active `docs/`, schematic-relevant):** 01 requirements, 02 architecture, 03 component research, 04 BOM, 05 power architecture, 06 RF, 07 schematic plan, 08 PCB design plan, 12 validation, 13 risk, 14 readiness, 16 constraints verdict, `build_sheet.md`, `net_connection.md`, the two schematic explanation/guide reports, 44 status-LED eval, `evaluator.md`.
- **New evidence base:** `verification/` (this report + 5 extracted artifacts) and `docs/datasheets/` (per-IC compliance notes).

## Requirements Coverage

All functional blocks are PRESENT and correctly netted **except** the break-out header (FR-17) and test points (§18), which are absent, and the OFF-path/battery-terminal defects below. No scope-creep parts (the "extra" 1V8 LDO and PCF8574 are both requirement-driven). Full matrix in Agent 1 findings; headline gaps are captured in the fix list.

## Architecture Review — SOUND

Power tree, two-rail split (noisy VSYS / quiet +3V3 / dedicated +1V8), USB-battery OR, both buses with distinct I²C addresses, exact 15-GPIO fit, expander offload of slow lines, and single-interrupt topology all match intent net-for-net. No architectural changes required.

## Datasheet Compliance

17/18 ICs compliant. **One critical deviation: U12 ToF `VSS`(pin 2) on +3V3.** Notes: TP4056 TEMP grounded (NTC disabled — prototype-OK), ICM-42688 RESV pins floating (recommend tie-to-GND), PMW3901 1.8 V/VDDIO split **correct**, MAX17048 CTG/QSTRT/EP all correctly grounded, ESP32 straps correct. Per-IC detail saved in `docs/datasheets/`.

## Netlist Audit

**48/57 nets match `net_connection.md §19` exactly. 0 shorts** (no pin on two nets), **0 duplicate references** (104 unique — the prior D7/U12 paste-duplicates are gone), pin accounting closed (383 = 336 connected + 47 no-wire). Discrepancies are all **missing peripheral members**: OFF_TMR timer parts, battery terminal, break-out header, test points (see fixes). Cap histograms on the split rails (+3V3, GNDA) match intent exactly.

## VSYS Investigation (special task) — implementation CORRECT, two caveats

- **What it is:** the post-latch, unregulated **system power rail** (battery-voltage domain, 3.0–4.2 V on battery; ≈4.5 V on USB via D5). It is the high-current rail (motors + LEDs + 3V3-LDO input), deliberately isolated from the quiet logic rail.
- **Where it originates:** an **OR node** — `Q6.3` (AO3401A P-FET **drain**, source = BAT+, gate = P_GATE) for the battery path, and `D5.1` (SS14 Schottky **cathode**, anode = VBUS) for the USB path.
- **Should it be a PMIC/charger/regulator output?** **No** — correctly a **load-switch/OR output.** Motors need full unregulated cell current (~10 A peak); a series regulator here would be impossible/lossy. This is the right topology.
- **Where it connects (verified present):** LDO1.VIN, U2/U3 WS2812B VDD, D1–D4 flyback cathodes, CN5–CN8 motor high-side terminals, LDO_EN (R32), bulk C1/C2.
- **Is it correct?** Topology yes. **Caveat 1 (MEDIUM):** because D5 ORs USB onto VSYS *downstream* of the P-FET, the P-FET's body diode (anode=VSYS, cathode=BAT+) conducts VSYS→BAT+ whenever VSYS>BAT+ (USB present) → an **uncontrolled back-charge into the cell bypassing the TP4056** (self-limits ~3.85 V; LiPo-safety concern at low SoC). Also means the "off" board still powers up on USB. **Caveat 2 (MEDIUM):** the doc-mandated **220 µF VSYS bulk reservoir is absent** (largest cap = 22 µF) — motor di/dt may brown-out the 3V3 LDO.

## Battery Connector Review (special task) — MISSING (omission, CRITICAL)

`BAT+` (12 members) and `B-` (4 members) carry only ICs/passives — **there is no battery terminal/connector/solder-pad component on either net.** All eight `5017` 1-pin terminals (CN1–CN8) are consumed by the motors. The "solder-tab, not JST" decision (constraint C-2) governs the *connector type*, not whether landing pads exist — solder tabs still need copper pads placed as a schematic part. **Consequence:** the cell cannot be attached; ERC would flag BAT+/B- as sourceless. **`B-` is especially important** — the cell negative must land on `B-` (through the FS8205A protection FETs), *not* GND; improvising it to GND would bypass over-discharge/over-current protection. **Fix:** add a 2-terminal battery component `BT1` (`BT1.1→BAT+`, `BT1.2→B-`), high-current **solder tabs** (≥2.5 mm pads on 2 oz copper, ≥12 A) or a keyed **XT30** (reverse-proof) — **not** JST-PH (~2–3 A, inadequate). Silk polarity `+ / −`.

## DRC / ERC Results

0 real CRITICAL wiring errors from connectivity alone; 0 duplicate refs; single-pin nets = `EXP_INT` (expander /INT not routed — MEDIUM) and `WS_DOUT` (chain end — intentional). Rails fed by FET/diode/connector (VBUS/VSYS/BAT+/B-/GND) need **PWR_FLAG** symbols for a clean KiCad ERC (formality). The 47 no-wire pins are all legitimate NC/RESV/DNC/spare (ESP32 module NCs, ICM RESV+INT2, PMW3901 bare-COB, USB-C SBU, expander P7, TP4056 /STDBY, SW1 C/D) — **except** the ToF VSS mis-wire is a *mis-connection*, not a no-wire.

---

## Consolidated must-fix list (before PCB)

### 🔴 CRITICAL
- **[C1] ✅ FIXED (2026-07-01)** — ToF `U12.2 (VSS)` re-netted from `+3V3` to **`GNDA`** in the live schematic (wire `804ac39c…`); verified: pin 2 now on GNDA with pins 3/4/6/12, VDD/AVDD untouched on +3V3. *Still open: confirm the full VL53L3CX 12-pad map vs the spec'd VL53L4CD (part deviation, see M1).*
- **[C2] Add the battery terminal `BT1`** (`.1→BAT+`, `.2→B-`), high-current solder tabs / XT30, polarity silk. Cell is currently un-attachable; `B-` must route through the protection FETs (not GND).

### 🟠 HIGH
- **[H1] Restore the hardware-OFF timer.** `OFF_TMR` has only C25 (4.7 µF→GND), R20 (100 kΩ→GND), Q8.gate — **no charge source.** Add **R34 1 MΩ (OFF_TMR→VSYS)** + **D7 steering diode (OFF_TMR→PWR_BTN_N)** (and R35 bleed) so a long-press charges the timer and Q8 fires — or adopt a dedicated push-button power-controller IC. Constraint C-6 (guaranteed hardware OFF) is currently **not met**.
- **[H2] Wire `BTN_SENSE` to `PWR_BTN_N`** (via a divider clamped ≤+3V3). Today BTN_SENSE only ties to BAT+ (R19) and expander P1 → the MCU **cannot detect a button press** → no user-commanded soft-off. Combined with H1, the board can presently be turned **off only by removing the battery**. *(This gap exists in `net_connection §19` too — fix the design, not just the capture.)*
- **[H3] Capture the FR-17 break-out header/castellations** (all functional nets) — provides the programming/EN/IO9 recovery access and resolves the dangling `EXP_INT`/`WS_DOUT`. On 40×55, a 1.27 mm castellated edge strip or 1.0 mm SMT pad field.

### 🟡 MEDIUM
- **[M1]** Reconcile ToF part: live **VL53L3CX** vs spec **VL53L4CD** (pin-compatible, different range/firmware) — get client/BOM sign-off + confirm firmware driver.
- **[M2]** Add the **220 µF low-ESR VSYS reservoir** at the motor-FET cluster.
- **[M3]** Mitigate the **USB→battery body-diode back-charge** (reverse-block FET / power-path IC, or remove the post-latch USB OR).
- **[M4]** **Verify SW1 (TS-1187A) pole-pairing** — if pins A(1)&B(2) are internally common, `PWR_BTN_N` is shorted to GND (latch fault). Safer: tie the second pole pair too.
- **[M5]** Tie **ICM-42688 RESV pins (2,3,7,10,11) to GNDA** (datasheet-safe; low functional risk).
- **[M6]** Add **test points** (§18): GND×2, VSYS, +3V3, BAT+, EN, **IO9 boot strap**, USB_DP/DM — or fold into H3.
- **[M7]** Confirm transient-vs-continuous current; populate the **parallel FS8205A** (C-2) if peaks are sustained.
- **[M8]** Add **PWR_FLAG** on VBUS/VSYS/BAT+/B-/GND for clean KiCad ERC.
- **[M9]** Decide `EXP_INT` — route the expander /INT to a spare pin (needs pull-up) or mark NC (polled-only).

### 🔵 LOW / improvements
Status LEDs (D_PWR rail-powered; D_HB via expander P7 = proves I²C+firmware alive; D_CHG via TP4056 /STDBY — all 0-GPIO-cost); SK6812 for low-batt LED color; TP4056 NTC for charge-temp safety; keyed connector for reverse-battery; VSYS TVS; fiducials + polarity silk + DNP marks (parity-safe, layout-time).

> **Parity note:** every electrical addition (C2, H1, H2, H3, M2, M6, LEDs, TVS) adds a refdes/net → **batch them into one "Rev-B bring-up" schematic revision**, then re-annotate → netlist → PCB. Only silk/fiducials/DNP are parity-safe to add later.

---

## What is CONFIRMED CORRECT (do not touch)

Power tree & both LDOs · TP4056 charge path · DW01A+FS8205A protection topology (B-→FETs→GND) · master-latch **ON** path · I²C (3 devices, addresses 0x29/0x36/0x20, pull-ups) · SPI (IMU+optflow, separate idle-high CS) · exact 15-GPIO ESP32-C3 map · boot straps IO2/IO8/IO9 high · PCF8574 with all 7 slow signals · GNDA↔GND single 0 Ω star-tie (R33) · PMW3901 VDD on +1V8 / VDDIO on +3V3 / VREG bypass · motor gate networks (47 Ω + 100 kΩ boot-off) + SS54 flyback · USB-C CC 5.1 kΩ + USBLC6 ESD · no shorts · no duplicate refs · MAX17048 CTG/QSTRT/EP grounded · EN reset RC.

*Evidence: `verification/01`–`05`, `live_netlist.json`, `docs/datasheets/`. Extraction & reconstruction method: `verification/README` (below).*
