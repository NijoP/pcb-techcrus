# Client Call — Clean Transcript (English)

_Source: `detials/joyal_call.wav` · duration **06:46** · code-switched **English + Malayalam**_
_Machine transcription: faster-whisper **large-v3** (forced-English decode), then human/LLM clean-up._
_Companion files: verbatim timestamped machine output in [`transcription_raw.md`](transcription_raw.md); project read-out in [`transcription_roadout.md`](transcription_roadout.md)._

> **How to read this.** The call is a mix of Malayalam and English. Whisper was run with the
> language forced to English, which renders the Malayalam **as English** inline (an effective
> translation) while keeping the English technical terms intact. Below is that machine output
> **lightly cleaned for readability**: obvious speech-recognition slips are corrected in‑line and
> flagged as `[ASR: "heard as…"]`, and the two voices are separated into **Client** (Joyal —
> explaining the product) and **Engineer** (the listener — confirming understanding and asking
> questions). Speaker attribution is **inferred** from content, not from speaker diarization, so
> treat the labels as a best-effort reading. Nothing of substance has been removed.

---

## Transcript

**Client (Joyal):** Okay, so — take a sphere. The reference for that sphere is the *Star Wars* toy [the BB‑8 droid]. A sphere with a head. You roll along with this sphere.

**Engineer:** I understood. I can picture it.

**Client:** The ball rotates inside that sphere. It rotates with weight — with the thrust of the motor. The motor runs at speed and, after the gearing converts that into thrust, the sphere is cut [divided] on all sides: one slice off the top, three slices on the sides, and one slice at the bottom. Each slice rotates in a circle. Do you follow?

**Engineer:** Yes, I understood.

**Client:** Motors are what make the slices rotate in a circle — **three in the middle [side slices] and three at the bottom**. There is **no motor at the top**; there is something else at the top — there's a **light** at the top.

**Engineer:** How feasible is it to make a freehand sketch of it? `[ASR: "freehand film"]`

**Client:** Yes, it can be made — I'll do it. _(later sends the hand sketch — see `free hand sketch.jpeg`.)_ … The key difference is that the **whole sphere does not rotate**. The lower portion is **transparent**, and there is a mechanism inside it — a **gyroscope-like mechanism**. The gyroscope faces **downward**, and the **optical-flow sensor** is always there too — it's there to **measure the distance to the ground (downward)**. This is what they use **to jump** `[i.e. to hop / hover and self-stabilise]`. That part is handled separately — we don't have to deal with it; its wireless communication is done through **our MCU**. The jumping and the gyroscope handling are done separately.

**Client:** The main thing is the **MCU**. There are **two main sensors** on that MCU — one is the **optical [flow] sensor** `[the other being the gyro/accelerometer]`. Beyond what's in the **documentation**, there is no other sensor. Then we must be able to **drive the motors independently** — **each one through its own MOSFET**. So each motor has a separate MOSFET. Then a battery — a lithium-ion / **LiPo** battery.

_(brief connection trouble — "Hello? … Hello? — Yes, go ahead." `[ASR noise: "SLK, SLK"]`)_

**Client:** … a LiPo battery. Then two **light** outputs `[LED outputs]` — `[ASR: "two outputs of 10.3 volts"` — value uncertain; likely the LED/light drive rail`]`. Then, from the **GPIO** `[ASR: "GTO"]`, all of these are brought out to the board/headers `[ASR: "operation site"]`.

**Client:** For the chipset we're using — I think the **U1 N4X** `[ESP32‑C3‑MINI‑1U‑N4X]`. If you take the **mini 1U‑N4X**, it already has an **IPEX (U.FL) antenna slot** and a **USB‑C slot**, and the other things connect to it — so that issue is solved for now. **Bluetooth** is there; I hope it's available — **both [Wi‑Fi and BLE] should be enabled.** Got it?

**Engineer:** What's needed here?

**Client:** There's a **USB‑C slot** on this. When you plug it in, **the battery can be charged**, and **ESP programming** is done the same way `[over USB‑C]`.

**Engineer:** Got it — and we're working on the **IDE** side `[Arduino IDE]`.

**Client:** This board called **1U‑N4X** is a tiny board — about the size of a fingertip. **This must be integrated onto the PCB.** The **passive components** of the things we discussed earlier should **not** come [pre-mounted] with it `[we add our own passives]`. But this module will be that big. It's okay if the board goes a little larger — **it's the size constraint that's the issue. The size constraint is the heart of the project.** Does the documentation state that properly?

**Engineer:** The size and so on are stated — it is stated.

**Client:** So if that size is needed, it's okay to go a little beyond for now — **it's a prototype** for the time being; I'm not talking about finalising anything. Then — what else? … Right, the **gyro / accelerometer** — that's one of the sensors. Gyro-accelerometer and **optical flow**. **Optical flow is optional, but we still have to fit it** — provide the **slot / input** for it and set things up. Then, for **calibration**, we have to allow for **PCB spacing** `[ASR: "PCV spacing"]`, **RF interference**, and the like. That's how it's used.

**Client:** The thing is — if you buy that module, like our 1U‑N4X, and place it directly, we do **SMD soldering** `[ASR: "SMD salt"]`. Then the [module] PCB sits on the [main] PCB — or the module is placed **below the PCB**. We mount the module **under the PCB** `[two-sided / PCB-on-PCB build]`. There are **4 MOSFETs** on it — 1, 2, 3, 4 — and we drive the motors with them. But within that, for driving the motors, **there's a chance to drive 2 motors from one motor output** — so across **4 outputs there's the potential to run up to 8 motors** (each output running 2 motors). That's not a problem, since it's **3.3 volts**. On top of that they've added a **voltage [boost] / paralleling to raise the current (ampere) rating** — if you allow ~**10 A**, that's the maximum current you'd get.

**Engineer:** So you mean the current required to **start** the motor is the same as the steady current? `[ASR repeated the clause twice]` … and after that, is the extra not needed? `[ASR: "threading"]`

**Client:** It can be done. The **maximum is ~6 amperes**, and proper [current] management is done for that. If you have time, please read [the documentation].

**Engineer:** I'll check it.

**Client:** _(wrapping up)_ I've looked at a lot of these. I have two more tasks to do, so I'm not sure I can get to it right away. `[ASR: "I am not sure if I can sing and do that"]`

---

## Key Points (concrete requirements from the call)

- **Product:** a compact **illuminated rolling/“jumping” sphere** — explicitly referenced to the **Star Wars BB‑8** droid: a ball with a “head”/dome that moves by motor thrust.
- **Mechanism:** the **whole sphere does not rotate**; it is conceptually **sliced** — **1 top + 3 side + 1 bottom** slices that rotate. **Motors spin the slices** (≈ *three on the sides, three at the bottom* per the call; the WhatsApp brief says **4 motor drivers with the option to split 2 motors per driver**).
- **No motor at the top** — the top carries a **light**. The **lower portion is transparent**.
- **Sensors (on the MCU):**
  - **Optical-flow sensor** facing **down**, at the **exact centre of the bottom of the PCB**, to measure **ground distance** (height reference). *Optical flow is “optional” but a slot/footprint must still be provided.*
  - **Gyroscope + accelerometer (IMU)** — downward-facing mechanism for attitude; used together with optical flow **to “jump”/hover and self-stabilise**.
- **MCU / RF:** **ESP32‑C3‑MINI‑1U‑N4X** ("U1 N4X") — chosen because it already integrates a **U.FL/IPEX antenna connector** and **USB‑C**. **Wi‑Fi and Bluetooth must both be enabled.**
- **Motor drive:** **4 MOSFETs**, **one MOSFET per motor output**, motors driven **independently**. **1 output can split to drive 2 motors** ⇒ up to **8 motors** from 4 outputs. Logic level **3.3 V**; a **current-boost/paralleling** arrangement to raise the ampere rating; **~6 A typical max, ~10 A ceiling**; proper **current management** required. *(Brief: target motors are **8520 / 0615** coreless type.)*
- **Power / charging:** **1S LiPo** (WhatsApp brief: **up to 1800 mAh**); **USB‑C charges the battery and programs the ESP32** (Arduino **IDE**). **Battery % preferably without an extra IC** — read it with the **ESP32 itself** if possible.
- **Build / mechanical:**
  - Module is **fingertip-sized**, **SMD-soldered and integrated onto the custom PCB**; the module sits **under the main PCB → two-sided “PCB-on-PCB”** assembly.
  - **All usable pins broken out to header slots** (from the GPIO).
  - Provide for **calibration, PCB spacing, and RF-interference** mitigation.
  - **Size constraint is the single most important requirement** (“the heart of the project”) — but for this **prototype** a slightly larger board is acceptable.
- **Power button (from WhatsApp brief — “must‑have”):** a **Power ON/OFF button controls the entire PCB even when the battery is connected.**

## Object / Form-Factor Description

A small **spherical device** modelled on the **BB‑8** droid: a **ball body** topped by a **dome/“head”** that holds a **light**. The body is built from **rotating “slices”** (one top, three around the middle, one at the bottom) driven by **small coreless motors via thrust/gearing**, so the sphere can **roll and “jump”/hover**. The **lower half is transparent**, revealing an internal **gyroscope-style mechanism** plus a **down-facing optical-flow sensor** that reads height off the ground. Brains and radio are a single **ESP32‑C3‑MINI‑1U‑N4X** module (USB‑C + U.FL antenna, Wi‑Fi + BLE) mounted on a tiny **custom PCB**, with **4 MOSFET motor channels**, a **1S LiPo**, USB‑C charge/program, an RGB/“light” output, and **all spare pins on break-out headers** — the whole thing governed by a **soft power button**. The dominant design driver is **extreme miniaturisation** (see the hand sketch `free hand sketch.jpeg` and the WhatsApp brief `chat screen shot.jpeg`).

---

### Transcription method & caveats

- The audio is **code-switched Malayalam + English**. Whisper's automatic language detection repeatedly mis-fired (locking onto a degenerate non‑Malayalam loop), so the language was **forced to English**, which gave a clean, fast, and meaning‑preserving rendering (Malayalam → English inline, English terms intact). A purely *verbatim Malayalam‑script* transcript was not reliably obtainable on this hardware; the forced‑English output is the authoritative transcript.
- **`10.3 volts`, `GTO`, `operation site`, `SLK`, “threading/threads”** are low-confidence ASR artifacts (likely *LED rail voltage*, *GPIO*, *board/header*, *connection noise*, and *current/trace*, respectively) — flagged inline and not relied upon for the read-out.
- Technical terms were cross-checked against the **WhatsApp brief** (`chat screen shot.jpeg`) and the **hand sketch** (`free hand sketch.jpeg`); where the call was ambiguous, the brief was treated as authoritative.
