# Light Dome — ToF Restore + IMU Replacement (Rev-C2) — Executed & Verified

**Scope:** SCHEMATIC ONLY. **Date:** 2026-07-07. **Live project:** EasyEDA Pro `6bc5d4089b4a4ca298b7935286f80404` / page `P1`.
**Method:** headless CDP into the live editor (`window._EXTAPI_ROOT_`), using this project's own proven build pattern (`imu.js`/`tof.js`: `lib_Device.getByLcscIds` → `sch_PrimitiveComponent.create` → net-name-stub `sch_PrimitiveWire.create`). Every edit re-extracted + re-verified; final state reloaded from cloud and checked (18/18 PASS).

> This report is the **deliverable of record** for the 2026-07-07 edits. It **supersedes the ToF-removal in `docs/50`** — the ToF removal was **reverted** on client instruction.

---

## 0 · What changed (two client-driven edits, both executed & saved)

| # | Change | Reason | Result |
|---|---|---|---|
| **A** | **ToF removal REVERTED** — U12 (VL53L3CX) + R9 + R10 + 17 wires restored | client needs the ToF | ✅ restored **electrically identical** to before (exact net-map match) |
| **B** | **IMU replaced**: U8 ICM-42688-P (SPI) → **LSM6DS3TR-C (I²C 0x6A)** | ICM over-specified & costly; QMI8658C not sourceable in India | ✅ rewired SPI→I²C per ST datasheet, 0 shorts |

Final live schematic: **109 real components, 61 nets, 358 connected pins, 0 shorts.**

---

## 1 · IMU selection — grounded in Robu.in + LCSC + datasheet (no hallucination)

The earlier QMI8658C recommendation was **withdrawn**: verified that on Robu.in only the **QMI8658A** variant and dev-boards are stocked (the C part is not locally sourceable). A grounded sourcing pass evaluated MPU-6050, MPU-6500, MPU-9250, ICM-20948, LSM6DS3TR-C, BMI160, QMI8658C against Robu availability + LCSC stock + datasheet.

**Key correction:** the "cheap MPU-6050" is a trap — its ₹165 Robu price is for **clone modules**; the genuine assembly-grade chip (**LCSC C24112**) is **$5.78–$11.67 (₹480–970)**, 6–10× over budget, and needs REGOUT/CPOUT charge-pump caps.

### Selected: **LSM6DS3TR-C (STMicroelectronics)**

| Attribute | Value | Source |
|---|---|---|
| LCSC | **C967633**, stock ~161, **$0.99–$1.58 (≈₹82–131)** | lcsc.com/product-detail/C967633.html |
| Indian availability | **bare LGA-14 chip on Robu.in** | robu.in/product/lsm6ds3tr-c-stmicroelectronics |
| Package | LGA-14, 2.5×3 mm (same family as ICM-42688-P → minimal footprint change) | ST DS |
| Bus / addr | **I²C, 0x6A** (SA0→GND) — no collision with 0x20/0x29/0x36 | ST DS DocID030071 |
| Supply | VDD 1.71–3.6 V, VDDIO 1.62 V–VDD → both on **+3V3** | ST DS |
| Support caps | **only 2×100 nF (VDD, VDDIO)** — no charge-pump caps | ST DS §7 |
| Drivers | mature ST / Adafruit `LSM6DS` / SparkFun | — |

**Why it wins:** the only candidate that is *simultaneously* a genuine sub-₹150 (volume sub-₹100) LCSC chip **and** locally stocked on Robu — while being a modern, in-production part with first-class library support and needing no extra charge-pump hardware.

---

## 2 · IMU rewire — exact net map applied (verified pin-by-pin)

LSM6DS3TR-C symbol pin names matched the datasheet exactly (verified from the live placed part):

| Pin | Name | Net (applied) | Datasheet intent |
|---|---|---|---|
| 1 | SDO/SA0 | **GNDA** | I²C address LSB → **0x6A** |
| 2 | SDx | GNDA | aux SDA unused → tie |
| 3 | SCx | GNDA | aux SCL unused → tie |
| 4 | INT1 | **IMU_INT** | data-ready interrupt → MCU IO3 |
| 5 | VDDIO | **+3V3** | I/O supply |
| 6 | GND | GNDA | |
| 7 | GND | GNDA | |
| 8 | VDD | **+3V3** | core supply |
| 9 | INT2 | *floating (NC)* | 2nd interrupt unused |
| 10 | NC | *floating* | |
| 11 | NC | *floating* | |
| 12 | CS | **+3V3** | **force I²C mode** |
| 13 | SCL/SPC | **I2C_SCL** | I²C clock |
| 14 | SDA/SDI | **I2C_SDA** | I²C data |

**Bus migration (SPI → I²C):**
- Removed the IMU's 4 SPI/CS taps (`SPI_SCLK`/`SPI_MOSI`/`SPI_MISO`/`IMU_CS` from U8). **The SPI bus itself is preserved** — it now serves the **PMW3901 optical-flow** sensor only (which stays on SPI, as required).
- `IMU_CS` net now = `{R17 pull-up, U4.IO9}` → **IO9 remains a boot-strap held high** (boot-safe) and is now a free spare GPIO.
- Reused the existing +3V3/GNDA decoupling at the IMU location (VDD & VDDIO both on +3V3). *(Exact 100 nF-within-2 mm placement is a layout-phase item — out of scope here.)*
- `IMU_INT` unchanged (IO3).
- **No new I²C pull-ups** — the IMU joins the board's existing pulled-up I²C bus.

---

## 3 · ToF restore — exact revert (Rev-C reverted)

Recreated from the pre-removal snapshot: **U12 (VL53L3CX, C1864163)** + **R9/R10 (10k, C25804)** + 17 net-stub wires, at the original coordinates. Re-extraction confirmed the restored net map is **identical** to the pre-edit baseline:
- `TOF_XSHUT = {R9.1, U12.5, U7.9(P4)}`, `TOF_INT = {R10.1, U12.7, U7.10(P5)}` — expander P4/P5 reconnected.
- U12 back on +3V3 / GNDA / I2C_SDA / I2C_SCL exactly as before. 0 shorts.

---

## 4 · Final verification (18/18 PASS — reloaded from cloud)

| Check | Result |
|---|---|
| ToF U12 = VL53L3CX present + wired | ✅ |
| ToF pull-ups R9/R10 present; TOF nets restored (3 members each) | ✅ |
| IMU U8 = LSM6DS3TR-C | ✅ |
| IMU on I²C (SDA→I2C_SDA, SCL→I2C_SCL) | ✅ |
| IMU INT1 → IMU_INT (IO3) | ✅ |
| IMU SA0→GNDA (0x6A); CS→+3V3 (I²C mode); VDD/VDDIO→+3V3 | ✅ |
| IMU pins 9/10/11 floating (NC) | ✅ |
| SPI bus preserved for optical-flow; IMU removed from SPI | ✅ |
| IMU_CS = spare held-high strap (boot-safe) | ✅ |
| I²C bus = 4 devices, addresses distinct (0x20/0x29/0x36/0x6A) | ✅ |
| **0 shorts** (no pin on ≥2 nets) | ✅ |
| single-pin nets only pre-existing (EXP_INT, WS_DOUT) | ✅ |
| net count = 61 (unchanged); 0 nets added/removed | ✅ |
| change persisted to cloud (survives reload) | ✅ |

**RESULT: ALL CHECKS PASS. Schematic is electrically consistent. No modification introduced a new issue → no revert required (beyond the client-requested ToF restore).**

---

## 5 · Modification list (with justification)

| # | Modification | Justification | Verified |
|---|---|---|---|
| 1 | Revert ToF removal (re-add U12/R9/R10 + 17 wires) | client requires the ToF sensor | ✅ exact net-map match |
| 2 | Delete U8 ICM-42688-P + its 13 SPI/CS/INT/power stubs | replace over-specified/costly IMU | ✅ |
| 3 | Add LSM6DS3TR-C (C967633) at U8's location, designator U8 | low cost + Robu/India availability + no charge-pump caps | ✅ placed |
| 4 | Wire IMU per ST datasheet on I²C (0x6A), INT1→IMU_INT, CS→+3V3, SA0→GNDA | correct, datasheet-compliant I²C bring-up | ✅ 18/18 |
| 5 | Preserve SPI bus for PMW3901; leave IMU_CS/IO9 as spare strap | optical-flow stays on SPI; boot-safe strap | ✅ |

**Firmware note (for the client):** the IMU driver changes from an ICM-42688 SPI driver to an **LSM6DS3 I²C driver** (mature ST/Adafruit lib), address **0x6A**; the fusion/control layer above is unchanged (same 6-axis data + INT-on-IO3). One free I²C address slot and a freed IO9 strap remain.

**Layout-phase items (out of this schematic-only scope):** place a 100 nF within ~2 mm of the IMU VDD & VDDIO pins; the IMU footprint is LGA-14 (same family) so placement change is minimal.

---

*Snapshots (full rollback chain): `verification/snapshots/live_*_{2026-07-07,postToF,revert,imuswap,FINAL}.json`. Tooling: `pcb_routing/execution/cdp/`.*
