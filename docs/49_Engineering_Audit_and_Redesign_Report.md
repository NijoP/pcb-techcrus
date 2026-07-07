# Light Dome — Engineering Audit & Redesign Report (Rev‑C proposal)

**Prepared by:** Senior HW/PCB engineering review · **Date:** 2026‑07‑07
**Board under review:** Techcrus "Light Dome" — BB‑8‑style illuminated robotic sphere controller
**Live source of truth:** EasyEDA Pro project `6bc5d4089b4a4ca298b7935286f80404`, page `P1.Schematic1`
**Design snapshot:** **40 × 55 mm, 4‑layer, 108 parts, 61 nets** (extracted headlessly into `verification/` on 2026‑07‑01/02; nets unchanged since — routing does not alter the schematic).

> ⚠ **Designators.** The live board was Annotate‑renumbered, so **live refdes ≠ the older docs**. This report uses **LIVE** designators (what you see in EasyEDA) and gives the doc alias in brackets where useful. Full map: `verification/03_designator_map_live_to_intended.md`.
> Key aliases: `U4`=ESP32‑C3 · `U8`=IMU · `U12`=ToF · `U5`=optical‑flow · `U7`=PCF8574 expander · `U10`=TP4056 · `U6`=MAX17048 · `U13`=LTC2954‑2 latch · `U11`=DW01A · `Q5`=FS8205A · `Q6`=AO3401A P‑FET.

---

## 0 · Read this first — project‑state caveat (affects what can be executed today)

This board is **not** a fresh schematic. It is at the **routing‑execution frontier** of a client production track:

- Placement is **FROZEN and client‑approved** (108 parts, engineered 10‑zone floorplan, hand‑solder spacing ≥0.49 mm, full 108‑refdes silk) — `docs/46`, `pcb_routing/baseline/`.
- A complete **rev‑B routing plan** exists (9 net classes, 9‑phase route sequence, IPC‑2221 trace‑width table, all 20 review findings closed) — `docs/47`.
- The schematic itself was independently **verified ~95 % electrically correct** net‑for‑net, with a Rev‑B fix pass already applied — `verification/00`.

**Consequence for the two headline requests in the brief:**

| Request | Nature | Downstream cost if executed |
|---|---|---|
| **Remove the ToF sensor (U12)** | destructive | deletes a placed part + its passives → **breaks the frozen placement**, invalidates the routing plan, changes BOM, needs re‑annotate |
| **Replace the IMU (U8, ICM‑42688‑P)** | destructive | new part = new footprint → **that part's placement + local routing must be redone**; SPI/INT topology can be preserved to minimize churn |

Both are **reasonable engineering changes** and both are analysed in full below — but **executing them resets weeks of frozen placement + routing‑plan work.** This report therefore delivers the complete **analysis and the exact execution‑ready change‑set (Rev‑C)** now, and flags the **live‑schematic edits as gated on your explicit go‑ahead** (see §14). Nothing on the live board has been changed to produce this report.

---

## 1 · Phase 1 — Subsystem Audit

Every functional block, audited against its datasheet and the reconstructed netlist (`verification/02`). Verdicts: ✅ correct · ⚠ correct‑with‑caveat · 🔧 fix needed.

| # | Subsystem | Parts (live) | Bus / rail | Verdict | Notes |
|---|---|---|---|---|---|
| 1 | **USB‑C input + ESD** | `USBC1` (16P), `D6` USBLC6‑2, `R26/R27` 5.1 k CC | VBUS 5 V | ✅ | CC1/CC2 pulldowns correct (UFP, 5 V/default). D± ESD array in‑line. SBU1/2 NC (fine). |
| 2 | **Li‑ion charger** | `U10` TP4056, `R28` 2 k (Iset≈0.58 A), `R29` 10 k TEMP | VBUS→BAT+ | ⚠ | Correct. **TEMP disabled** (R29→GND, no NTC) — prototype‑OK, but no charge‑temperature cutoff (LiPo safety note). `/CHRG`→expander P2. |
| 3 | **Cell protection** | `U11` DW01A + `Q5` FS8205A (dual N‑FET) | B‑ / BAT+ | ⚠ | Topology correct: pack‑negative returns through the FETs; protected node **is** board GND. **M7:** single FS8205A ~6 A cont. vs ~10 A peak — thin (see §3). |
| 4 | **Master power latch** | `U13` **LTC2954‑2**, `Q6` AO3401A P‑FET, `R21` 100 k | BAT+→VSYS | ✅ | Rev‑B replacement for the old broken discrete latch. Push‑button on/off controller; `KILL`/`INT` on expander P0/P1; `P_GATE` drives Q6. Clean, correct. |
| 5 | **3.3 V LDO** | `LDO1` ME6211C33 (500 mA), `C8/C13/…` | VSYS→+3V3 | ⚠ | Correct. **Headroom thin** at Wi‑Fi‑TX + sensor coincidence (~400 mA peak vs 500 mA) — see §3. |
| 6 | **1.8 V LDO** | `U9` ME6211C18, `C20/C21` | +3V3→+1V8 | ✅ | Dedicated rail for **PMW3901 VDD only** (abs‑max 2.1 V). Correct split; VDDIO stays on +3V3. |
| 7 | **Fuel gauge** | `U6` MAX17048 (I²C 0x36) | +3V3, senses BAT+ | ✅ | CTG/QSTRT/EP grounded per datasheet. `/ALRT`→expander P3. |
| 8 | **GPIO expander** | `U7` PCF8574T (I²C 0x20, A0/A1/A2=GND) | +3V3 | ✅ | Offloads 8 slow signals off the GPIO‑saturated MCU (see §2). `/INT` output (`EXP_INT`) currently unrouted — **M9**. |
| 9 | **MCU** | `U4` ESP32‑C3‑MINI‑1U‑N4X | +3V3 | ✅ | Onboard IPEX/PCB antenna (‑1U). EN reset RC (R16+C16). Straps IO2/IO8/IO9 high at boot ✓. Native USB flashing (IO18/19). **All 15 usable GPIO in use** — see §2. |
| 10 | **IMU** | `U8` **ICM‑42688‑P** (SPI) | +3V3 / GNDA | ✅ | Only hardware interrupt (`IMU_INT`→IO3). Dedicated CS (`IMU_CS`/IO9, idles high = boot‑safe). RESV pins tied GNDA (Rev‑B, M5). **Replacement analysed in §5.** |
| 11 | **Optical flow** | `U5` PMW3901 (SPI, bare COB) | +1V8 core / +3V3 IO | ✅ | Shares SPI, own CS (`OF_CS`/IO7). `OF_INT`→expander P6. VREG bypass (C23/C24) correct. |
| 12 | **ToF ranging** | `U12` **VL53L3CX** (I²C 0x29) | +3V3 / GNDA | ⚠ | Rev‑B fixed VSS→GNDA (was on +3V3). `XSHUT`/`GPIO1` on expander P4/P5. **M1: live part = VL53L3CX, spec = VL53L4CD** — unresolved BOM/firmware deviation. **Brief asks to remove this block — §6.** |
| 13 | **Motor drivers ×4** | `Q1‑Q4` AO3400A + `D1‑D4` SS54 flyback | VSYS, PWMx | ⚠ | Low‑side N‑FET per channel, 47 Ω gate (R1/R3/R5/R7), 100 k gate pulldown = boot‑off. **At 2 motors/channel (~4–5 A) a single SOT‑23 FET runs hot — parallel or lower‑Rds may be needed (§3).** |
| 14 | **Light dome** | `U2/U3` WS2812B ×2 | VSYS, `WS_DIN`/IO10 | ✅ | 1‑wire chain, 330 Ω series (R11). `WS_DOUT` chain‑end (single‑pin, intentional). |
| 15 | **Status LEDs** | `D7` PWR, `D8` HB, `D9` CHG | +3V3 / expander / TP4056 | ✅ | Rev‑B addition (doc 44): PWR = rail, HB = expander P7 heartbeat (proves firmware+I²C alive), CHG = TP4056 `/STDBY`. Zero GPIO cost. |
| 16 | **Battery terminals** | `BT1`(BAT+), `BT2`(B‑) | — | ⚠ | Rev‑B addition (C2). **Solder‑tab landing pads** for the 1S cell. Must carry ≥10 A peak — pad/copper sizing is a layout gate. |
| 17 | **VSYS bulk** | `C36` 220 µF (placeholder part) | VSYS | ⚠ | Rev‑B addition (M2) for motor di/dt. Confirm final part/rating (6.3 V, low‑ESR). |

**Phase‑1 verdict:** architecture **SOUND**, no rework. Open items are the pre‑existing verification findings (M1/M3/M7/M9 + H3 header), *not* new defects — full list in §8 / §12.

---

## 2 · Phase 2 — ESP32‑C3 Capacity Audit

**Question posed by the brief:** *is the ESP32‑C3 sufficient if every subsystem runs simultaneously?*

### 2.1 GPIO — the binding constraint (100 % utilised)

The ESP32‑C3‑MINI‑1U‑N4X exposes **exactly 15 usable GPIO** (IO11–IO17 are consumed internally by the module's SPI flash; IO18/IO19 are hard‑wired to native USB). **All 15 are assigned:**

| MCU GPIO | Net | Function | Boot‑strap |
|---|---|---|---|
| IO0 | `PWM1` | Motor ch1 | gate pulldown → off at boot |
| IO1 | `PWM2` | Motor ch2 | " |
| IO20 | `PWM3` | Motor ch3 | (U0RX repurposed) |
| IO21 | `PWM4` | Motor ch4 | (U0TX repurposed) |
| IO4 | `SPI_SCLK` | SPI clock | — |
| IO5 | `SPI_MISO` | SPI data‑in | — |
| IO6 | `SPI_MOSI` | SPI data‑out | — |
| IO7 | `OF_CS` | PMW3901 CS | idles high |
| IO9 | `IMU_CS` | IMU CS | **strap** — idles high → normal boot ✓ |
| IO3 | `IMU_INT` | IMU data‑ready **interrupt** | — |
| IO2 | `I2C_SDA` | I²C data | **strap** — 4.7 k pull‑up → high ✓ |
| IO8 | `I2C_SCL` | I²C clock | **strap** — 4.7 k pull‑up → high ✓ |
| IO10 | `WS_DIN` | Light‑dome data | — |
| IO18 | `USB_DM` | USB D− (fixed) | — |
| IO19 | `USB_DP` | USB D+ (fixed) | — |

This is why the **PCF8574 expander (U7)** exists: the 8 *slow* signals (latch KILL/INT, charge status, fuel‑gauge alert, ToF XSHUT/INT, optical‑flow INT, heartbeat LED) are I²C‑polled, not on GPIO. **This is the correct architecture for the C3** — the design already solves the pin‑count problem the "right" way.

> **Important nuance for the brief:** *Removing the ToF does **not** free an ESP32 GPIO* — the ToF touches only the I²C bus (shared) and expander bits P4/P5. So no MCU‑pin relief comes from that change; the relief is on the expander and the I²C bus (see §6/§7).

### 2.2 Peripherals — sufficient, no conflicts

| Peripheral block | Used by | C3 capacity | Conflict? |
|---|---|---|---|
| **1× SPI (master)** | IMU + PMW3901 (separate CS) | C3 has GP‑SPI2 (+ internal flash SPI) | none — classic shared‑bus + CS |
| **1× I²C** | ToF 0x29, fuel gauge 0x36, expander 0x20 | 1 I²C controller | none — distinct addresses |
| **4× LEDC (PWM)** | motor channels | C3 has **6 LEDC** channels | 2 spare |
| **1× RMT** | WS2812B | C3 RMT TX | none |
| **USB‑Serial‑JTAG** | flashing/log (IO18/19) | dedicated | none |
| **GPIO interrupt** | IMU_INT (IO3) | any GPIO | none — single ISR source |
| **Wi‑Fi/BLE** | telemetry / control | 2.4 GHz radio | shares CPU (see 2.3) |

No DMA/peripheral contention. LEDC has headroom. The single‑interrupt topology (IMU is the only hardware INT; everything else polled over I²C) is deliberately CPU‑friendly.

### 2.3 CPU / RAM / Flash / RF loading

- **Core:** single RISC‑V @160 MHz. **Flash:** 4 MB (N4). **SRAM:** 400 KB.
- **Realistic worst‑case duty:** IMU read + attitude estimation @1 kHz, optical‑flow read on the IMU tick, ToF ranging @ tens of Hz, 4× PWM update in the control loop, WS2812B refresh, and Wi‑Fi/BLE telemetry.
- **Verdict:** the C3 is **adequate but not generously margined** for this exact workload. A 1 kHz complementary/Madgwick filter + motor loop is a few‑% CPU load; the real pressure is **Wi‑Fi TX bursts sharing the single core** with the control loop. Mitigation is firmware discipline (pin the control loop, keep Wi‑Fi on best‑effort), not silicon.
- **Flash/RAM:** comfortable at 4 MB/400 KB for this feature set. The ST **VL53 ranging library is the single largest driver blob** — removing the ToF (§6) reclaims the most flash/RAM/CPU of any change here.

### 2.4 Boot / bootstrap / clock

Straps **IO2 / IO8 / IO9 all idle high** (I²C pull‑ups + IMU CS idle‑high) → normal SPI‑flash boot, download mode reachable via USB. EN reset RC present. Module has an integrated crystal — no external clock risk. ✅

### 2.5 Phase‑2 verdict

> **The ESP32‑C3‑MINI is SUFFICIENT for this product — keep it.** It is **GPIO‑saturated (15/15)** but that is already correctly handled by the PCF8574 expander; it has **spare PWM and no peripheral conflicts**; CPU/flash/RAM are adequate with sensible firmware scheduling. **No MCU upgrade is justified.** If the roadmap ever adds many fast GPIO (e.g. quadrature encoders, a display, more addressable‑LED strings needing hard timing), the natural step‑up is **ESP32‑S3** (44 GPIO, dual‑core, more RMT/LEDC) — but that is a *future‑scope* call, not a fix for the current design. Removing the ToF (§6) *increases* the C3's margin (frees I²C time, expander bits, flash/RAM/CPU) — it does not create a need to change the MCU.

---

## 3 · Phase 3 — Power Budget

Consolidated from `docs/05` and the live netlist. All figures are engineering estimates; the dominant unknown remains **motor current** (client OQ‑06).

### 3.1 Rails

| Rail | Source | Nominal | Loads |
|---|---|---|---|
| VBUS | USB‑C | 5.0 V (≤3 A) | TP4056, USB‑OR |
| BAT+ | 1S cell | 3.0–4.2 V | protection, fuel gauge, P‑FET source |
| **VSYS** | latch/OR | 3.0–4.5 V | **motors, WS2812B, 3V3‑LDO in** (high‑current plane) |
| +3V3 | LDO1 | 3.3 V | MCU, all sensors, expander |
| +1V8 | U9 | 1.8 V | PMW3901 core only |

### 3.2 +3V3 (logic) budget — sized by the 500 mA LDO

| Load | Typ (mA) | Peak (mA) |
|---|---:|---:|
| ESP32‑C3 (RX/idle) | 80 | — |
| ESP32‑C3 Wi‑Fi TX burst | — | 350 |
| ICM‑42688‑P (IMU) | 0.7 | 1 |
| PMW3901 (optical flow) | 8 | 9 |
| VL53L3CX (ToF, ranging) | 20 | 40 (VCSEL pulse) |
| MAX17048 (fuel gauge) | 0.02 | 0.05 |
| PCF8574 + status LEDs | ~3 | ~6 |
| **+3V3 total** | **~112** | **~406** |

> **LDO headroom is the tightest analog margin on the board:** ~406 mA peak vs 500 mA rating ⇒ **~94 mA** at Wi‑Fi‑TX + ToF‑pulse coincidence. Mitigations already in place: ≥10 µF + 1 µF + 100 nF at the LDO output to ride out the short TX bursts. Firmware can defer ToF ranging during Wi‑Fi TX. **Removing the ToF (§6) removes 20–40 mA of this peak** → headroom widens to ~130 mA. If bench droop is seen, escalate to a ≥600 mA LDO.

### 3.3 VSYS (power) budget — motors dominate

| Load | Idle (A) | Active (A) | Peak/stall (A) |
|---|---:|---:|---:|
| Motors (4 ch, ≤2 motors each) | 0 | 3.2–4.8 | **~6 typ – ~10.5 ceiling** |
| WS2812B ×2 | 0.01 | 0.02 | 0.06 |
| 3V3‑LDO input (→logic) | 0.11 | 0.11 | 0.4 |
| **VSYS total** | **~0.12** | **~3.4–4.9** | **~6.5–10.5** |

### 3.4 Startup / sleep

| Mode | Estimate |
|---|---|
| Inrush | bulk‑cap charge (C1/C2 22 µF + C36 220 µF) — TVS/soft‑start not present; acceptable at 1S |
| Deep sleep | < 100 µA (ESP32 + FG + LDO Iq + protection) |
| **OFF (latch open)** | **< 20 µA** (LTC2954 + protection quiescent) — true whole‑board off |

### 3.5 Margins / risks (ranked)

| Element | Need | Have | Status |
|---|---|---|---|
| **Battery terminal / copper** | ≥10 A peak | solder tabs (BT1/BT2) | ⚠ **pad & plane sizing is a hard layout gate** |
| **FS8205A protection FET** | ≥10 A pulse | ~6 A cont. (single) | ⚠ **M7** — verify transient vs continuous; parallel a 2nd if sustained |
| **Motor FET (AO3400A) @2 motors** | ~4–5 A/ch | 5.8 A rating but θJA hot in SOT‑23 | ⚠ 0.8–1.25 W/FET → copper pour + thermal vias, or parallel FETs |
| **3V3 LDO headroom** | 406 mA peak | 500 mA | ⚠ thin; ToF removal helps |
| **TP4056 thermal** | 0.65 W @0.5 A | exposed pad | ✅ with pour+vias, cap charge ≤0.6 A |
| **USB source** | motors need ~10 A | 3 A | ✅ *by design* — motors are battery‑only; USB charges when idle |

### 3.6 Noise / ground / brownout

- **Ground bounce / motor noise:** VSYS carries 0.1–10 A switching; it is deliberately isolated from the quiet +3V3 rail through LDO1, and analog GND (`GNDA`: IMU, ToF, PMW3901, 1V8‑LDO) ties to GND at a **single 0 Ω star‑tie (R33)**. This is the correct topology; layout must honor it (In1 solid GND plane, GNDA a B‑Cu island single‑tied — per `docs/47`).
- **Brownout risk:** motor di/dt can droop VSYS → 3V3 LDO input; the 220 µF VSYS reservoir (C36) + LDO output bulk address this. Keep the LDO input decoupling close.
- **Back‑charge caveat (M3):** D5 ORs USB onto VSYS *downstream* of the P‑FET, so the P‑FET body diode conducts VSYS→BAT+ when USB present → uncontrolled trickle into the cell bypassing the TP4056 (self‑limits ~3.85 V). Low risk at 1S; mitigate with a reverse‑block FET/power‑path IC if the client wants it airtight.

**Phase‑3 verdict:** power architecture **SOUND, bracketed by motor‑current + battery‑C unknowns.** The only tight electrical margin is the 3V3 LDO; the physical gates are the **battery/FS8205A/motor‑FET current paths** (all layout‑ and part‑rating items, not topology errors).

---

## 4 · Phase 4 — Sensor Evaluation

| Sensor | Purpose in a rolling BB‑8 sphere | Essential? | Cheaper alt? | FW cost | PCB cost | BOM (≈) | Power |
|---|---|---|---|---|---|---|---|
| **ICM‑42688‑P** (IMU) | attitude / tilt / motion — the core of any self‑righting or driven sphere | **Yes (function)** | **Yes (part)** — see §5 | moderate (fusion) | small (LGA‑14) | **₹280–340** | 0.7 mA |
| **PMW3901** (optical flow) | ground‑relative velocity / odometry on the floor (dead‑reckoning for a rolling ball) | Yes if closed‑loop floor motion is a product goal; **No** if open‑loop | limited (few cheap true optical‑flow parts) | moderate | medium (bare COB, needs lens/standoff) | ~₹350–500 | 8 mA |
| **VL53L3CX** (ToF) | distance / obstacle / cliff sensing | **product‑feature dependent** — brief says remove | n/a (removing) | high (ST API blob) | medium (needs IR window/opening) | ~₹200–300 | 20–40 mA |

**Observations:**
- The **IMU is non‑negotiable in function** for this product class — but the *specific part* is over‑specified for a hobby‑grade sphere. The ICM‑42688‑P is a premium, ultra‑low‑noise part (drone/AR grade). A robotic ball's control loop does not need 0.0028 °/s/√Hz gyro noise — a mid‑tier 6‑axis is entirely adequate. **This is the single best cost‑down opportunity** → §5.
- **Optical flow (PMW3901)** is the *most expensive and most mechanically demanding* sensor (bare COB, needs a lens + fixed focal standoff + clean floor view). The brief did **not** ask to remove it, but if the product's motion control is open‑loop or IMU‑only, it is the **next candidate for removal** (larger BOM + PCB + firmware saving than the ToF). Flagged for a client decision — not removed here.
- **ToF (VL53L3CX)** — brief asks to remove; full impact in §6.

---

## 5 · IMU Replacement (< ₹100 requirement)

**Goal:** replace ICM‑42688‑P (U8) with a 6‑axis IMU **under ₹100** while preserving adequate control‑loop performance and **minimising schematic/placement disruption** (i.e. keep the SPI + dedicated CS + INT topology so only *one* part's footprint changes).

| Candidate | Bus | LCSC (≈) | ₹ (≈) | Noise/quality | ESP‑IDF / Arduino support | Notes |
|---|---|---|---|---|---|---|
| **ICM‑42688‑P** *(current)* | SPI/I²C | $3–4 | 280–340 | ★★★★★ (premium) | good (TDK) | over‑specified for a ball |
| **QMI8658C** ✅ **recommended** | **SPI**/I²C | $0.55–0.75 | **~50–70** | ★★★☆ (good hobby) | growing (Waveshare/Seeed drivers; simple register map) | **cheapest that keeps SPI** → smallest change |
| **MPU‑6500** | **SPI**/I²C | ~$1.3 | ~100–120 | ★★★☆ | very mature (MPU driver family) | near‑drop‑in electrically; borderline on ₹100 |
| **MPU‑6050** | **I²C only** | ~$1.2–1.4 | ~100–125 | ★★☆ | **most mature ecosystem** | borderline/over ₹100; **I²C‑only → topology change** (frees IO9, adds I²C load) |
| **LSM6DS3TR‑C** | SPI/I²C | ~$1.0–1.3 | ~90–120 | ★★★★ (best of the cheap) | good (ST) | borderline; excellent if budget allows |

### 5.1 Recommendation — **QMI8658C** (primary)

- **Cost:** clearly **under ₹100** (~₹50–70) → saves **~₹220/board** vs the ICM‑42688‑P — the largest single BOM saving available.
- **Topology preserved:** supports **SPI (mode 0/3) + a dedicated INT pin** → keep `SPI_SCLK/MOSI/MISO`, `IMU_CS` (IO9, boot‑strap safe), and `IMU_INT` (IO3) **exactly as they are**. **Zero GPIO churn, zero bus change.**
- **Performance:** ±16 g / ±2048 dps, ~few‑hundred‑µg noise — **more than adequate** for a rolling/self‑righting sphere control loop.
- **Integration impact (localised):** the QMI8658C is a **2.5 × 3.0 mm LGA‑15**, *not* pin‑compatible with the ICM‑42688‑P LGA‑14 → **one footprint swap**; re‑map VDD/VDDIO/GND/SPI/INT pins; decoupling stays 100 nF + 1 µF on +3V3/GNDA. **Only U8's placement + its short local routing change** — the rest of the board is untouched.

### 5.2 Alternative — **MPU‑6050** (if maximum library maturity is wanted)

- Cheapest ecosystem/most tutorials, but **I²C‑only** → moves the IMU onto the shared I²C bus. That **frees IO9 (IMU_CS)** — a boot strap, so it must then be given its own pull‑up or repurposed — and adds one more device (0x68) to the I²C bus (fine, distinct address). Price is **borderline ₹100** at LCSC and it's an older, noisier part. Choose only if driver familiarity outweighs the topology change and the noise penalty.

> **Engineering opinion:** go **QMI8658C** — it is the only option that is *both* comfortably under ₹100 *and* a drop‑in at the topology level (SPI+CS+INT), so it costs one footprint edit instead of a bus/GPIO redesign. **Verify live LCSC/Robu stock + price at BOM finalisation** (prices move).

---

## 6 · ToF Removal (U12, VL53L3CX) — Full Consequence Analysis

The brief asks to remove the ToF entirely. Here is everything that must go and everything it touches, from the live netlist.

### 6.1 Parts to delete

| Part | What it is |
|---|---|
| **U12** VL53L3CX | the ToF sensor itself |
| **R9** 10 k | `TOF_XSHUT` pull‑up |
| **R10** 10 k | `TOF_INT` pull‑up |
| ToF decoupling caps on +3V3/GNDA at U12 (≈ **C17** 100 nF + associated) | local bypass — remove the ones dedicated to U12 (confirm in‑canvas that they aren't shared) |
| ToF IR window / board opening | mechanical — no longer needed |

### 6.2 Nets to remove / clean

| Net | Members today | Action |
|---|---|---|
| `TOF_XSHUT` | R9.1, U12.5, U7.9 (expander P4) | **delete net**; U7.9 (P4) becomes a **free expander bit** |
| `TOF_INT` | R10.1, U12.7, U7.10 (expander P5) | **delete net**; U7.10 (P5) becomes a **free expander bit** |
| `I2C_SDA` / `I2C_SCL` | drop U12.9 / U12.10 members | I²C bus stays (fuel gauge + expander remain); just remove the ToF taps |
| `+3V3` | drop U12.1, U12.11 | rail stays |
| `GNDA` | drop U12.2/3/4/6/12 | analog ground stays |

**No ESP32 GPIO is freed** (confirmed — ToF never touched the MCU directly). **Two PCF8574 bits (P4, P5) are freed** and **I²C address 0x29 is retired.**

### 6.3 Electrical / power effect

- **−20 to −40 mA** off the +3V3 peak → **3V3 LDO headroom widens** (~94 → ~130 mA). A net *improvement* to the tightest analog margin.
- No rail collapses; no other device depends on the ToF nets.

### 6.4 Firmware effect

- Drop the **VL53 ST ranging driver** (the largest single driver in the build) → **reclaims the most flash/RAM/CPU** of any change here.
- Remove ranging task, its I²C traffic, and the P4/P5 expander reads → **simpler scheduler, more Wi‑Fi/control headroom.**

### 6.5 Product effect (client must acknowledge)

Removing the ToF **removes distance / obstacle / cliff sensing.** For a rolling sphere that means no hardware "don't drive off the table" / "wall ahead" input — motion becomes IMU‑ (and optionally optical‑flow‑) only. This is a **feature‑scope decision**, not just a cost decision. The engineering removal is clean; the product tradeoff is the client's to own.

### 6.6 Placement/routing effect

U12 sits in the **sensor centre zone** of the frozen floorplan with its own board opening. Deleting it **breaks the frozen placement** in that zone (leaves a hole + frees its passives' spots) and removes its planned routing. The board must be **re‑annotated and that zone re‑placed** before routing resumes.

---

## 7 · GPIO / Signal Allocation — Current vs Post‑Rev‑C

### 7.1 ESP32‑C3 (unchanged by Rev‑C if IMU stays on SPI)

All 15 GPIO as in §2.1. **Rev‑C changes none of them** provided the IMU replacement keeps SPI (QMI8658C). If MPU‑6050 (I²C) is chosen instead, **IO9 frees** (add a pull‑up to keep the boot strap high, or leave as a documented spare).

### 7.2 PCF8574 expander — bit map (current → post‑Rev‑C)

| Bit | Pin | Current signal | Post‑Rev‑C |
|---|---|---|---|
| P0 | 4 | `PWR_KILL` (LTC2954) | unchanged |
| P1 | 5 | `PWR_INT` (LTC2954) | unchanged |
| P2 | 6 | `CHG_STAT` (TP4056) | unchanged |
| P3 | 7 | `FG_ALRT` (MAX17048) | unchanged |
| **P4** | 9 | `TOF_XSHUT` | **FREE** (ToF removed) |
| **P5** | 10 | `TOF_INT` | **FREE** (ToF removed) |
| P6 | 11 | `OF_INT` (optical flow) | unchanged |
| P7 | 12 | `LED_HB` (heartbeat) | unchanged |
| — | 13 | `EXP_INT` (`/INT` out) | still open — decide (M9): route to a spare or mark NC |

**Two spare expander bits (P4, P5)** are the tangible I/O gain from removing the ToF — useful for a future button/LED/sense line at zero MCU cost.

---

## 8 · Net Connectivity Verification (from live extraction)

Verified against `verification/02` (61 nets, pin→net by wire connectivity). Headline results:

- **0 shorts** (no pin on two nets), **0 duplicate references** (108 unique).
- **48/57 signal nets match `net_connection.md §19` exactly**; discrepancies are all *missing peripheral members* already captured as fixes (battery terminal, header, test points), not wiring errors.
- **Power fan‑out complete:** VSYS (24 pins), +3V3 (36), GND (90), GNDA (26), BAT+ (13), VBUS (10) all reach every intended consumer.
- **Every PWM/interrupt/enable terminates correctly:** PWM1‑4→gate networks; IMU_INT→IO3; LDO_EN→LDO1.3; latch KILL/INT→expander.
- **Single‑pin nets (2):** `EXP_INT` (expander /INT, unrouted — **M9**) and `WS_DOUT` (chain end — **intentional NC**).
- **41 no‑wire pins:** all legitimate NC/RESV/DNC/spare (ESP32 module NCs, PMW3901 bare‑COB pads, ICM RESV/INT2, USB SBU, expander /INT, TP4056 /STDBY, SW1 C/D) — enumerated in `verification/04`.

**Post‑Rev‑C net delta (to re‑verify after edits):** delete `TOF_XSHUT`, `TOF_INT`; trim ToF members from `I2C_*`, `+3V3`, `GNDA`; re‑map IMU pins to the new footprint on the same nets. Re‑run the extraction to confirm 0 shorts / 0 orphans.

---

## 9 · Cost Optimisation

### 9.1 Direct BOM saving from the two requested changes

| Change | Part removed/swapped | Saving (≈ per board) |
|---|---|---|
| IMU swap → QMI8658C | ICM‑42688‑P → QMI8658C | **~₹220** |
| ToF removal | VL53L3CX + R9 + R10 + ~1–2 caps | **~₹210–280** |
| **Subtotal** | | **≈ ₹430–500 / board** |

### 9.2 Further cost‑downs (no quality loss)

- **PCF8574 → PCF8574A**: identical, sometimes cheaper/better stocked (address base 0x38 — update firmware). Marginal.
- **Optical‑flow review:** if motion control does not require ground odometry, removing PMW3901 saves the **largest** single BOM+PCB+FW block (bare COB + lens + standoff). *Client decision — not part of this brief.*
- **Status LEDs:** 3× 0603 LEDs + resistors are cheap insurance; keep. If ultra‑cost‑sensitive, PWR+CHG can be dropped, keep HB.
- **Single vs parallel FS8205A / motor FETs:** don't "save" by under‑rating the current path — that's a reliability cost, not a saving. Size to the real motor current (OQ‑06).
- **Panelisation / JLCPCB assembly:** biggest lever at volume is choosing all‑"Basic"/high‑stock LCSC parts to cut assembly setup fees — the QMI8658C/PCF8574/ME6211/AO3400A are already common parts.

> **Net:** the two requested changes alone cut **~₹430–500/board**, and *widen* the 3V3 LDO margin while doing it — a rare cost‑down that also improves a spec.

---

## 10 · Signal Integrity / EMI Notes (layout‑time, carried forward)

These are already captured in the routing plan (`docs/47`) and remain valid post‑Rev‑C:

- **Motor switching noise:** keep motor loops (VSYS → FET → CN → flyback) tight; VSYS on its own inner plane; 47 Ω gate resistors already slow di/dt at the gate.
- **Return paths:** In1 = **solid GND plane** under all signal layers; SPI/I²C ride over unbroken GND.
- **GNDA isolation:** analog ground a single‑point (R33) island — do not stitch it to GND elsewhere.
- **USB D±:** 90 Ω differential, length‑matched, ESD array (D6) at the connector; keep the pair over solid GND.
- **Decoupling proximity:** every IC's 100 nF within ~2 mm of its VDD pin (the frozen placement already enforces this).
- **λ/20 GND stitching** around the board edge and between plane transitions (done LAST, per plan).
- **Antenna:** ‑1U module has an onboard IPEX/PCB antenna — keep the module's antenna end at the board edge with copper keep‑out per module datasheet.

---

## 11 · Firmware Impact Summary

| After Rev‑C | Effect |
|---|---|
| **Remove VL53 driver** | −largest driver blob; −ranging task; −I²C traffic; +flash/RAM/CPU headroom |
| **Swap IMU driver** ICM‑42688 → QMI8658C | rewrite the low‑level register/init + scale factors; the fusion/control layer above is unchanged (same 6‑axis data contract, same SPI+INT) |
| **GPIO map** | unchanged (SPI IMU path preserved) |
| **Expander bits P4/P5** | now spare — remove ToF reads; optionally repurpose |
| **Scheduling** | simpler loop, more Wi‑Fi/control margin (§2.3) |

Net: **less firmware, not more.** The only real work is the QMI8658C driver bring‑up; everything else is deletion.

---

## 12 · ERC / DRC Status & Production‑Readiness Checklist

### 12.1 ERC (schematic) — current

0 shorts, 0 duplicate refs, all power rails fanned out. Formality/open items before a clean release:
- 🟠 **H3** — add the FR‑17 break‑out header (programming/EN/IO9 recovery; also lands `EXP_INT`, test points).
- 🟡 **M1** — record the VL53L3CX‑vs‑L4CD decision *(moot if ToF removed)*.
- 🟡 **M3** — decide USB→battery back‑charge mitigation.
- 🟡 **M4** — verify SW1 pole pairing.
- 🟡 **M7** — single vs parallel FS8205A vs real peak current.
- 🟡 **M9** — route or NC the expander `/INT` (`EXP_INT`).
- 🔵 **M8** — add PWR_FLAG symbols for a clean KiCad‑style ERC (formality only).

### 12.2 DRC (PCB) — pending (no copper yet)

DRC is **not yet runnable** — the board is placed but unrouted. Gate = **EasyEDA DRC vs the `LightDome‑4L‑JLC` ruleset** (`pcb_routing/plan/design_rules_easyeda.json`), *not* a KiCad file. A "final DRC = 0" is achievable only after routing (`docs/47` sequence).

### 12.3 Production‑readiness checklist

| Item | Status |
|---|---|
| Architecture reviewed & sound | ✅ |
| Schematic electrically verified (0 shorts) | ✅ |
| ESP32 capacity confirmed sufficient | ✅ (§2) |
| Power budget closed (bracketed by motor I) | ⚠ OQ‑06 |
| Battery C‑rating / connector current | ⚠ client + layout |
| Rev‑C changes (IMU swap, ToF removal) applied | ⛔ **gated — §14** |
| Re‑annotate after Rev‑C | ⛔ pending |
| Placement re‑frozen after Rev‑C | ⛔ pending |
| Design rules applied to board | ⛔ pending |
| Routing complete, DRC = 0 | ⛔ pending |
| Manufacturing files (gerber/drill/CPL/BOM) | ⛔ pending |
| Client sign‑offs (H3, M3, M4, M7, motor I) | ⛔ pending |

---

## 13 · Rev‑C Modification List (execution‑ready change‑set)

Each change with its engineering justification. **This is the exact spec to apply once approved.**

| # | Change | Justification | Reversible? |
|---|---|---|---|
| RC‑1 | **Delete U12** (VL53L3CX) | brief: remove ToF | yes (re‑add part) |
| RC‑2 | **Delete R9, R10** (TOF_XSHUT/INT pull‑ups) | orphaned by RC‑1 | yes |
| RC‑3 | **Delete ToF‑only decoupling** (C17 + any U12‑dedicated) | orphaned by RC‑1 — confirm not shared first | yes |
| RC‑4 | **Delete nets** `TOF_XSHUT`, `TOF_INT`; trim ToF taps from `I2C_*`, `+3V3`, `GNDA` | no consumers remain | yes |
| RC‑5 | **Free expander P4/P5** (leave as spare or NC) | reclaimed I/O | — |
| RC‑6 | **Replace U8** ICM‑42688‑P → **QMI8658C** (new LGA‑15 footprint) | <₹100 requirement; keep SPI+CS+INT | yes (swap back) |
| RC‑7 | **Re‑map U8 pins** to QMI8658C on the same nets (SPI_SCLK/MISO/MOSI, IMU_CS, IMU_INT, +3V3/GNDA decoupling) | preserve topology → zero GPIO churn | yes |
| RC‑8 | **Project‑wide Annotate** | designators renumber after add/delete | — |
| RC‑9 | **Re‑extract netlist + ERC** (`verification/` refresh) | prove 0 shorts / 0 orphans post‑edit | — |
| RC‑10 | **Re‑place the sensor zone** (U8 new footprint + U12 hole) then re‑freeze | frozen placement broken by RC‑1/RC‑6 | — |

**Not in this brief but flagged for a client call (do not silently do):** optical‑flow removal (§4), back‑charge mitigation (M3), FR‑17 header (H3), FS8205A parallel (M7).

---

## 14 · Recommendation & Decision Gate

**The audit (Phases 1–4), the power budget, the ESP32 verdict, the sensor justification, the IMU pick, the ToF‑removal impact, the GPIO tables, the net verification, the cost analysis, and the exact Rev‑C change‑set are all delivered above.** That is the safe, high‑value engineering package.

**The remaining deliverables — "updated schematic / updated net labels / updated component values / final ERC / final DRC" — require destructively editing the live board**, which:
1. **breaks the FROZEN, client‑approved placement** and invalidates the rev‑B routing plan (weeks of work reset), and
2. needs a working EasyEDA browser session (none is live right now; the live editor is driven interactively).

Because that is hard to reverse and outward‑facing, it is **gated on your explicit go‑ahead** — see the question posed alongside this report. I will not touch the live schematic until you confirm the trade (redesign now vs. route the current board first), and confirm how the edits should be executed (me driving the browser vs. you applying the change‑set interactively).

---

*Evidence base: `verification/00`–`05` + `live_netlist.json`, `docs/05` power, `docs/16` constraints, `docs/46` placement, `docs/47` routing plan, `docs/project-recovery/CURRENT_PROJECT_STATUS.md`. No live‑board geometry or nets were modified to produce this report.*
