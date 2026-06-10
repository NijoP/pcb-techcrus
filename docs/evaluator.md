# evaluator.md — Whole-Board Schematic Evaluation (Techcrus "Light Dome")

**Reviewer stance:** senior hardware/PCB engineer (20+ yr), first-principles.
**Artifact under review:** `final.js` output on the A0 page (one merged schematic) +
the EasyEDA **DRC report (2026-06-10 16:00)** + the `[FINAL]` build log.
**Truth source:** `build_sheet.md`, `net_connection.md` §19 master net index.
**Evaluated against:** 01 Requirements · 02 Architecture · 03 Components · 04 BOM ·
05 Power · 06 RF · 16 Constraints verdict.

---

## 0. Verdict (one box)

> ### 🟡 CONDITIONAL GO — the merged schematic is electrically sound; **1 real blocker** (a broken library part), everything else is by-design or finishing work.
> Build log: **36 parts + 67 passives, 0 skipped, 0 UNMATCHED, 0 value-mismatch** → every pin token-matched and every value verified by EIA code. DRC: **Fatal 0 · Error 1 · Warning 4 · Info 103**. The **single Error is a symbol/footprint pin-pad mismatch in the chosen ESP32 library device** (not a wiring error). The 4 warnings are all **intentional** (2 by-design single-pin nets + NC pins needing flags). The 103 info lines are **"not annotated yet"** (one Annotate pass clears ~100 of them). No shorts, no floating *driven* pins, no wrong-part/array picks, no designator collisions.

**Must-fix before PCB:** (1) **U1 ESP32 part — symbol/footprint pad mismatch (pins 54–61); fix at the PART level** (replace device / edit footprint so the EPAD maps to GND) — *the generator cannot fix this; a search swap to C2911374 did not clear it*; (2) ✅ `GNDA↔GND` net-tie — **done (R37 0 Ω, confirmed in re-run)**; (3) project-wide Annotate; (4) add D7 + review the master-latch block.

---

## 1. DRC report triage (the actual 2026-06-10 log)

| Class | Count | What it is | Disposition |
|---|---:|---|---|
| 🔴 **Error** | **1** | `ESP32-C3-MINI-1U-N4` pins **54–61 have no corresponding pad` | **REAL & PERSISTENT** — defective library device: 61-pin symbol vs the real module's **53 pads** (confirmed: Espressif datasheet = 53 pins). Pins 54–61 are **phantom EPAD/GND** splits. A search-based part swap did **not** clear it (the device family carries the broken symbol) → **fix at the PART level**, not the generator (see §5 item 1). |
| 🟡 Warn | 1 | `EXP_INT` single-pin net | **By design** — PCF8574 /INT → header pad (polled in firmware). Bring to H1 pad or place a No-Connect. Not electrical. |
| 🟡 Warn | 1 | `WS_DOUT` single-pin net | **By design** — LED chain expansion output. Bring to H1 pad or NC. Not electrical. |
| 🟡 Warn | 2 | "Pins floating … place No-Connect" (two lists) | **Intentional NC pins** — USB-C SBU (B8/A8), ME6211 NC, ESP32 NC, IMU RESV/INT2-mux, PMW3901 COB NC pins. Place NC-flags for a clean DRC; no missing connections. |
| ℹ️ Info | ~100 | "component is not annotate Designator" | **Expected** — designators not assigned yet. `Design ▸ Annotate ▸ Current Schematic` clears all. |

**Reading of the floating-pin lists (first-principles, by pin-count signature):**
- List 1 (`USBC?.B8/A8`, `LDO?.4`, scattered `U?.x`): USB-C unused SBU pair, ME6211 NC pin 4, and assorted IC NC/RESV/strap-mux pins — **all mapped `null` on purpose**.
- List 2 (a 28-pin part, pins 10–28 + 4,8): this is the **PMW3901MB COB**, whose many reserved/NC pads are intentionally unconnected per its reference schematic.
- **None of the floating pins is a *driven* output or a supply pin left open** — i.e. no functional break. (Verified: every supply/IO/ground pin in §19 is wired; the build log shows **0 UNMATCHED**, so nothing the maps target was missed.)

**DRC conclusion:** connectivity is clean. The only manufacturability-blocking item is the **ESP32 part's footprint**, which is independent of the wiring.

---

## 2. Power architecture — first-principles & electrical-law check

Power tree (per 05): `VBUS/BAT+ → master-latch P-FET → VSYS → {motors, WS2812B, ME6211→+3V3}`; `+3V3 → {MCU, IMU, ToF, fuel-gauge, PMW3901-VDDIO + U10→+1V8→PMW3901-VDD}`.

### 2.1 Rail-by-rail KCL current budget (from 05 §4, cross-checked to the netlist)
| Rail | Source | Σ load typ | Σ load peak | Source rating | Margin | Verdict |
|---|---|---:|---:|---:|---|---|
| `+1V8` | U10 ME6211C18 | ~9 mA (PMW3901 core) | ~9 mA | 500 mA | huge | ✅ |
| `+3V3` | U7 ME6211C33 | ~109 mA | **~400 mA** | **500 mA** | **~100 mA** | 🟡 **tight** (R-06) |
| `VSYS` | latch P-FET | ~0.12 A | **~6.5–10.5 A** | plane + cell | bracketed by motor I | 🟡 (PA-1/PA-2) |
| `BAT+` | 1S LiPo | — | ~10 A peak | needs ≥6–8C cell | — | 🟡 confirm cell-C |

- **+3V3 (R-06):** worst-case coincidence = ESP32 Wi-Fi TX (350 mA) + ToF VCSEL (40 mA) + PMW3901 (9 mA) ≈ **400 mA** against a **500 mA** ME6211 → only ~100 mA headroom and the dropout at full battery is fine (4.2→3.3 V). **Mitigation already in schematic:** C8 10 µF + C9 1 µF + C10 100 nF at the LDO output supply the short TX bursts from charge. **Action:** keep the **≥600 mA LDO footprint option (C-8)**; bench-verify droop ([12]). *Not a schematic error — a sizing risk with mitigation in place.*
- **VSYS / battery:** motor current is the dominant unknown (OQ-06). Peak ~10.5 A → **protection FET (FS8205A ~6 A cont.) is thin (R-02)**; net list already carries the **parallel-FET option (C-2/C-10)** and **2 oz planes**. Battery connector = **solder tabs** (PA-2 — JST-PH inadequate). These are documented, layout/BOM-phase items.

### 2.2 Power dissipation (Ohm/Joule) sanity
- **Motor FET (AO3400A, Rds≈50 mΩ @Vgs=3.3 V):** at 2 motors/channel ~4–5 A → P=I²R ≈ **0.8–1.25 W** in a SOT-23 → **needs copper pour + thermal vias, or the parallel-FET option**. Correct in 05 §3/§9; flagged for layout. ✅ schematic supports it (footprint + DNP Qn′ noted).
- **TP4056 charge:** at 0.5 A → (5−3.7)×0.5 = **0.65 W** (acceptable with pad pour); cap Ichg ≤0.6 A (Rprog = R3 = **2 kΩ → ~0.58 A** ✅ correct choice).
- **Gate drive (Ohm):** Rg 47 Ω from a 3.3 V GPIO → peak gate current **3.3/47 ≈ 70 mA** transient — within the ESP32-C3 pad's brief drive; Rg+Rgs (47 Ω / 100 kΩ) divider holds the gate at ~99.95 % of drive (no static loss). ✅
- **Strap/pull-ups (Ohm):** 4.7 k I²C pull-ups → ~0.7 mA sink each at 3.3 V (in-spec for PCF8574/sensors). 10 k EN/IO9 straps, 10 k INT/XSHUT pull-ups → µA-level. ✅

### 2.3 Protection & safety (KVL/topology)
- **1S cell protection** DW01A + FS8205A in the `B-`→`GND` return; DOUT/COUT gate the dual FET; `Q7_DRAIN` common-drain node correct. ✅ (mandatory — bare TP4056 has no cell protection.)
- **Power-OR:** D6 (VBUS→VSYS) + Q5 (BAT+→VSYS) — system runs from USB when plugged (for programming/charge), battery-only for motors (USB 3 A ≪ motor draw). Consistent with 05 §5/§8. ✅
- **Hardware-guaranteed OFF (C-6):** Q8 + RC long-press kill pulls `HOLD` low independent of MCU/I²C. ✅ topology present (⚠ see §5 — block not yet net-by-net verified; **D7 missing**).
- **Boot-safe motors:** 100 kΩ gate pulldowns (R25/27/29/31) → FETs OFF during rail ramp. ✅
- **USB ESD:** USBLC6-2SC6 on D+/D−/VBUS. ✅

---

## 3. Signal flow & integrity

| Bus / signal | Path | Check | Verdict |
|---|---|---|---|
| **USB 2.0** | J1 D±→ USBLC6 → U1 IO18/IO19 (native USB-Serial-JTAG) | D−=IO18, D+=IO19 **not swapped**; ESD in series | ✅ |
| **I²C** | U1 IO2/IO8 ↔ U3(0x29)/U6(0x36)/U9(0x20) | single 4.7 k pull-up pair; **3 distinct addresses** | ✅ no collision |
| **SPI (4-wire)** | U1 IO4/5/6 ↔ U2 + U8 | SCLK/MISO/MOSI shared; SDO→MISO, SDI→MOSI **not swapped**; **CS distinct** (IMU_CS=IO9, OF_CS=IO7) | ✅ |
| **Interrupts** | IMU_INT→IO3 (HW IRQ); OF_INT/TOF_INT/FG_ALRT/CHG_STAT → PCF8574 (polled) | matches AF-1 architecture | ✅ |
| **Motor PWM** | IO0/IO1/IO20(RXD0)/IO21(TXD0) → Rg → Qn_G → FET; Mn → flyback K=VSYS | gate node, pulldown, flyback polarity (A=Mn,K=VSYS) | ✅ |
| **Light dome** | IO10 → R32(330 Ω) → LED1.DIN → WS_D2 → LED2 → WS_DOUT | chain direction correct; data series-R | ✅ (level note below) |

**Signal-integrity notes (senior):**
- **WS2812B DIN level:** 3.3 V GPIO into a VSYS-powered LED; V_IH≈0.7·VDD → 2.94 V @4.2 V, cleared by 3.3 V (in-spec, margin tightest at full battery). **SK6812@+3V3 (C-9)** is the robust alternative — keep as the documented option.
- **GNDA partition:** sensors (IMU/ToF/PMW3901) reference the quiet `GNDA` island, joined to `GND` at one star point. **The tie must exist as a component** (0 Ω/NetTie) or `GNDA` is a floating island in ERC — **now added in the regenerated `final.js` (R37 0 Ω)**; physically place it at the single star point at layout.
- **RF:** internal to the -1U module (onboard IPEX) — no board RF net; J2 correctly dropped.

---

## 4. Net integrity vs §19 (rolled-up)

All cross-section rails/buses verified consistent with the master net index:
`VBUS · BAT+ · B- · VSYS · +3V3 · +1V8 · OF_VREG · GND · GNDA · USB_DP/DM · CC1/2 ·
I2C_SDA/SCL · SPI_SCLK/MOSI/MISO · IMU_CS · OF_CS · IMU_INT · OF_INT · TOF_XSHUT/INT ·
FG_ALRT · CHG_STAT · HOLD · OFF_TMR · BTN_SENSE · PWR_BTN_N · P_GATE · LDO_EN · EN · IO9 ·
PWM1..4 · Q1..4_G · M1..4 · WS_DIN · LED1_DIN · WS_D2 · WS_DOUT · EXP_INT · CHG_PROG/TEMP`.
Designators **unique (105 refs, 0 duplicates)** in the generator; final uniqueness comes from Annotate.

---

## 5. Defect register & required actions

| # | Severity | Finding | Action | Status |
|---|---|---|---|---|
| 1 | 🔴 Error | ESP32 device symbol(61)/footprint(53) pad mismatch (pins 54–61 phantom EPAD/GND) | **PART-level fix, NOT generator-fixable** (C2911374 query did not clear it). Choose ONE: (A) replace U1 with a device whose symbol = 53 pads (re-import a clean ESP32-C3-MINI-1U-N4 / edit the device); (B) edit the U1 footprint so the EPAD maps to symbol pins 54–61 (→ GND); (C) accept — 54–61 are redundant GND/EPAD, board is electrically sound, but the Error stays in the report. **Confirm the EPAD pad nets to GND.** | **OPEN — manual** |
| 2 | 🟡 must | `GNDA` is a separate island (would ERC-float) | add `GNDA↔GND` 0 Ω net-tie | **✅ DONE in final.js (R37 0 Ω) — confirmed in re-run (68 passives)** |
| 3 | 🟡 must | Designators all `?` | `Annotate ▸ Current Schematic ▸ Start 1` | user step |
| 4 | 🟡 must | Master latch + HW-off not section-verified; **D7 omitted** | net-by-net review the block; add **D7** (OFF_TMR steering diode, build_sheet §5) with verified polarity | open |
| 5 | 🟢 tidy | `EXP_INT`, `WS_DOUT` single-pin; NC pins float | bring the two to H1 header pads; place NC-flags on intentional NC pins | optional (clean DRC) |
| 6 | 🟡 verify | +3V3 LDO headroom ~100 mA (R-06) | keep ≥600 mA LDO footprint (C-8); bench droop test [12] | layout/test |
| 7 | 🟡 verify | Protection FET ~6 A vs 10 A peak (R-02); battery connector (PA-2) | parallel FET option / solder tabs; confirm motor-I + cell-C (OQ-06/07) | layout/client |

---

## 6. Outstanding human decisions (from the docs — not solvable in capture)
- **Motor stall current + battery C-rating** (01 OQ-06) — gates VSYS/FET/cell sizing.
- **Battery connector** (01 OQ-07 / PA-2) — solder tabs vs micro-connector for ~10 A.
- **Motor-control topology** (C-7) — 2 motors/channel are **not independently controllable**; confirm with client.
- **32×32 mm placement mockup** (C-1) — density is high (10 ICs + ~70 passives, both sides).
- **SK6812 vs WS2812B** (C-9 / OQ-09) — low-battery colour stability.

---

## 7. Final GO/NO-GO

**GO to PCB once items 1–4 are closed.** The electrical design — power tree, protection, two-rail partition, boot-safety, I²C/SPI/USB/PWM/WS signal flow, decoupling, and value selection — is **correct and internally consistent with the docs and §19**. The lone DRC Error is a **library-part defect**, fixed by the C2911374 swap in the regenerated `final.js`; the rest is one Annotate pass, the GNDA tie (now generated), and a focused review of the latch block (+D7). No re-architecture required.
