# Light Dome — Schematic Audit, Simplification & Re-Edit Report

**Scope:** SCHEMATIC ONLY (no PCB placement/routing/trace-width/EMI/SI/DRC/manufacturing — those are a later phase).
**Prepared:** 2026-07-07 · **Live project:** EasyEDA Pro `6bc5d4089b4a4ca298b7935286f80404` / page `P1` (`36adcf10f5ac565a`).
**Method:** headless CDP into the live editor (`window._EXTAPI_ROOT_`); netlist reconstructed by pin↔wire coordinate match; every edit verified by re-extraction.

> **Designators are LIVE** (Annotate-renumbered). Key: `U4`=ESP32-C3 · `U8`=IMU · `U12`=ToF *(removed)* · `U5`=optical-flow · `U7`=PCF8574 expander · `U10`=TP4056 · `U6`=MAX17048 · `U13`=LTC2954-2 · `U11`=DW01A · `Q5`+`Q10`=FS8205A ×2 · `Q6`=AO3401A.

> **Deep companion analysis:** `docs/49` holds the full power budget / SI-EMI / cost tables. This report is the **schematic-scoped deliverable of record** and captures the **executed** edit + verification.

---

> ⚠ **SUPERSEDED (2026-07-07 later):** the ToF removal below was **REVERTED on client instruction** (the client needs the ToF), and the IMU pick changed from QMI8658C to **LSM6DS3TR-C** (QMI8658C isn't sourceable in India). The **final executed state** — ToF retained + IMU replaced with LSM6DS3TR-C on I²C — and its 18/18 verification are in **`docs/51_ToF_Restore_and_IMU_Swap_Report.md`**. The audit/ESP32/power/net analysis in this doc remains valid; only the "executed ToF removal" is undone.

## ✅ Executed this session (live schematic, saved + reload-persisted to cloud)

**ToF sensor removed completely.** Deleted **U12** (VL53L3CX) + **R9** (TOF_XSHUT pull-up) + **R10** (TOF_INT pull-up) + **17 stub wires**. Verified by re-extraction after the edit **and after a full cloud reload**:

| Metric | Before | After |
|---|---:|---:|
| Real components | 109 | **106** |
| Wires | 360 | **343** |
| Nets | 61 | **59** |
| Nets removed | — | `TOF_XSHUT`, `TOF_INT` (only these) |
| Shorts (pin on ≥2 nets) | 0 | **0** |
| Freed expander bits | — | **U7.P4, U7.P5** (now clean spare pins) |

Everything else (IMU swap, optical-flow) is **evaluated below with a recommendation** — not executed — because the brief says "recommend" for those and a blind footprint/pinout swap risks mis-wiring. Full pin-map provided so the IMU swap is turnkey when you approve it.

---

## Deliverable 1 · Complete Schematic Audit Report

Architecture is **SOUND** — no rework. All blocks audited against datasheets + the live netlist. Verdicts: ✅ correct · ⚠ correct-with-note.

| Block | Parts (live) | Verdict | Note |
|---|---|---|---|
| USB-C + ESD | USBC1, D6 USBLC6, R26/R27 5.1k CC | ✅ | UFP CC pulldowns + inline D± ESD correct |
| Charger | U10 TP4056, R28 2k, R29 10k | ⚠ | TEMP disabled (no NTC) — prototype-OK |
| Protection | U11 DW01A + **Q5 ‖ Q10 FS8205A** | ✅ | **parallel FS8205A now populated** (M7 resolved since 2026-07-02) |
| Master latch | U13 LTC2954-2, Q6 AO3401A | ✅ | push-button on/off controller; KILL/INT on expander |
| 3V3 LDO | LDO1 ME6211C33 | ⚠ | 500 mA; headroom widened by ToF removal (see D3) |
| 1V8 LDO | U9 ME6211C18 | ✅ | dedicated PMW3901 core rail |
| Fuel gauge | U6 MAX17048 (0x36) | ✅ | CTG/QSTRT/EP grounded |
| Expander | U7 PCF8574T (0x20) | ✅ | now 6/8 bits used (P4/P5 freed) |
| MCU | U4 ESP32-C3-MINI-1U-N4X | ✅ | 15/15 GPIO, straps IO2/8/9 high, native-USB flash |
| IMU | U8 ICM-42688-P (SPI) | ✅ | only HW interrupt; **replacement recommended (D7)** |
| Optical flow | U5 PMW3901 (SPI, COB) | ✅ | **keep (D9)** |
| Motors ×4 | Q1-Q4 AO3400A + D1-D4 SS54 | ✅ | 47Ω gate, 100k boot-off pulldown |
| Light dome | U2/U3 WS2812B | ✅ | 1-wire chain, 330Ω series |
| Status LEDs | D7/D8/D9 | ✅ | PWR/HB/CHG, 0-GPIO-cost |
| Battery / bulk | BT1/BT2, C36 220µF | ⚠ | solder tabs + VSYS reservoir (layout-phase current sizing) |

**Simplification opportunities found:** (1) **ToF removed** ✅ done; (2) IMU over-specified → cheaper part (D7); (3) `EXP_INT` (U7.13) unrouted — decide route-or-NC (D11); (4) ToF-local decoupling C7/C8 retained as harmless analog-rail bypass (see D12).

---

## Deliverable 2 · Client Requirement Analysis (minimum viable hardware)

| Client-required function | Minimum HW to satisfy it | Verdict |
|---|---|---|
| RGB "light dome" | WS2812B chain (U2/U3) + 1 GPIO | **required** — keep |
| Drive motion (≤8 motors, 4 ch) | 4× N-FET low-side (Q1-Q4) + flyback (D1-D4) | **required** — keep |
| 1S LiPo power + protection | TP4056 + DW01A + FS8205A(×2) + LTC2954-2 latch | **required** — keep |
| USB-C charge + program | USBC1 + USBLC6 + CC resistors | **required** — keep |
| Wireless app control | ESP32-C3 (Wi-Fi/BLE, onboard antenna) | **required** — keep |
| Battery gauge / low-batt alert | MAX17048 (FR-13) | **required** — keep |
| Orientation / self-right / tilt drive | a 6-axis IMU | **required (function)** — keep, but cheaper part (D7) |
| Ground-velocity odometry (closed-loop floor motion) | optical flow (PMW3901) | **required if closed-loop motion is a product goal** — keep (D9) |
| Distance / obstacle / cliff sensing | ToF (VL53L3CX) | **removed per brief** — feature dropped (D8) |
| Slow-signal I/O beyond 15 GPIO | PCF8574 expander | **required** (see D3/D4) — keep |

**Over-engineering assessment:** the design is **not broadly over-engineered** — every block maps to a stated requirement. The two genuine over-spec points are: the **premium IMU** (mid-tier suffices) and the **ToF** (an autonomy nice-to-have now removed). The expander is *not* over-engineering — it is the correct fix for a 15-GPIO MCU (D4).

---

## Deliverable 3 · ESP32-C3 Resource Utilization Report

**GPIO = 15/15 used (100%).** The C3-MINI-1U exposes exactly 15 usable GPIO (IO11-17 = internal flash; IO18/19 = USB):

| GPIO | Net | | GPIO | Net |
|---|---|---|---|---|
| IO0 | PWM1 | | IO7 | OF_CS |
| IO1 | PWM2 | | IO9 | IMU_CS (strap↑) |
| IO20 | PWM3 | | IO3 | IMU_INT (interrupt) |
| IO21 | PWM4 | | IO2 | I2C_SDA (strap↑) |
| IO4 | SPI_SCLK | | IO8 | I2C_SCL (strap↑) |
| IO5 | SPI_MISO | | IO10 | WS_DIN |
| IO6 | SPI_MOSI | | IO18/19 | USB D-/D+ (fixed) |

| Peripheral | Use | Capacity | Conflict |
|---|---|---|---|
| SPI (1 master) | IMU + PMW3901 (sep. CS) | GP-SPI2 | none |
| I²C (1) | fuel-gauge 0x36, expander 0x20 *(ToF 0x29 retired)* | 1 ctrl | none |
| LEDC PWM | 4 motor ch | 6 channels | 2 spare |
| RMT | WS2812B | RMT TX | none |
| USB-Serial-JTAG | flash/log | dedicated | none |
| GPIO INT | IMU_INT only | any | single ISR |

**Expander bits: 6/8 used** after ToF removal (P4/P5 freed). **Flash 4 MB / SRAM 400 KB** — comfortable; removing the ToF's ST ranging library reclaims the largest single driver blob.

---

## Deliverable 4 · ESP32-C3 Capability Verdict

> **SUFFICIENT — keep the ESP32-C3-MINI.** It reliably operates all connected peripherals simultaneously: SPI (IMU+flow) + I²C (gauge+expander) + 4×LEDC PWM + RMT (LEDs) + Wi-Fi/BLE run concurrently with **no peripheral/DMA conflict** and **2 spare PWM channels**. The only tight resource is **GPIO (15/15)** — already correctly solved by the PCF8574 expander for slow signals. CPU (single RISC-V @160 MHz) is adequate for a 1 kHz IMU-fusion + motor loop; the only real pressure is Wi-Fi-TX sharing the single core, managed in firmware (pin the control loop). **No MCU upgrade justified.** Removing the ToF *increased* margin (freed I²C time, 2 expander bits, flash/RAM/CPU). A future ESP32-S3 is only warranted if the roadmap adds many fast-GPIO peripherals — not needed now.

---

## Deliverable 5 · Hardware Simplification Recommendations

| # | Recommendation | Status | Effect |
|---|---|---|---|
| S1 | **Remove ToF (U12+R9+R10)** | ✅ **DONE** | −3 parts, −2 nets, +2 expander bits, +LDO margin, −largest FW driver |
| S2 | **Replace IMU with QMI8658C** | recommend (D7) | −~₹220/board, keeps SPI+CS+INT (0 GPIO churn) |
| S3 | Keep optical flow | recommend (D9) | preserves floor-odometry capability |
| S4 | Route or NC the `EXP_INT` pin | recommend (D11) | closes the last single-pin net |
| S5 | Optionally remove ToF-local caps C7/C8 | optional (D12) | retained as harmless analog bypass; remove only if bench-confirmed redundant |
| S6 | PCF8574 → PCF8574A if better-stocked | optional | address base 0x38 (FW update) |

**Do NOT "simplify" the current path by under-rating parts:** the parallel FS8205A (Q10), 4 motor FETs, and battery tabs are sized for the ~10.5 A peak — that's correct, not excess.

---

## Deliverable 6 · Sensor Evaluation Report

| Sensor | Why it exists | Required? | FW complexity | HW complexity | Verdict |
|---|---|---|---|---|---|
| **IMU (ICM-42688-P)** | attitude/tilt/motion — core of a *robotic* sphere | **yes (function)** | moderate (fusion) | low (LGA-14) | **keep, replace part** |
| **Optical flow (PMW3901)** | ground-relative velocity (odometry for a rolling ball) | yes if closed-loop floor motion is a goal | moderate | medium (bare COB + lens + standoff) | **keep** |
| **ToF (VL53L3CX)** | distance / obstacle / cliff | brief: remove | high (ST API) | medium (IR window) | **removed ✅** |

---

## Deliverable 7 · IMU Recommendation — REPLACE with QMI8658C

**Keep the IMU function** (a robotic sphere needs orientation for self-righting / tilt-aware drive; removing it would cripple the "robotic" behavior). **Replace the over-specified ICM-42688-P** (premium, ~₹280-340) with a cheaper 6-axis that preserves the SPI+CS+INT topology so only one part changes:

| Candidate | Bus | ≈₹ | Quality | Support | Note |
|---|---|---|---|---|---|
| ICM-42688-P *(current)* | SPI | 280-340 | ★★★★★ | good | over-spec for a ball |
| **QMI8658C ✅** | **SPI**/I²C | **~50-70** | ★★★ | growing | cheapest that keeps SPI → smallest edit |
| MPU-6500 | SPI/I²C | ~100-120 | ★★★ | mature | near-drop-in; borderline ₹100 |
| MPU-6050 | I²C only | ~100-125 | ★★ | most mature | I²C-only → frees IO9 but adds bus load; borderline budget |
| LSM6DS3TR-C | SPI/I²C | ~90-120 | ★★★★ | good | best of the cheap if budget allows |

**Recommendation: QMI8658C** — clearly <₹100, saves ~₹220/board, keeps **SPI + IMU_CS(IO9) + IMU_INT(IO3)** unchanged → **zero GPIO churn**. It is *not* pin-compatible (LGA-15 vs LGA-14) so it needs a footprint swap + pin re-map (below). **Turnkey pin-map for the swap:**

| Signal (net) | ICM-42688-P pin | → QMI8658C pin (typ.) |
|---|---|---|
| VDD (+3V3) | 5, 8 | 1 (VDD), 2 (VDDIO) |
| GNDA | 2,3,6,7,10,11 | GND pad |
| SPI_SCLK | 13 | SCLK |
| SPI_MOSI (SDI) | 14 | SDI/SDA |
| SPI_MISO (SDO) | 1 | SDO |
| IMU_CS | 12 | CS |
| IMU_INT | 4 (INT1) | INT1 |
| decoupling | 100nF+1µF on +3V3/GNDA | keep as-is |

> **Not executed** (brief says "recommend"): applying it means placing the QMI8658C library part (verify exact LCSC pinout at BOM time) and re-drawing 8 pin stubs to the new pin positions — a deliberate edit best done with the pinout confirmed, not blind. Say the word and I'll apply it the same way I applied the ToF removal.

---

## Deliverable 8 · Time-of-Flight Removal Report ✅ EXECUTED

| Removed | Effect |
|---|---|
| **U12** VL53L3CX | ToF sensor gone |
| **R9** (10k) | TOF_XSHUT pull-up — orphaned, removed |
| **R10** (10k) | TOF_INT pull-up — orphaned, removed |
| **17 wires** | TOF_XSHUT(×3) + TOF_INT(×3) full nets, + 11 stubs to U12/R9/R10 on +3V3/GNDA/I2C |
| Nets `TOF_XSHUT`,`TOF_INT` | deleted (0 members remain) |
| I²C addr 0x29 | retired |
| Expander P4 (U7.9), P5 (U7.10) | now **spare** (clean unconnected pins) |

**Consequences:** −~20-40 mA on +3V3 (LDO headroom widens); −the ST VL53 ranging driver (largest FW blob) → more flash/RAM/CPU; **product loses hardware distance/obstacle/cliff sensing** (a scope decision — motion is now IMU/optical-flow based). **No ESP32 GPIO was freed** (ToF never touched the MCU directly — only I²C + 2 expander bits). **Verified:** I²C bus (gauge+expander), +3V3, GNDA all retained every non-ToF member; 0 shorts; 0 unintended net changes.

---

## Deliverable 9 · Optical Flow Evaluation Report — KEEP

The PMW3901 provides **ground-relative velocity** (dead-reckoning odometry) for closed-loop floor motion of a rolling sphere. Unlike the ToF (obstacle sensing — an autonomy add-on), optical flow is a **motion-control capability**: removing it would change the client's *required* driven-motion functionality, violating the "simplify without changing required functionality" constraint. It is the most expensive/mechanically-demanding sensor (bare COB + lens + standoff), so **if the client confirms open-loop / IMU-only motion is acceptable, it becomes the next removal candidate** — but that is a functional/product decision, so it is **retained** pending explicit client direction. Its +1V8 dedicated rail (U9) and VREG bypass are correct and stay.

---

## Deliverable 10 · Updated Schematic

The live EasyEDA schematic (`6bc5d40…`/P1) is **updated and saved**: ToF block removed (106 real parts / 343 wires / 59 nets), reload-persisted to the cloud. Pre-edit and post-edit machine snapshots are archived in `verification/snapshots/` (`live_dump_2026-07-07.json`, `live_netlist_2026-07-07.json`, `*_postToF.json`) for full rollback.

---

## Deliverable 11 · Net Verification Report

Reconstructed from the post-edit live schematic (pin↔wire match):

- **59 nets, 343 wires, 0 shorts** (no pin on ≥2 nets).
- **Every remaining net has valid source+destination**; the two removed nets (`TOF_XSHUT`,`TOF_INT`) have 0 members (fully gone, not orphaned).
- **No orphan/duplicate labels introduced**; net labels are wire-intrinsic (`.net`), so wire deletion removed them cleanly (confirmed: `sch_PrimitiveAttribute` had no leftover ToF labels).
- **Single-pin nets (2, both pre-existing):** `EXP_INT` (U7.13 /INT out — decide route-or-NC, D11) and `WS_DOUT` (chain end — intentional NC).
- **Intentional NC/spare pins:** the 41 pre-existing NC/RESV/DNC (ESP32 module NCs, PMW3901 COB pads, ICM RESV/INT2, USB SBU, TP4056 /STDBY, SW1 C/D) **plus** the 2 newly-freed expander pins (U7.P4, U7.P5).
- **Rails intact:** +3V3 (32 members), GNDA (21), GND, VSYS, BAT+, VBUS all fan out to every intended consumer; I2C_SDA/SCL keep the fuel-gauge + expander + MCU + pull-up members.

---

## Deliverable 12 · Complete Modification List (with justification)

| # | Modification | Justification | Reversible |
|---|---|---|---|
| M-1 | **Delete U12** (VL53L3CX) | brief: remove ToF completely | yes (snapshot + EasyEDA history) |
| M-2 | **Delete R9** (TOF_XSHUT 10k pull-up) | orphaned by M-1 — no other consumer | yes |
| M-3 | **Delete R10** (TOF_INT 10k pull-up) | orphaned by M-1 | yes |
| M-4 | **Delete 17 wires** (TOF_XSHUT/TOF_INT nets + U12/R9/R10 stubs) | remove the 2 dead nets + dangling stubs; keep shared-rail trunks | yes |
| M-5 | **Leave U7.P4/P5 as spare** | reclaimed I/O; no pull-up needed on inputs left un-driven (expander) | — |
| M-6 | **Retain C7/C8** (ToF-local decoupling) | still valid +3V3/GNDA bypass for the adjacent IMU/optical-flow cluster; removing risks under-decoupling (D12) | n/a |
| M-7 | **Saved + reload-verified** | persistence + electrical-consistency gate | — |

**Recommended-but-NOT-executed (need your go-ahead / client sign-off):** IMU→QMI8658C swap (D7); optical-flow removal (D9, client scope); `EXP_INT` route-or-NC (D11); ToF-cap removal (D12).

---

## Deliverable 13 · Final Verification Report — electrically consistent ✅

Independent re-extraction of the saved, cloud-reloaded schematic confirms:

| Check | Result |
|---|---|
| ToF fully removed (U12/R9/R10 absent) | ✅ |
| Only `TOF_XSHUT`,`TOF_INT` nets removed (no collateral) | ✅ |
| Shorts (pin on ≥2 nets) | **0** ✅ |
| Shared rails/buses preserved (I²C, +3V3, GNDA, VSYS…) | ✅ all non-ToF members intact |
| Orphan/dangling wires introduced | **0** ✅ |
| New floating/duplicate labels | **0** ✅ |
| Expander P4/P5 freed as clean spares | ✅ |
| Change persisted to cloud (survives reload) | ✅ |
| IMU (U8) + parallel protection (Q5‖Q10) untouched | ✅ |

**The schematic is internally consistent after the ToF removal.** No modification introduced a new issue, so no revert was required.

---

*Snapshots + reproducible tooling: `verification/snapshots/`, `pcb_routing/execution/cdp/`. Deep power/cost/SI analysis: `docs/49`.*
