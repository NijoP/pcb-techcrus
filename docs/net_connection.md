# Net Connection List — Techcrus "Light Dome"

**Project:** Techcrus "Light Dome" · End-to-end net/wiring list for EasyEDA schematic capture
**Board:** **32 × 32 mm prototype** (expandable to 35; 25 × 25 mm = Rev-B), double-sided 4-layer, **2 oz outer copper** ([08](08_PCB_Design_Plan.md), [16 C-1](16_Engineering_Constraints_Verdict.md))
**Date:** 9 June 2026 · Derived from [`01–14`](01_Project_Requirement_Analysis.md) + the client call/brief/sketch
**Senior-engineer hardening:** this net list bakes in the [doc 16](16_Engineering_Constraints_Verdict.md) resolutions — **hardware-guaranteed OFF (§5, C-6)**, **upsized protection + solder-tab battery + 2 oz planes for the ~10 A path (§4/§5/§14, C-2)**, **per-channel parallel-FET option (§14, C-10)**, **≥600 mA LDO option (§6, C-8)**, **SK6812 light option (§15, C-9)**, **PAA5100 near-field optical-flow option (§12, C-5)**. See the summary in **§21**.
**Method:** **Net-label (flag) style**, exactly like the reference schematic — components are **not** joined by drawn wires; every pin carries a **net name**, and **all pins sharing a net name are one electrical node**. To wire the board in EasyEDA you place each part, drop a **net-label (Place ▸ Net Label / `N`)** on each pin per the tables below, and EasyEDA connects them.

> **How to read every table.** For each part: `Pin → Net`. For each **2-terminal passive** (R, C, diode) the row reads `Part | value | END-A net | END-B net` — i.e. one terminal on END-A, the other on END-B. "End to end" = the two nets a part bridges. Verify each part's **exact pin numbers/package against its Robu datasheet at capture** (global rule, [07](07_Schematic_Design_Plan.md)).

---

## 0. Net Dictionary (master list of nets)

### Power & ground
| Net | Meaning |
|-----|---------|
| `VBUS` | USB-C 5 V input |
| `BAT+` | Protected 1S-LiPo positive (cell + → system); TP4056 BAT, fuel-gauge sense, power-path input |
| `B-` | Raw cell negative (between cell and the protection FETs Q7) |
| `VSYS` | Post-master-latch system rail (3.0–4.2 V) — motors, WS2812B, LDO input |
| `+3V3` | LDO output — all logic + sensors + expander |
| `+1V8` | 1.8 V LDO (U10) output — **PMW3901 VDD only** (abs-max 2.1 V); see §12 |
| `OF_VREG` | PMW3901 internal-regulator output node — bypass caps only (not a rail) |
| `GND` | System ground (single net; analog ref `GNDA` joins here at one point) |
| `GNDA` | Quiet analog/RF ground island → single-point tie to `GND` |

### USB / charge
| Net | Meaning |
|-----|---------|
| `USB_DP`, `USB_DM` | USB 2.0 data (to ESP32 native USB-Serial-JTAG, IO19/IO18) |
| `CC1`, `CC2` | USB-C configuration channels (sink advertise) |
| `CHG_PROG` | TP4056 PROG (sets charge current via Rprog) |
| `CHG_STAT` | TP4056 charge-status (open-drain → expander) |
| `CHG_TEMP` | TP4056 TEMP (NTC or disable) |

### Power-control / master latch
| Net | Meaning |
|-----|---------|
| `PWR_BTN_N` | Tactile button, active-low to `GND` |
| `P_GATE` | Gate of P-FET load switch Q5 |
| `LATCH_N` | Drain of latch N-FET Q6 (pulls `P_GATE` low to keep ON) |
| `HOLD` | MCU-side keep-alive (from expander U9-P0; pulled low by Q8 on hardware kill) |
| `BTN_SENSE` | Button read-back (to expander U9-P1) |
| `OFF_TMR` | Long-press hardware-kill timer node → Q8 gate (§5b) |
| `LDO_EN` | ME6211 enable |

### Buses (ESP32-C3 ↔ sensors)
| Net | Meaning |
|-----|---------|
| `I2C_SDA`, `I2C_SCL` | I²C bus — VL53L4CD ToF + MAX17048 fuel gauge + PCF8574 expander |
| `SPI_SCLK`, `SPI_MOSI`, `SPI_MISO` | Shared SPI bus — IMU + optical-flow |
| `IMU_CS` | SPI chip-select, ICM-42688-P |
| `OF_CS` | SPI chip-select, PMW3901 |
| `IMU_INT` | IMU data-ready interrupt (hardware INT, MCU IO3) |
| `OF_INT` | PMW3901 MOTION (to expander U9-P6; serviced on IMU tick/poll) |
| `TOF_XSHUT` | ToF enable/reset (from expander U9-P4) |
| `TOF_INT` | ToF ranging-ready GPIO1 (to expander U9-P5) |
| `FG_ALRT` | MAX17048 low-SoC alert (to expander U9-P3) |

### Actuation / indication / RF
| Net | Meaning |
|-----|---------|
| `PWM1`…`PWM4` | Motor channel PWM (gate side, from MCU LEDC) |
| `M1`…`M4` | Motor channel nodes (FET drain ↔ motor); each carries **1–2 motors** |
| `WS_DIN` | WS2812B chain data-in (top light dome) |
| `WS_D2` | Data between LED1→LED2 |
| `WS_DOUT` | End of LED chain (unused/expansion) |
| ~~`ANT`~~ | **Removed** — -1U module has no RF pad; antenna via module onboard IPEX (see §10) |
| `EN` | ESP32 reset |
| `IO9` | ESP32 boot strap / IMU_CS (idles high → normal boot) |

---

## 1. ESP32-C3 GPIO Assignment (resolved — exact 15-pin fit)

ESP32-C3-MINI-1U-N4X exposes **15 usable GPIO** (IO18/IO19 fixed to USB). All **fast** signals are on the MCU; all **slow** signals move to the **PCF8574 expander (U9)**. Strapping pins (IO2, IO8, IO9) carry only signals that are **high at boot**.

| MCU pin | Net | Function | Boot-strap note |
|---------|-----|----------|-----------------|
| IO0  | `PWM1` | Motor ch1 PWM | gate has 100 k pulldown → motor off at boot |
| IO1  | `PWM2` | Motor ch2 PWM | " |
| IO20 | `PWM3` | Motor ch3 PWM | (U0RX repurposed; USB is primary) |
| IO21 | `PWM4` | Motor ch4 PWM | (U0TX repurposed) |
| IO4  | `SPI_SCLK` | SPI clock | — |
| IO5  | `SPI_MISO` | SPI data in | — |
| IO6  | `SPI_MOSI` | SPI data out | — |
| IO7  | `OF_CS` | PMW3901 chip-select | idles high |
| IO9  | `IMU_CS` | IMU chip-select | **strap**: CS idles high → normal boot ✓ |
| IO3  | `IMU_INT` | IMU data-ready (**interrupt-driven**) | — |
| IO2  | `I2C_SDA` | I²C data | **strap**: 4.7 k pull-up → high ✓ |
| IO8  | `I2C_SCL` | I²C clock | **strap**: 4.7 k pull-up → high ✓ |
| IO10 | `WS_DIN` | Light-dome data | — |
| IO18 | `USB_DM` | USB D− (fixed) | — |
| IO19 | `USB_DP` | USB D+ (fixed) | — |
| EN   | `EN` | reset (RC + pad) | — |

**Slow lines on PCF8574 (U9):** `HOLD`(P0), `BTN_SENSE`(P1), `CHG_STAT`(P2), `FG_ALRT`(P3), `TOF_XSHUT`(P4), `TOF_INT`(P5), `OF_INT`(P6), spare(P7).

> **Sensing model:** the **IMU is hardware-interrupt-driven** (`IMU_INT`→IO3); the **PMW3901 optical-flow** is read on the IMU tick (or polled) and its `OF_INT` is available on the expander. ToF ranging-ready (`TOF_INT`) and the fuel-gauge alert (`FG_ALRT`) are read on the expander. This realizes finding **AF-1** ([02 §2](02_System_Architecture.md)) with **+1 part (U9)**.

> **⚠ BOM addition:** **U9 = PCF8574(A) I²C GPIO expander** (TSSOP/SOIC, RoHS, Robu-stockable) is a **new line item** vs [04](04_BOM_Selection.md) — add it (≈ ₹40–90 est.) plus a 0.1 µF decoupling cap. Address `A0/A1/A2 = GND` → 0x20.

---

## 2. USB-C Input + ESD (J1, D5)

**J1 — USB-C U262-161N (use 6 functional contacts + shield):**
| J1 pin | Net |
|--------|-----|
| VBUS (×2) | `VBUS` |
| GND (×2) | `GND` |
| D+ (DP1/DP2) | `USB_DP` |
| D− (DN1/DN2) | `USB_DM` |
| CC1 | `CC1` |
| CC2 | `CC2` |
| SHIELD | `GND` (via mounting; optional R/C-to-GND for EMC) |

**D5 — USB ESD TVS array (e.g. USBLC6-2SC6):** I/O1↔`USB_DP`, I/O2↔`USB_DM`, VBUS-clamp↔`VBUS`, GND↔`GND`.

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| R1 | 5.1 kΩ | `CC1` | `GND` | sink advertise (Rd) |
| R2 | 5.1 kΩ | `CC2` | `GND` | sink advertise (Rd) |
| C1 | 10 µF | `VBUS` | `GND` | VBUS bulk |
| C2 | 100 nF | `VBUS` | `GND` | VBUS HF decouple |

---

## 3. Charger — TP4056 (U4) + passives

**U4 — TP4056 (SOP-8):**
| U4 pin | Net |
|--------|-----|
| VCC | `VBUS` |
| CE (chip-enable) | `VBUS` (tie high to enable) |
| BAT | `BAT+` |
| PROG | `CHG_PROG` |
| TEMP | `CHG_TEMP` |
| /CHRG | `CHG_STAT` (→ U9-P2) |
| /STDBY | `GND` via LED or to header (status; optional) |
| GND | `GND` |

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| R3 (Rprog) | 2.0 kΩ | `CHG_PROG` | `GND` | ≈ 0.58 A charge ([05 §8](05_Power_Architecture.md)) |
| R4 | 10 kΩ | `CHG_TEMP` | `GND` | disables temp fault (or NTC to GND for LiPo safety) |
| C3 | 10 µF | `BAT+` | `GND` | BAT bulk |
| C4 | 1 µF | `VBUS` | `GND` | VCC decouple |
| R5 | 1 kΩ | `CHG_STAT` | `+3V3` | /CHRG open-drain pull-up |

---

## 4. Cell Protection — DW01A (U5) + FS8205A (Q7)

Low-side protection: the two N-FETs in **Q7 (FS8205A)** sit in series in the cell-negative path; **U5 (DW01A)** monitors the cell and drives the FET gates.

**U5 — DW01A (functional pins):**
| U5 pin | Net |
|--------|-----|
| VDD (cell sense) | `BAT+` (via R6) |
| GND | `B-` |
| OD (discharge gate) | `Q7_ODG` |
| OC (charge gate) | `Q7_OCG` |
| CS (current sense) | `GND` (pack-negative side, after FETs) |

**Q7 — FS8205A (dual N-FET, common-drain):**
| Q7 pin | Net |
|--------|-----|
| Gate 1 | `Q7_ODG` |
| Gate 2 | `Q7_OCG` |
| Source 1 (V−) | `B-` |
| Source 2 (P−) | `GND` (pack negative → system ground / cell tabs) |
| Drains (tied) | internal |

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| R6 | 100 Ω | `BAT+` | DW01A VDD | DW01A supply isolation |
| C5 | 100 nF | DW01A VDD | `B-` | DW01A decouple |

> **Cell:** BT1+ = `BAT+`, BT1− = cell raw negative tied to Q7 Source-1 (`B-`). The protected pack-negative (Q7 Source-2) is the board `GND`.

> **⚙ Senior note (C-2, ~10 A peak path):** a single **FS8205A is ~6 A continuous** — marginal vs the ~10 A motor peak. **Mitigation:** **parallel two FS8205A (Q7 ‖ Q7b)** sharing the same `Q7_ODG`/`Q7_OCG`/`B-` nets to halve R<sub>DS(on)</sub> and double current, **or** use a higher-current 1S protection front-end. **Battery wired by solder tabs, not JST-PH** ([01 OQ-07](01_Project_Requirement_Analysis.md)). Keep the `B-`→Q7→`GND` loop on **2 oz copper / planes**. Confirm whether the 10 A is transient (then a single 8205A pulse rating may suffice) via [01 OQ-06](01_Project_Requirement_Analysis.md).

---

## 5. Whole-Board Master Latch (Q5, Q6, SW1) — power-path

True master latch: **Q5 (AO3401A P-FET)** gates **all** board loads; the button turns it ON, the MCU `HOLD` (via expander) keeps it ON, a long-press makes the MCU release `HOLD` → board fully off (≈µA), **even with the battery connected** (FR-04, [05 §11](05_Power_Architecture.md)).

**Q5 — AO3401A (P-FET load switch):** Source ↔ `BAT+` (OR'd with `VBUS` via D6) · Drain ↔ `VSYS` · Gate ↔ `P_GATE`.
**Q6 — AO3400A (latch N-FET):** Drain ↔ `LATCH_N`(=`P_GATE`) · Source ↔ `GND` · Gate ↔ `HOLD` (OR with button via R).
**SW1 — tactile button:** pin1 ↔ `PWR_BTN_N` · pin2 ↔ `GND`.
**D6 — Schottky (USB→VSYS OR / reverse-block, optional):** anode ↔ `VBUS`, cathode ↔ `VSYS`.

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| R7 | 100 kΩ | `P_GATE` | `BAT+` | P-FET gate pull-up (default OFF) |
| R8 | 10 kΩ | `PWR_BTN_N` | `P_GATE` | press pulls gate low → turns ON |
| R9 | 100 kΩ | `PWR_BTN_N` | `BAT+` | button pull-up |
| C6 | 1 µF | `P_GATE` | `BAT+` | soft-start + hold-through-boot |
| R10 | 100 kΩ | `HOLD` | `GND` | expander default → defined latch state |
| R11 | 10 kΩ | `HOLD` | Q6 gate | gate series |
| R12 | 47 kΩ | Q6 gate | `GND` | gate pulldown (boot-safe) |
| R13 | 10 kΩ | `BTN_SENSE` | `BAT+` | button-sense pull-up (to expander P1) |

`BTN_SENSE` also taps `PWR_BTN_N` (through R13 network) so the MCU/expander reads presses. `HOLD` (U9-P0) drives Q6 → keeps `P_GATE` low → latch held after the button is released; the RC (R8/C6) holds power through MCU boot.

### 5b. Hardware-guaranteed OFF (C-6 — independent of MCU/I²C)

The master latch must turn the board OFF **even if firmware hangs or the I²C/expander is dead** ([16 C-6](16_Engineering_Constraints_Verdict.md), [13 T-9](13_Project_Risk_Report.md)). A **long-press hardware kill** is added: a button-hold RC drives **Q8** which forces the latch open, overriding `HOLD`.

**Q8 — AO3400A (hardware-kill N-FET):** Gate ↔ `OFF_TMR` · Drain ↔ `HOLD` (= Q6 gate node) · Source ↔ `GND`. When `OFF_TMR` rises past threshold, Q8 pulls `HOLD` low → Q6 off → R7 pulls `P_GATE` to `BAT+` → P-FET off → **VSYS removed** (PCF8574 P0 is quasi-bidirectional/weak-high, so Q8 overrides it).

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| R34 | 1 MΩ | `OFF_TMR` | `VSYS` | long-press charge (≈3–5 s with C32) |
| C32 | 4.7 µF | `OFF_TMR` | `GND` | long-press timer cap |
| R35 | 1 MΩ | `OFF_TMR` | `GND` | bleed → resets timer between presses |
| D7 | small-signal | `OFF_TMR` | `PWR_BTN_N` | gate `OFF_TMR` charging to *button-held* (cathode at OFF_TMR): timer only advances while pressed |
| R36 | 100 kΩ | Q8 gate (`OFF_TMR`) | `GND` | defined-off |

> **⚙ Senior note:** the MCU also sees the long-press on `BTN_SENSE` and performs a **graceful shutdown** (stop motors, save state) *before* the hardware kill fires — Q8 is the **guaranteed backstop**, not the primary path. **Finalise the timer topology/threshold in simulation at capture.** *Cleaner alternative if area allows:* a **dedicated pushbutton power controller** (e.g. MAX16150 / TPS3705-class) gives the same on/off-latch + hardware auto-off in one IC and is the recommended production path.

---

## 6. 3.3 V LDO — ME6211C33M5G-N (U7)

**U7 — ME6211 (SOT-23-5):** VIN ↔ `VSYS` · GND ↔ `GND` · EN ↔ `LDO_EN` · VOUT ↔ `+3V3`.

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| R14 | 100 kΩ | `LDO_EN` | `VSYS` | enable tracks VSYS |
| C7 | 1 µF | `VSYS` | `GND` | LDO input |
| C8 | 10 µF | `+3V3` | `GND` | LDO output bulk (TX bursts) |
| C9 | 1 µF | `+3V3` | `GND` | mid-freq |
| C10 | 100 nF | `+3V3` | `GND` | HF |

> Reserve a footprint to swap to a ≥600 mA low-dropout LDO if bench shows droop (R-06).

---

## 7. Fuel Gauge — MAX17048 (U6)

**U6 — MAX17048 (TDFN-8):** VDD(3) ↔ `BAT+` (single-cell supply, senses cell directly, no sense-R) · CELL(2) ↔ `BAT+` (MAX17048: internally NC — tie is benign / MAX17049 drop-in) · CTG(1) ↔ `GND` (datasheet "Connect to Ground", **not** a no-connect) · GND(4) ↔ `GND` · SDA(8) ↔ `I2C_SDA` · SCL(7) ↔ `I2C_SCL` · ALRT(5) ↔ `FG_ALRT` (→U9-P3) · QSTRT(6) ↔ `GND` · EP ↔ `GND` (datasheet "Connect to GND").

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| C11 | 1 µF | `BAT+` | `GND` | VDD bulk |
| C12 | 100 nF | `BAT+` | `GND` | HF |
| R15 | 10 kΩ | `FG_ALRT` | `+3V3` | open-drain pull-up |

> Reserve a **DNP VBAT→divider→ADC** footprint (R16a/R16b + cap to an MCU ADC pad) for the client's "battery-% via ESP32" option ([01 OQ-08](01_Project_Requirement_Analysis.md)). Default: MAX17048 populated.

---

## 8. I²C Bus pull-ups (shared)

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| R17 | 4.7 kΩ | `I2C_SDA` | `+3V3` | bus pull-up |
| R18 | 4.7 kΩ | `I2C_SCL` | `+3V3` | bus pull-up |

I²C devices (all share `I2C_SDA`/`I2C_SCL`, distinct addresses): **U3 VL53L4CD (0x29)**, **U6 MAX17048 (0x36)**, **U9 PCF8574 (0x20)**.

---

## 9. MCU — ESP32-C3-MINI-1U-N4X (U1)

**U1 power & control:**
| U1 pin | Net |
|--------|-----|
| 3V3 | `+3V3` |
| GND (all) | `GND` |
| EN | `EN` |
| ANT | *none* — RF is internal to the -1U module; no `ANT` pad/net (antenna → module onboard IPEX). See §10. |
| IO18 | `USB_DM` |
| IO19 | `USB_DP` |

**U1 signal pins** — see the GPIO table in §1 (IO0/1/20/21=`PWM1..4`, IO4/5/6=`SPI_SCLK/MISO/MOSI`, IO7=`OF_CS`, IO9=`IMU_CS`, IO3=`IMU_INT`, IO2=`I2C_SDA`, IO8=`I2C_SCL`, IO10=`WS_DIN`).

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| C13 | 10 µF | `+3V3` | `GND` | module bulk |
| C14 | 100 nF | `+3V3` | `GND` | module HF |
| R19 | 10 kΩ | `EN` | `+3V3` | reset pull-up |
| C15 | 100 nF | `EN` | `GND` | reset RC (power-on) |
| R20 | 10 kΩ | `IMU_CS` | `+3V3` | boot-strap pull-up (IO9==IMU_CS node, idles high) |

> Flashing/debug is over **USB native** (no FTDI). `EN` and `IO9` are broken out to the header (§14) with a download test-pad on `IO9` as a fallback.

---

## 10. RF — Antenna (module onboard IPEX) — *no board connector*

🔄 **2026-06-09:** **J2 U.FL DROPPED** (decision confirmed). U1 = **ESP32-C3-MINI-1U-N4X**:
its RF is routed **internally to the module's own onboard IPEX/U.FL connector** — the module
exposes **no RF pad**, so there is **no `ANT` net, no board RF trace, and no `J2`**. The
2.4 GHz antenna plugs directly into U1's onboard IPEX.
*Mechanical only:* keep U1's antenna-connector edge clear; pigtail → off-board 2.4 GHz antenna.

---

## 11. IMU — ICM-42688-P (U2, SPI, interrupt-driven)

**U2 — ICM-42688-P (LGA-14, 4-wire SPI):**
| U2 pin | Net |
|--------|-----|
| VDD | `+3V3` |
| VDDIO | `+3V3` |
| GND | `GNDA` |
| SCLK | `SPI_SCLK` |
| SDI (MOSI) | `SPI_MOSI` |
| SDO (MISO) | `SPI_MISO` |
| CS | `IMU_CS` |
| INT1/INT | `IMU_INT` (→ MCU IO3) |
| INT2/FSYNC/CLKIN | NC — one **multiplexed** pin; INT2 (default, disabled output) / FSYNC / CLKIN all unused → leave NC (GND would short INT2 if firmware enables it) |
| RESV (×5) | DNC (datasheet: do not connect reserved pins) |

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| C16 | 100 nF | `+3V3` (VDD) | `GNDA` | decouple |
| C17 | 1 µF | `+3V3` (VDDIO) | `GNDA` | decouple |

> Mount rigidly near board CoM, axes documented; `GNDA` joins `GND` at the single star point.

---

## 12. Optical-Flow — PMW3901 (U8, SPI, bottom-centre)

🔄 **2026-06-09 POWER REWORK** — bare COB PMW3901MB **VDD abs-max 2.1 V** ⇒ added 1.8 V LDO **U10** (`+1V8`); `VREG` = bypass-only internal-reg output. Datasheet-verified (ref schematic Fig 8).

**U8 — PMW3901MB-TXQT (bare COB, 4-wire SPI), EXACT board-bottom centre, facing down:**
| U8 pin | Net |
|--------|-----|
| VDDIO | `+3V3` (1.8–3.6 V) |
| VDD | `+1V8` (**abs-max 2.1 V — NOT +3V3**) |
| VREG | `OF_VREG` (internal-reg output → bypass caps only, do not load) |
| GND / centre pad (29) | `GNDA` |
| SCLK | `SPI_SCLK` |
| MOSI | `SPI_MOSI` |
| MISO | `SPI_MISO` |
| NCS (CS) | `OF_CS` |
| MOTION | `OF_INT` (→ U9-P6) |
| NRESET | `+3V3` — tied high (deasserted); no spare GPIO drives reset |
| LED_N (20) | NC (ref schematic) |

**U10 — ME6211C18M5G-N (1.8 V LDO):** VIN ↔ `+3V3` · EN ↔ `+3V3` (always on) · VOUT ↔ `+1V8` · GND ↔ `GNDA`.

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| C34 | 1 µF | `+3V3` | `GNDA` | U10 VIN |
| C19 | 1 µF | `+1V8` | `GNDA` | U10 VOUT + VDD bulk |
| C18 | 100 nF | `+1V8` | `GNDA` | VDD decap |
| C35 | 100 nF | `+3V3` | `GNDA` | VDDIO decap |
| C31 | 4.7 µF | `OF_VREG` | `GNDA` | VREG bypass (bulk) |
| C33 | 100 nF | `OF_VREG` | `GNDA` | VREG bypass (HF) |
| R21 | 10 kΩ | `OF_CS` | `+3V3` | CS idle-high |

> Shares the SPI bus with U2 (separate CS). Needs clear downward optical cone + lens standoff (own shell window), [09 §3](09_Component_Placement.md).

> **⚙ Senior note (C-5):** **PMW3901 focuses ~80 mm → ∞.** If the sphere hovers/sits **closer than ~80 mm** to the ground, it will not track — use the **pin-compatible PAA5100JE (near-field, ~15 mm+)** instead (same SPI nets, drop-in). Choose by the *actual* hover height. Optical-flow is **optional-populate** (footprint + SPI + aperture always present); the IMU + ToF carry primary stabilisation if flow is unreliable.

---

## 13. ToF — VL53L4CD (U3, I²C, adjacent to centre)

**U3 — VL53L4CD (optical LGA-12), facing down, immediately adjacent to centre:**
| U3 pin | Net |
|--------|-----|
| AVDD / VDD | `+3V3` |
| GND | `GNDA` |
| SDA | `I2C_SDA` |
| SCL | `I2C_SCL` |
| XSHUT | `TOF_XSHUT` (← U9-P4) |
| GPIO1 (INT) | `TOF_INT` (→ U9-P5) |

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| C20 | 100 nF | `+3V3` | `GNDA` | decouple |
| C21 | 10 µF | `+3V3` | `GNDA` | AVDD bulk (VCSEL) |
| R22 | 10 kΩ | `TOF_XSHUT` | `+3V3` | default-enable (expander overrides) |
| R23 | 10 kΩ | `TOF_INT` | `+3V3` | INT pull-up |

---

## 14. Motor Drivers ×4 (Q1–Q4, D1–D4) + motor headers

Each channel = **one AO3400A low-side N-FET**, gate from `PWMn`, drain = `Mn`, **driving up to 2 motors** (motors wire between `VSYS` and `Mn`). Pattern repeats for n = 1..4.

**Qn — AO3400A:** Gate ↔ `PWMn` (via Rg) · Drain ↔ `Mn` · Source ↔ `GND`.
**Dn — SS54 flyback (5 A, SMC):** Anode ↔ `Mn` · Cathode ↔ `VSYS`. *(🔄 2026-06-10: upsized from SS14 — 1 A undersized for the ~4–5 A/channel sizing.)*
**Motor solder pads (no connector):** `MPnV` ↔ `VSYS`, `MPnM` ↔ `Mn` — motor wires soldered directly (both motors in parallel: `VSYS`→motor→`Mn`). Size pads for wire gauge at layout.

| Part | Value | END-A | END-B | Note (per channel n=1..4) |
|------|-------|-------|-------|------|
| Rg(n) — R24/26/28/30 | 47 Ω | `PWMn` | Qn gate | gate series — 🔄 33→47Ω (GPIO peak ≤33 mA, in-spec) |
| Rgs(n) — R25/27/29/31 | 100 kΩ | Qn gate | `GND` | gate pulldown → **off at boot** |
| C(n) — C22/23/24/25 | 100 nF | `Mn` | `VSYS` | motor-terminal EMI cap |

**Shared motor-rail bulk:**
| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| C26 | 22 µF | `VSYS` | `GND` | bulk at FET cluster (di/dt) |
| C27 | 22 µF | `VSYS` | `GND` | second bulk (split) |

**Per-channel parallel-FET option (C-10, DNP):** add **Qn′ (AO3400A)** in parallel with Qn — same `PWMn`(gate, via its own Rg′), `Mn`(drain), `GND`(source) — to halve R<sub>DS(on)</sub> and heat if a single FET runs hot at the 2-motor peak. Lay out the footprint; populate after thermal test (MOT-5/THM-3).

> Size Qn/Dn/copper for **2 motors** (~4–5 A/channel) on **2 oz copper / VSYS-GND planes + via farms**; if a single AO3400A runs hot, **populate the parallel FET Qn′** ([05 §4](05_Power_Architecture.md)). Low-side = unidirectional (no reverse/brake) and **the 2 motors on a channel are not independently controllable** — confirm the control topology with the client ([16 C-7](16_Engineering_Constraints_Verdict.md), [OQ-05](01_Project_Requirement_Analysis.md)).

---

## 15. Light Dome — WS2812B chain (LED1, LED2)

Client mentioned **two light outputs** → a 2-LED 1-wire chain on a single GPIO (scales to N).

**LED1 — WS2812B:** VDD ↔ `VSYS` · GND ↔ `GND` · DIN ↔ `WS_DIN` · DOUT ↔ `WS_D2`.
**LED2 — WS2812B:** VDD ↔ `VSYS` · GND ↔ `GND` · DIN ↔ `WS_D2` · DOUT ↔ `WS_DOUT`.

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| R32 | 330 Ω | `WS_DIN` | LED1 DIN | data series (idle-low, on IO10) |
| C28 | 100 nF | `VSYS` (LED1) | `GND` | local decouple |
| C29 | 100 nF | `VSYS` (LED2) | `GND` | local decouple |

> Powered from `VSYS` for headroom (R-04, WS2812B Vdd ≥ ~3.5 V). Confirm LED count/zones ([OQ-13](01_Project_Requirement_Analysis.md)); approve SK6812/3.3 V variant if low-batt color matters ([OQ-09](01_Project_Requirement_Analysis.md)).

---

## 16. I²C GPIO Expander — PCF8574 (U9) *(new part)*

**U9 — PCF8574(A):** VDD ↔ `+3V3` · GND ↔ `GND` · SDA ↔ `I2C_SDA` · SCL ↔ `I2C_SCL` · A0/A1/A2 ↔ `GND` (addr 0x20 — **non-A PCF8574T**; PCF8574A would be 0x38) · /INT ↔ `EXP_INT` (header pad, polled; no pull-up per design).
| U9 port | Net | Direction |
|---------|-----|-----------|
| P0 | `HOLD` | out → latch keep-alive |
| P1 | `BTN_SENSE` | in ← button |
| P2 | `CHG_STAT` | in ← TP4056 /CHRG |
| P3 | `FG_ALRT` | in ← MAX17048 ALRT |
| P4 | `TOF_XSHUT` | out → ToF enable |
| P5 | `TOF_INT` | in ← ToF GPIO1 |
| P6 | `OF_INT` | in ← PMW3901 MOTION |
| P7 | spare | — (status/strap/header) |

| Part | Value | END-A | END-B | Note |
|------|-------|-------|-------|------|
| C30 | 100 nF | `+3V3` | `GND` | decouple |

---

## 17. Break-out Headers / Castellations (H1) — FR-17

Expose **every functional net** to perimeter castellations / a fine-pitch header (one pad per net):
`VBUS · VSYS · +3V3 · +1V8 · BAT+ · GND · USB_DP · USB_DM · EN · IO9 · I2C_SDA · I2C_SCL · SPI_SCLK · SPI_MOSI · SPI_MISO · IMU_CS · OF_CS · IMU_INT · WS_DIN · PWM1 · PWM2 · PWM3 · PWM4 · M1 · M2 · M3 · M4 · CHG_STAT · FG_ALRT · TOF_XSHUT · TOF_INT · OF_INT · EXP_INT`.
Each header pad simply carries the matching net label (no components). Scope per [OQ-12](01_Project_Requirement_Analysis.md).

---

## 18. Test Points
Dedicated TPs (net label only): `VBUS`, `VSYS`, `+3V3`, `BAT+`, `B-`, `GND`, `GNDA`, each `Mn`. For bring-up ([12](12_Validation_Test_Plan.md)).

---

## 19. Master Net Index — every pin on each net

> The wiring check: in EasyEDA, after labeling, `Design ▸ Check Nets` should show exactly these members per net.

| Net | All pins on this net |
|-----|----------------------|
| `VBUS` | J1.VBUS×2, U4.VCC, U4.CE, D5.VBUS, D6.A, C1, C2, C4, H1 |
| `BAT+` | Cell+, U4.BAT, U6.VDD, Q5.S, R6, R7, R9, R13, C3, C11, C12, H1 |
| `B-` | Cell−, Q7.S1, U5.GND, C5 |
| `VSYS` | Q5.D, D6.K, U7.VIN, R14, C7, C26, C27, LED1.VDD, LED2.VDD, C28, C29, D1..D4.K, C22..C25(END-B), MP1V..MP4V (motor VSYS pads), H1, TP |
| `+3V3` | U7.VOUT, U1.3V3, U2.VDD/VDDIO, U3.VDD, **U8.VDDIO**, U10.VIN, U10.EN, U6→(no, BAT+), U9.VDD, R5,R15,R17,R18,R19,R20,R21,R22,R23, C8,C9,C10,C13,C14,C16,C17,C20,C21,C34,C35,C30, H1, TP |
| `+1V8` | U10.VOUT, U8.VDD, C18, C19 (PMW3901 core supply, abs-max 2.1 V) |
| `OF_VREG` | U8.VREG, C31, C33 (bypass only — do not load) |
| `GND` | system ground return — J1.GND, U1.GND, U4.GND, U7.GND, U6.GND/CTG/QSTRT/EP, U9.GND, Q1..Q4.S, Q6.S, Q7.S2, SW1.2, R1,R2,R4,R10,R12,Rgs(n), C1,C2,C3,C4,C6(no→BAT+),C7,C8,C9,C10,C13,C14,C15,C26,C27,C28,C29,C30, LED1.GND, LED2.GND, D5.GND, TP |
| `GNDA` | U2.GND, U3.GND, U8.GND(+pad), U10.GND, C16,C17,C18,C19,C20,C21,C31,C33,C34,C35, **R37** → single-point to `GND` via **R37 0Ω net-tie** |
| `USB_DP` | J1.D+×2, D5.IO1, U1.IO19, H1 |
| `USB_DM` | J1.D−×2, D5.IO2, U1.IO18, H1 |
| `CC1`/`CC2` | J1.CC1/CC2, R1/R2 |
| `I2C_SDA` | U1.IO2, U3.SDA, U6.SDA, U9.SDA, R17 |
| `I2C_SCL` | U1.IO8, U3.SCL, U6.SCL, U9.SCL, R18 |
| `SPI_SCLK` | U1.IO4, U2.SCLK, U8.SCLK |
| `SPI_MOSI` | U1.IO6, U2.SDI, U8.MOSI |
| `SPI_MISO` | U1.IO5, U2.SDO, U8.MISO |
| `IMU_CS` | U1.IO9, U2.CS, R20 |
| `OF_CS` | U1.IO7, U8.NCS, R21 |
| `IMU_INT` | U1.IO3, U2.INT1 |
| `OF_INT` | U8.MOTION, U9.P6 |
| `TOF_XSHUT` | U3.XSHUT, U9.P4, R22 |
| `TOF_INT` | U3.GPIO1, U9.P5, R23 |
| `FG_ALRT` | U6.ALRT, U9.P3, R15 |
| `CHG_STAT` | U4./CHRG, U9.P2, R5 |
| `HOLD` | U9.P0, R10, R11, **Q8.D** |
| `OFF_TMR` | **Q8.G, R34, R35, R36, C32, D7** |
| `BTN_SENSE` | U9.P1, R13 |
| `PWR_BTN_N` | SW1.1, R8, R9 |
| `P_GATE`/`LATCH_N` | Q5.G, Q6.D, R7, R8, C6 |
| `LDO_EN` | U7.EN, R14 |
| `EN` | U1.EN, R19, C15, H1 |
| `IO9` | U1.IO9(=IMU_CS), R20, H1 |
| `PWM1..4` | U1.IO0/IO1/IO20/IO21, Rg(n), H1 |
| `Q1_G..Q4_G` | Qn.G, Rg(n).END-B (47Ω from PWMn), Rgs(n).END-A (100k to GND) — gate node, off at boot |
| `M1..4` | Qn.D, Dn.A, C(n).END-A, MPnM (motor Mn pad), H1, TP |
| `WS_DIN` | U1.IO10, R32.END-A |
| `LED1_DIN` | R32.END-B (330Ω series), LED1.DIN |
| `WS_D2` | LED1.DOUT, LED2.DIN |
| `WS_DOUT` | LED2.DOUT (unused/expansion) |
| ~~`ANT`~~ | **Removed** — no RF pad on -1U; antenna → module onboard IPEX (no `J2`) |
| `CHG_PROG` | U4.PROG, R3 |
| `CHG_TEMP` | U4.TEMP, R4 |

---

## 20. Build / capture sequence in EasyEDA
1. Place each part; assign the Robu PNs from [04](04_BOM_Selection.md) (+ U9 PCF8574).
2. Drop **net labels** on every pin per §2–§16 (this is the "wiring").
3. Run **Design ▸ Check Nets / DRC** — confirm each net's membership matches §19.
4. Annotate, then push to PCB; apply placement ([09](09_Component_Placement.md)) and routing ([10](10_Routing_Guide.md)) rules.

> **Pre-capture cross-checks (do these first):** verify every IC's **exact pin numbers/package** on its Robu datasheet (esp. DW01A/FS8205A, TP4056, MAX17048, PMW3901 breakout); confirm **AF-1** GPIO map; confirm **U9 PCF8574** added to the BOM; confirm motor per-channel current ([OQ-06](01_Project_Requirement_Analysis.md)).

---

## 21. Senior-engineer hardening summary (per [doc 16](16_Engineering_Constraints_Verdict.md))

What this net list does *beyond* a naïve schematic, and why:

| Constraint | Hardening baked into the net list | Where |
|-----------|-----------------------------------|-------|
| **C-1 fit** | Board specified at **32 × 32 mm** (2 oz, 4-layer), module top / two centre apertures bottom | header, §14 |
| **C-2 ~10 A path** | **Solder-tab battery** (no JST), **parallel FS8205A** protection option, **2 oz + VSYS/GND planes + via farms**, bulk split (C26/C27) | §4, §5b, §14 |
| **C-3 cell** | High-C 1S cell flagged at the connector; current-path sized for ~10 A | §4, [05](05_Power_Architecture.md) |
| **C-6 OFF** | **Hardware-guaranteed long-press kill (Q8 + RC)** independent of MCU/I²C; dedicated controller noted | **§5b** |
| **C-7 motors** | Each channel = 2 motors **not independent** (flagged), **parallel-FET option** for thermal | §14 |
| **C-8 LDO** | **≥600 mA LDO footprint** reserved; bulk caps for TX bursts | §6 |
| **C-9 light** | **SK6812** (3.3 V-capable) recommended over WS2812B for low-batt color | §15 |
| **C-5 optical-flow** | **PAA5100 near-field** drop-in if hover < 80 mm; optical-flow is optional-populate | §12 |
| **AF-1 pins** | IMU **interrupt-driven on SPI**, PCF8574 expander for slow lines, **exact 15-GPIO fit** | §1, §16 |
| **EMI/RF** | Star `GNDA`→`GND`, motor flyback + 0.1 µF at each `Mn`, gate series R + boot-safe pulldowns, RF internal to -1U module (onboard IPEX) | §11–§14, §10 |

**Still requires a human decision before capture (not solvable in the net list):** the **high-C cell + connector** (C-3), the **motor-control topology** (C-7 — 2/channel vs independent vs braking), and a **32 mm placement mockup** sign-off (C-1 residual). These are the gating items in [14 §9](14_Design_Readiness_Review.md).
