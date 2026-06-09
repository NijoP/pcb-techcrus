# Project Read‑Out — from the Client Call, Hand Sketch & WhatsApp Brief

_Read this as the "what the client actually wants" digest that sits behind the formal `docs/` package._
_Sources, in order of authority for ambiguous points:_
1. **WhatsApp brief** — `detials/chat screen shot.jpeg` (Joyal's written spec)
2. **Client call** — `detials/joyal_call.wav` → [`transcription.md`](transcription.md) / [`transcription_raw.md`](transcription_raw.md)
3. **Hand sketch** — `detials/free hand sketch.jpeg`

> This file **interprets and reconciles** the three inputs. It does **not** modify anything in `docs/`.
> Where the call and the brief agree, confidence is high; low-confidence items are flagged.

---

## 1. What the product is (one paragraph)

A **compact, battery-powered, illuminated robotic sphere** explicitly modelled on the **Star Wars BB‑8** droid: a **ball body with a domed “head”** that carries a **light**, moves by **motor thrust**, and can **roll and “jump”/hover** while **self-stabilising** using a **downward-facing optical-flow sensor** (ground distance) and a **gyroscope/accelerometer (IMU)**. All electronics sit on **one tiny custom PCB** built around an **ESP32‑C3‑MINI‑1U‑N4X** module (Wi‑Fi + BLE, USB‑C, U.FL antenna), driving **4 motor channels** off a **1S LiPo**. **Extreme small size is the dominant requirement.** This directly **confirms** the "thrust‑stabilised / hovering illuminated sphere (nano‑drone class)" interpretation already logged as assumption **A‑01** in the formal requirement analysis — the word the client uses for the behaviour is literally **"to jump."**

---

## 2. The hand sketch, decoded (`free hand sketch.jpeg`)

The freehand drawing is an **exploded view** of the sphere plus the PCB stack:

- **Top:** a **hatched dome / cap** — the **translucent light dome** (the "light at the top", no motor there).
- **Middle:** concentric circles = the **spherical shell**, with a **squarish core/module in the centre** and **curved rotation arrows** on the **left and right side panels** — the **rotating "slices"/thruster panels** described in the call (1 top + 3 sides + 1 bottom).
- **Bottom of sphere:** a **base cap** with a small **hatched element** (a side/bottom motor or vent), and an arrow pointing down to a **labelled "hole"** — this is the **central aperture for the down-facing optical-flow / ToF sensor**.
- **Lower portion (two boxes) = the PCB, drawn top and bottom:**
  - A rectangle with **castellated edges** = the **ESP32‑C3‑MINI module** footprint.
  - Annotations: **"screw"**, **"hole"**, **"extra pins"** (twice, on different edges — i.e. **break‑out headers on multiple sides**), a small block labelled **"LV…"** (an **LDO / low‑voltage regulator**), and a block labelled **"Batt charge"** (the **USB‑C charger** section).
- **Takeaway:** the sketch corroborates **central down-facing sensor aperture**, **module-on-PCB integration**, **break-out pin headers on the board edges**, **on-board charging**, and a **screw/mount hole**.

---

## 3. The WhatsApp brief, itemised (`chat screen shot.jpeg`)

Joyal's written spec (treated as authoritative for numbers):

| # | Requirement (verbatim sense) | Note |
|---|------------------------------|------|
| B‑1 | **4 motor drivers, with the option to split ~2 each** | i.e. up to **8 motors** from **4 outputs**; matches the call. |
| B‑2 | Target **8520 / 0615‑series** coreless motors | micro-drone propeller-class motors. |
| B‑3 | **Optical-flow sensor + gyro + accelerometer**; place for optimal results | **optical-flow at the exact centre of the bottom of the PCB.** |
| B‑4 | **Battery charging via the existing USB**, up to **1800 mAh LiPo** | USB‑C charge path. |
| B‑5 | **Battery percentage without additional ICs if possible** | prefer reading SoC **with the ESP32 itself** (ADC), not a fuel-gauge IC. |
| B‑6 | **All usable pins extended out to header slots** | full I/O fan-out. |
| B‑7 | **Power ON/OFF button controls the entire PCB even when the battery is connected** | flagged **"must‑have."** True master power latch, not just MCU sleep. |

---

## 4. Consolidated requirements (call + sketch + brief)

### Functional
- **F1 — Motors:** 4 independent PWM channels, **one MOSFET per channel**; **each channel can drive 2 motors** (→ up to 8 motors). 8520/0615 coreless type.
- **F2 — Current handling:** logic **3.3 V**; a **current‑boost / paralleling** scheme to raise the ampere rating; **~6 A typical max**, **~10 A ceiling**; explicit **current management** expected.
- **F3 — Sensing:** **down-facing optical-flow** sensor at **exact PCB-bottom centre** (ground distance) + **gyro/accelerometer (IMU)** for attitude; fused **to jump/hover & stabilise**. Optical-flow is "optional" but **its footprint/slot must be provided**.
- **F4 — MCU/RF:** **ESP32‑C3‑MINI‑1U‑N4X**; **Wi‑Fi + BLE both enabled**; uses the module's **on-package U.FL/IPEX antenna**.
- **F5 — Power/charge/program:** **1S LiPo (≤1800 mAh)**; **USB‑C charges the battery** and **programs the ESP32** (Arduino **IDE**).
- **F6 — Battery %:** prefer **no dedicated fuel-gauge IC** — read SoC with the **ESP32** if accuracy allows.
- **F7 — Light:** illuminated **dome at the top** (LED light output); "two light outputs" mentioned (LED rail; exact voltage unconfirmed).
- **F8 — I/O fan-out:** **every usable pin on break-out headers.**
- **F9 — Master power button:** **whole-board ON/OFF**, effective **even when the battery is connected.**

### Non-functional / mechanical
- **NF1 — Size is the #1 constraint** ("the heart of the project"). Slightly larger is tolerable **for the prototype only**.
- **NF2 — Build:** module **SMD‑soldered** and **integrated onto a custom PCB**, mounted **under the main PCB → two-sided "PCB‑on‑PCB"**.
- **NF3 — We add our own passives** (the module ships without them).
- **NF4 — Provide for calibration, PCB spacing, and RF-interference** mitigation.
- **NF5 — A mounting hole / screw** and a **central sensor aperture** in the PCB (from the sketch).

---

## 5. How this aligns with the existing `docs/` package

The call **confirms** several open assumptions and **contradicts** a couple of the formal package's component picks. Surfacing — **not editing** `docs/`:

| Topic | `docs/` position | What the call/brief actually says | Status |
|-------|------------------|-----------------------------------|--------|
| Product purpose (A‑01 / OQ‑01) | *Inferred* hovering/jumping sphere | Client literally says **"to jump"** | ✅ **Confirmed** |
| Optical sensor placement | VL53L4CD ToF at exact bottom centre | **Optical‑flow** sensor at **exact bottom centre**, down-facing | ✅ Confirmed (but see note) |
| Optical sensor type (OQ‑03) | **VL53L4CD ToF** | Client says **"optical‑flow"** (+ "optional") | ⚠️ **Conflict** — *optical‑flow ≠ ToF.* Clarify whether it's a ToF rangefinder or a true optical-flow camera (e.g. PMW3901). |
| Battery % IC (OQ‑08) | **MAX17048 fuel gauge** | Brief: **"battery % without additional ICs if possible"** | ⚠️ **Conflict** — client prefers **ESP32 ADC**, no fuel-gauge IC. |
| ESP32 variant (OQ‑04) | Doubted **‑1U‑N4X** (U.FL) is stockable; leaned to ‑1‑H4 | Client explicitly wants **‑1U‑N4X** (U.FL) | ✅ Confirms client intent; **procurement risk still open**. |
| Motors | 4× AO3400A, 1 FET/motor, unidirectional | 4 FETs, **but 1 output may split to 2 motors (→8)**; ~6–10 A | ⚠️ **Expand** — plan for the **split-to-8 / high-current** case. |
| Soft power (OQ‑10) | latch vs deep-sleep open | Brief: **true whole-board latch even with battery present** | ✅ Resolves toward a **true power latch**. |
| Battery size | 1200 mAh assumed in docs | Brief: **up to 1800 mAh** | ℹ️ Update working figure to **≤1800 mAh**. |
| Build | two-sided assembly mandatory | Confirmed: **module under PCB, PCB-on-PCB** | ✅ Confirmed |
| Size | 25×25 mm hard target | **Size is #1**, but **slightly larger OK for the proto** | ℹ️ Slight relief for prototype. |

---

## 6. New / sharpened open questions for the client

1. **Optical‑flow vs ToF** — is the down-facing sensor a **distance/ToF** sensor (VL53L4CD) or a true **optical-flow** sensor (camera-based, e.g. PMW3901), or **both**? (The call says "optical flow"; docs assume ToF.)
2. **Battery % method** — confirm **ESP32 ADC sensing is acceptable** (drops the MAX17048), or is a fuel-gauge IC still wanted for accuracy?
3. **Motor count & current** — design for **4 motors or the split 8‑motor case**? Confirm **per-channel and total peak current** (call mentions ~6 A typ / ~10 A max) to size copper, FETs, and the LiPo C‑rating.
4. **"Two light outputs" / LED rail** — how many LEDs/zones, what type (WS2812B RGB?), and what drive voltage? (The "10.3 V" figure is a low-confidence ASR artifact.)
5. **Power-button behaviour** — confirm a **true zero-quiescent master latch** (load switch) that cuts the whole board even on battery.
6. **Prototype size envelope** — what is the **maximum acceptable board size** for the proto, given "slightly larger is OK"?
7. **Battery capacity** — fix on a **single LiPo capacity (≤1800 mAh)** and connector/envelope.

---

## 7. Suggested next steps (roadmap)

1. **Send the 7 questions above to the client** (they map onto the existing `OQ‑*` items in `docs/01`).
2. **Lock the sensor decision** (optical-flow vs ToF) and the **battery‑% method** — both change the BOM and the I²C/SPI bus plan.
3. **Re-baseline the motor driver** for the **split / high-current** case (FET choice, gate drive, flyback, copper, connector, LiPo C‑rating).
4. **Confirm ESP32‑C3‑MINI‑1U‑N4X availability** on the approved supplier; have the **‑1‑H4 (PCB antenna)** as the fallback and quantify the RF/placement impact.
5. **Update working figures**: battery **≤1800 mAh**, prototype board size relief, true power-latch — then proceed to schematic capture per `docs/07`.

---

_Prepared from the call transcription and supporting artifacts on 2026‑06‑09. The formal engineering package in `docs/` is unchanged; this read-out only reconciles it against the client's own words and drawings._
