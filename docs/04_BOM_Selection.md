# 04 — BOM Engineering Study & Final BOM

**Project:** Techcrus "Light Dome" · 7 June 2026 · **Updated 9 June 2026 (client call)** · Robu.in-only sourcing

> **🔄 9 Jun 2026 update:** added **U3b — PMW3901 optical-flow** and **U9 — PCF8574 I²C GPIO expander** (new line items); **BT1 battery → ≤1800 mAh**; **AO3400A channels each sized for 2 motors (≤8 total)**; LED is the **top light dome** (two outputs TBC); ESP32 **-1U-N4X confirmed**. The PCF8574 (U9) was added during net-list design to keep the IMU interrupt-driven within the ESP32-C3 pin budget — see [`net_connection.md`](net_connection.md). Area/feasibility tightened — see §2 sanity check.
**Cross-refs:** [03 Component Research](03_Component_Research.md) · [05 Power](05_Power_Architecture.md) · [08 PCB Plan](08_PCB_Design_Plan.md) · [11 Manufacturing](11_Manufacturing_Guide.md)

> **Cost basis:** INR unit prices are **estimates (est.)** from typical Robu single-unit pricing as of June 2026 and **must be re-confirmed live before PO**. Qty-1 prototype pricing; production qty will be lower. PCB area is *approximate top-view footprint* for the [08](08_PCB_Design_Plan.md)/[09](09_Component_Placement.md) area budget.

---

## 1. Per-Item Engineering Study

### U1 — ESP32-C3-MINI-1U-N4X (MCU + RF)
- **Mfr / PN:** Espressif · ESP32-C3-MINI-1U-N4X *(fallback ESP32-C3-MINI-1-H4)*
- **Function:** Main controller, Wi-Fi+BLE radio, USB-Serial-JTAG.
- **Reason selected:** Spec-mandated; native USB programming (FR-03), Arduino-IDE support, 4 MB flash for OTA, smallest certified C3 module.
- **Alternatives:** ESP32-S3-MINI (rejected: larger/more power), nRF52 (rejected: no Wi-Fi), bare ESP32-C3 QFN (rejected: needs own RF match + crystal + certification).
- **Package / area:** LGA module, ~13.2×16.6 mm = **~219 mm²** (35 % of board!).
- **Power:** RX ~80 mA, TX peak ~0.35 A, modem-sleep mA, deep-sleep ~5 µA.
- **Unit cost:** ~₹260–350 est.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ⚠ -1U not confirmed; -1-H4 [link](https://robu.in/product/espressif-esp32-c3-mini-1-h4-module/).
- **Risk:** **HIGH** (variant procurement).

### U2 — ICM-42688-P (IMU)
- **Mfr / PN:** TDK InvenSense · ICM-42688-P
- **Function:** 6-axis accel+gyro for attitude/motion.
- **Reason selected:** Low noise (best-in-class), SPI low-latency, BOM-mandated, **bare part on Robu**.
- **Alternatives:** MPU6050 (rejected: legacy/NRND, noisy), ICM-42688 *module* (rejected: breakout not reflow), LSM6DSO (not confirmed Robu).
- **Package / area:** LGA-14, 2.5×3 mm = **~7.5 mm²**.
- **Power:** ~0.7 mA active.
- **Unit cost:** ~₹450–650 est.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ [link](https://robu.in/product/icm-42688-p-tdk-invensense/).
- **Risk:** Medium (LGA assembly).

### U3 — VL53L4CD (ToF optical)
- **Mfr / PN:** STMicroelectronics · VL53L4CD
- **Function:** Downward ground-distance / altitude reference (center, facing down).
- **Reason selected:** 1 mm–1.3 m, ±7 mm, integrated VCSEL, I²C; named in spec.
- **Alternatives:** VL53L1X (rejected: larger min range, bigger), VL53L0X (rejected: older/noisier).
- **Package / area:** optical LGA-12, ~2.5×4.4 mm = **~11 mm²** + **aperture keepout**.
- **Power:** ~20 mA avg ranging.
- **Unit cost:** ~₹500–900 est. (breakout dearer).
- **RoHS / lifecycle:** Yes / Active. **Robu:** ⚠ breakout [link](https://robu.in/product/smartelex-distance-sensor-1-3-meter-vl53l4cd/); bare TBC.
- **Risk:** **HIGH** (bare availability + central placement).

### U3b — PMW3901 (Optical-Flow Sensor) — *NEW 9 Jun 2026*
- **Mfr / PN:** PixArt · PMW3901MB-TXQT (or PAA5100JE near-field variant)
- **Function:** Downward **optical-flow** (lateral X/Y motion) for position hold — at the **exact bottom-centre**, facing down (client-named sensor).
- **Reason selected:** Client explicitly requires an "optical flow sensor at the exact centre of the bottom of the PCB"; PMW3901 is the standard nano-drone optical-flow IC. Complements the ToF (altitude) and IMU (attitude).
- **Alternatives:** PAA5100JE (closer range), ADNS mouse sensors (rejected — surface-contact). Bare COB part vs **breakout sub-assembly** (likely, on Robu).
- **Package / area:** optical COB + lens, ~6×6 mm IC but **breakout ≈ 16×21 mm** with lens stack → **plan as a sub-assembly**; reserve **~36 mm² + central aperture + standoff height** if bare, far more if breakout.
- **Power:** ~7–9 mA active @ 3.3 V.
- **Interface:** **SPI** (shares IMU bus, own CS) + MOTION INT.
- **Unit cost:** ~₹400–900 est. (breakout dearer).
- **RoHS / lifecycle:** Yes / Active. **Robu:** ⚠ mostly breakout/"optical flow" modules — **confirm bare part or use breakout**.
- **Risk:** **HIGH** (sourcing + central placement vs ToF + optical height/standoff + pin budget).

### U9 — PCF8574(A) (I²C GPIO Expander) — *NEW (net list, 9 Jun 2026)*
- **Mfr / PN:** NXP/TI · PCF8574T or PCF8574AT
- **Function:** 8-bit I²C GPIO expander hosting the **slow/strap lines** (HOLD latch keep-alive, button-sense, charger STAT, fuel-gauge ALRT, ToF XSHUT/INT, optical-flow MOTION) — frees ESP32-C3 GPIO so the **IMU stays interrupt-driven on SPI** within the 15-pin budget (resolves AF-1, [02 §2](02_System_Architecture.md); see [`net_connection.md`](net_connection.md) §1/§16).
- **Reason selected:** Cheap, ubiquitous, single I²C address pins (A0–A2→GND = 0x20), open-drain I/O with weak pull-ups + /INT; on the existing I²C bus (no extra MCU pins).
- **Alternatives:** PCF8575 (16-bit, if more I/O later), MCP23008 (push-pull, +address). Rejected larger parts for area.
- **Package / area:** TSSOP-16 / SOIC-16 ≈ **~25 mm²**.
- **Power:** ~µA static; from `+3V3`.
- **Unit cost:** ~₹40–90 est.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ (common).
- **Risk:** Low (well-known part); note the **power-latch HOLD now routes through the expander** — RC (R8/C6) must hold VSYS through MCU+I²C boot ([net_connection.md](net_connection.md) §5).

### U4 — TP4056 (Charger)
- **Mfr / PN:** (NanJing Top Power / gen.) · TP4056
- **Function:** 1S LiPo CC/CV linear charger from USB-C 5 V.
- **Reason selected:** 1 A, thermal pad, Rprog-set, cheap, abundant on Robu.
- **Alternatives:** MCP73831 (rejected: 500 mA slow, no pad), BQ24074 (not confirmed Robu).
- **Package / area:** SOP-8 EP, ~5×6 mm = **~30 mm²**.
- **Power dissipation:** ≤~1 W at 1 A worst case → run at 0.5–0.8 A.
- **Unit cost:** ~₹15–30 est.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ [link](https://robu.in/product/tp4056-smd-ic/).
- **Risk:** Medium (thermal).

### U5 — DW01A + FS8205A (Battery Protection)
- **Mfr / PN:** (gen.) DW01A + 8205A dual N-MOSFET
- **Function:** OV/UV/OC/short protection for the bare cell (TP4056 IC has none).
- **Reason selected:** Mandatory LiPo safety; standard pairing, on Robu.
- **Alternatives:** integrated 1-cell protection (BQ297xx — Robu TBC); module (rejected: not reflow).
- **Package / area:** SOT-23-6 + SOT-23-6 = **~12 mm²**.
- **Power:** negligible; 8205A ~6 A path — **marginal vs motor peak (R-02)**.
- **Unit cost:** ~₹10–25 est. pair.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ (common).
- **Risk:** Medium (current rating).

### U6 — MAX17048 (Fuel Gauge)
- **Mfr / PN:** Analog Devices (Maxim) · MAX17048G+T10
- **Function:** Battery % (SoC), low-batt ALRT (<15 %).
- **Reason selected:** ModelGauge — **no sense resistor**, tiny TDFN, I²C; answers spec's "required IC".
- **Alternatives:** STC3115 / MAX17055 (rejected: need sense-R + area), ESP32 ADC (alt: free but low accuracy).
- **Package / area:** TDFN-8 2×2 = **~4 mm²**.
- **Power:** ~23 µA active, ~3 µA hibernate.
- **Unit cost:** ~₹250–400 est.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ [link](https://robu.in/product/max17048gt10-analog-devices-battery-fuel-gauge-li-ion-2-5v-to-4-5v-supply-i2c-interface-tdfn-ep-8/).
- **Risk:** Low–Medium (SoC accuracy under load).

### U7 — ME6211C33M5G-N (3.3 V LDO)
- **Mfr / PN:** Microne · ME6211C33M5G-N
- **Function:** 3.3 V logic rail from VSYS.
- **Reason selected:** **Low dropout (~120 mV)** survives 1S sag; SOT-23-5 with EN.
- **Alternatives:** AMS1117-3.3 (**rejected: ~1.1 V dropout** browns out on LiPo), XC6206 (rejected: 200 mA/0.68 V).
- **Package / area:** SOT-23-5 = **~8 mm²** (+caps).
- **Power:** Iq ~50 µA; 500 mA max (**marginal**, R-06).
- **Unit cost:** ~₹10–20 est.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ [link](https://robu.in/product/me6211c33m5g-n-microne-500ma-fixed-3-3v-positive-electrode-6v-sot-23-5-voltage-regulators-linear-low-drop-out-ldo-regulators-rohs/).
- **Risk:** Medium (current headroom).

### Q1–Q4 — AO3400A (Motor MOSFETs ×4, one per channel)
- **Mfr / PN:** Alpha & Omega (or XBLW) · AO3400A
- **Function:** Low-side PWM switch **per channel** — **each channel may drive up to 2 paralleled motors** (client: 4 drivers, 2 each → ≤8 motors). Size for two motors' current.
- **Reason selected:** Logic-level (Vgs(th)~1.4 V works at 3.3 V), low Rds(on), SOT-23, BOM-mandated; ~5.8 A capability covers 2 motors with copper-pour heatsinking (verify temp; parallel a 2nd FET/channel if hot).
- **Alternatives:** AO3400(XBLW) alt brand (kept as 2nd source), SL6244, DMG-series (Robu TBC).
- **Package / area:** SOT-23 ~8 mm² each → **~32 mm²** total.
- **Power:** ~0.05–0.15 W each at load (verify Rds@Vgs=2.5 V).
- **Unit cost:** ~₹4–10 est. each.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ [link](https://robu.in/product/1-month-warranty-414/).
- **Risk:** Low–Medium (thermal/EMI).

### D1–D4 — SS14 / B5819W (Flyback Schottky ×4)
- **Function:** Clamp motor inductive kickback to VSYS.
- **Reason selected:** Fast, low Vf, rated > motor current; standard.
- **Alternatives:** internal body-diode only (**rejected**: insufficient, EMI/heat).
- **Package / area:** SOD-123/SMA ~6–9 mm² each → **~24–36 mm²**.
- **Unit cost:** ~₹3–8 est. each.
- **RoHS:** Yes / Active. **Robu:** ✅ (common).
- **Risk:** Low.

### J1 — USB-C U262-161N-4BS1735
- **Function:** Charge + USB 2.0 program/serial.
- **Reason selected:** 16P SMD, 3 A, robust, RoHS, Robu-stocked.
- **Alternatives:** TYPE-C-31-M-12 (5 A alt), 6-pin charge-only (rejected: no data).
- **Package / area:** SMD ~9×7 mm = **~63 mm²** (+ edge).
- **Unit cost:** ~₹15–35 est.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ [link](https://robu.in/product/u262-161n-4bs1735-xkb-3a-1-16p-female-40%E2%84%8385%E2%84%83-type-c-smd-usb-connectors-rohs/).
- **Risk:** Low (mechanical).

### SW1 + Q5/Q6 — Soft Power Latch (button + AO3401A + AO3400A)
- **Function:** Press-hold soft ON/OFF + load switch.
- **Reason selected:** Discrete latch reliable, all parts on Robu, ~µA off.
- **Alternatives:** dedicated load-switch IC (Robu availability uncertain).
- **Package / area:** button ~3×4 mm + 2× SOT-23 = **~28 mm²**.
- **Unit cost:** ~₹10–25 est. total.
- **RoHS:** Yes / Active. **Robu:** ✅ AO3401A [link](https://robu.in/product/ao3401a-umwyoutai-semiconductor-co-ltd-30v-4-2a-50m%CF%8910v-1-4w-400mv-1-piece-p-channel-sot-23-mosfets-rohs/).
- **Risk:** Low.

### LED1 — WS2812B (RGB, top light dome)
- **Function:** Status/charge/connection indication **and the illuminated light at the top dome** (no motor at top). Client mentioned **two light outputs** → **qty TBC** ([01 OQ-13](01_Project_Requirement_Analysis.md)); a 1-wire chain scales to either.
- **Reason selected:** Spec-mandated, 1-wire, single GPIO regardless of LED count.
- **Alternatives:** SK6812 (alt: better 3.3 V behavior), plain RGB+3 FETs (rejected: 3 GPIO).
- **Package / area:** 5050 = **~25 mm²**.
- **Power:** ~20–60 mA at full white (drives current budget, [05](05_Power_Architecture.md)).
- **Unit cost:** ~₹8–20 est.
- **RoHS / lifecycle:** Yes / Active. **Robu:** ✅ [tag](https://robu.in/product-tag/ws2812b).
- **Risk:** Medium (under-volt <3.5 V).

### J2 — U.FL-R-SMT(01) + Antenna (only if -1U variant)
- **Function:** RF connector to external 2.4 GHz IPEX antenna.
- **Reason selected:** Spec-mandated extended range; Hirose, 50 Ω, RoHS.
- **Alternatives:** PCB antenna (-1-H4) (alt: lighter, lower gain).
- **Package / area:** ~2.6×2.6 mm = **~7 mm²** + cable/antenna off-board.
- **Unit cost:** connector ~₹40–80; antenna ~₹80–200 est.
- **RoHS:** Yes / Active. **Robu:** ✅ [connector](https://robu.in/product/u-fl-r-smt01-hrshirose-1-male-pin-ipex-board-side-1-25mm-40%E2%84%8390%E2%84%83-6ghz-50%CF%89-2mm-smd-coaxial-connectors-rf-rohs/) · [antenna](https://robu.in/product-category/electronic-components/antenna/2-4ghz-antennas/).
- **Risk:** Medium (weight, tied to MCU variant).

### Passives, headers, battery (grouped)
- **Decoupling/bulk caps (0603):** 100 nF × ~10, 1–10 µF × several, 22 µF bulk on VSYS/3.3 V. ~₹0.5–3 est. each. RoHS/Active/Robu ✅. **0603 per NFR-07.**
- **Resistors (0603):** CC 5.1 kΩ×2, I²C pull-ups 4.7 kΩ×2, gate R 22–47 Ω×4, gate pulldown 100 kΩ×4, Rprog (TP4056), straps, LED. ~₹0.3–1 est. each.
- **Test/expansion header / castellations:** perimeter pads (no/low cost) + optional 1.27 mm header.
- **Battery:** 1S LiPo **up to 1800 mAh** (client brief), **high-C** required (≥6–8C for ~6–10 A motor peaks) + connector (JST-PH 2.0 likely under-rated — prefer solder tabs). Off-board; weight ~25–30 g at 1800 mAh (excl. from <3 g target). **Robu:** LiPo cells ✅ (confirm capacity + C-rating).

---

## 2. Final BOM Table

| Ref | Component | Mfr / PN | Pkg | Qty | Area mm² | Unit ₹ (est.) | RoHS | Lifecycle | Robu | Risk |
|-----|-----------|----------|-----|----:|--------:|------:|:----:|:---------:|:----:|:----:|
| U1 | ESP32-C3-MINI-1U-N4X *(/-1-H4)* | Espressif | LGA module | 1 | 219 | 260–350 | Y | Active | ⚠ | High |
| U2 | ICM-42688-P | TDK | LGA-14 | 1 | 7.5 | 450–650 | Y | Active | ✅ | Med |
| U3 | VL53L4CD (ToF) | ST | opt LGA-12 | 1 | 11 | 500–900 | Y | Active | ⚠ | High |
| U3b | **PMW3901 optical-flow** | PixArt | opt COB/breakout | 1 | 36+ | 400–900 | Y | Active | ⚠ | High |
| U4 | TP4056 | gen. | SOP-8 EP | 1 | 30 | 15–30 | Y | Active | ✅ | Med |
| U5 | DW01A+8205A | gen. | 2×SOT-23-6 | 1 | 12 | 10–25 | Y | Active | ✅ | Med |
| U6 | MAX17048 | ADI | TDFN-8 | 1 | 4 | 250–400 | Y | Active | ✅ | Low-Med |
| U9 | **PCF8574(A) I²C GPIO expander** | NXP/TI | TSSOP/SOIC-16 | 1 | 25 | 40–90 | Y | Active | ✅ | Low |
| U7 | ME6211C33M5G-N | Microne | SOT-23-5 | 1 | 8 | 10–20 | Y | Active | ✅ | Med |
| Q1-Q4 | AO3400A (1/ch, ≤2 motors each) | AOS/XBLW | SOT-23 | 4 | 32 | 4–10 | Y | Active | ✅ | Med |
| D1-D4 | SS14/B5819W | gen. | SOD-123/SMA | 4 | 30 | 3–8 | Y | Active | ✅ | Low |
| J1 | USB-C U262-161N-4BS1735 | XKB | SMD 16P | 1 | 63 | 15–35 | Y | Active | ✅ | Low |
| SW1+Q5/Q6 | Soft latch (btn+AO3401A+AO3400A) | gen./AOS | SMD | 1 | 28 | 10–25 | Y | Active | ✅ | Low |
| LED1 | WS2812B | Worldsemi | 5050 | 1 | 25 | 8–20 | Y | Active | ✅ | Med |
| J2 | U.FL-R-SMT(01) | Hirose | SMD | 1 | 7 | 40–80 | Y | Active | ✅ | Med |
| ANT1 | 2.4 GHz IPEX antenna | gen. | off-board | 1 | — | 80–200 | Y | Active | ✅ | Med |
| C* | Caps 0603 (100n/1µ/10µ/22µ) | gen. | 0603 | ~18 | ~36 | 0.5–3 | Y | Active | ✅ | Low |
| R* | Resistors 0603 | gen. | 0603 | ~16 | ~32 | 0.3–1 | Y | Active | ✅ | Low |
| H1 | Test/expansion (castellations + opt hdr) | gen. | — | 1 | edge | 0–30 | Y | Active | ✅ | Low |
| BT1 | 1S LiPo **≤1800 mAh** high-C + JST/tabs | gen. | off-board | 1 | — | 300–500 | Y | Active | ✅ | High |

**Indicative board-level BOM cost (qty-1, excl. battery & motors):** **≈ ₹2,300–4,200 est.** (now includes U3b optical-flow). Dominated by U1/U2/U3/U3b/U6. Re-confirm all on Robu before PO.

### Area sanity check
On-board active+passive footprint ≈ **~640 mm²** (sum above incl. the new optical-flow sensor **and the PCF8574 expander**, excl. off-board) — **and a breakout optical-flow sub-assembly would add substantially more**. At **25 × 25 mm (625 mm²/side)** the math did **not** close (infeasible, [16 C-1](16_Engineering_Constraints_Verdict.md)); the **prototype is therefore adopted at 32 × 32 mm (~1,024 mm²/side, ~2,048 mm² over two sides)**, which closes it with margin for keepouts and the two centre apertures. **Double-sided 4-layer assembly remains mandatory** (module top / sensors bottom) → see [08](08_PCB_Design_Plan.md)/[09](09_Component_Placement.md). 25 × 25 mm stays the **Rev-B cost-down** target.

---

## 3. Sourcing exceptions / actions
| Item | Action before PO |
|------|------------------|
| U1 ESP32 **-1U** | Client confirms -1U intent — **confirm Robu stock**; -1-H4 fallback only if unobtainable ([01 OQ-04](01_Project_Requirement_Analysis.md)) |
| U3 VL53L4CD bare | Confirm bare reflow part vs breakout sub-assembly ([01 OQ-03](01_Project_Requirement_Analysis.md)) |
| **U3b PMW3901 optical-flow** | **NEW — confirm bare part vs breakout on Robu; resolve two-centre-aperture mechanics** ([01 OQ-03](01_Project_Requirement_Analysis.md)) |
| BT1 LiPo capacity/C | Confirm **≤1800 mAh** cell delivers ~6–10 A motor peak ([01 OQ-06](01_Project_Requirement_Analysis.md)) |
| LED1 WS2812B | Approve part or SK6812 swap for 3.3 V; **confirm light count/zones** ([01 OQ-09](01_Project_Requirement_Analysis.md), [OQ-13](01_Project_Requirement_Analysis.md)) |
| U6 fuel gauge | Client prefers ESP32-ADC/no IC — **confirm keep MAX17048 vs ADC** ([01 OQ-08](01_Project_Requirement_Analysis.md)) |

Carried into the readiness gate: [14_Design_Readiness_Review.md](14_Design_Readiness_Review.md).
