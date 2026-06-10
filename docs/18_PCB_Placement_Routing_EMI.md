# 18 — PCB Placement Floorplan, Routing Order & EMI/Ringing Control

**Project:** Techcrus "Light Dome" · **32 × 32 mm**, double-sided · 2026-06-10
**Purpose:** concrete **where-does-every-part-go** floorplan + routing order + interference/ringing
mitigation, valid for **2-layer (partitioned)** *and* 4-layer (same placement carries over).
**Cross-refs:** [17 Layer Verdict](17_PCB_Layer_Stackup_Verdict.md) · [08](08_PCB_Design_Plan.md) · [09](09_Component_Placement.md) · [10](10_Routing_Guide.md) · [05](05_Power_Architecture.md)

---

## 1. Coordinate frame & the immovable anchors
Origin = board centre **(16, 16) mm**. Square 0–32 mm each axis. Corners may round for the sphere.

| Anchor (cannot move) | Position | Side | Why |
|---|---|---|---|
| **PMW3901 optical-flow (U8)** | **exact centre (16,16)** | **bottom**, facing down | client-fixed; needs lens standoff + aperture |
| **VL53L4CD ToF (U3)** | **immediately adjacent to centre** (~3–4 mm off) | **bottom**, facing down | own aperture; no cross-illumination with flow |
| **IMU ICM-42688-P (U2)** | **near centre-of-mass** (near centre) | top or bottom, rigid, axis-aligned | attitude reference; low vibration |
| **ESP32-C3-MINI-1U (U1)** | **one edge**, IPEX/antenna pointing **off-board** | **top** | external antenna keep-out; can't sit on centre |
| **USB-C (J1=USBC1)** | **edge opposite the antenna** | top | plug access + RF/noise separation |

Everything else places around these.

---

## 2. Zone partition (the rule that makes 2-layer viable — see [17 §4](17_PCB_Layer_Stackup_Verdict.md))

Split the board into a **QUIET** half and a **NOISY** half; join grounds at ONE star point (R37 0 Ω).

```
                      N edge  (antenna points OUT ↑)
  ┌──────────────────────────────────────────────┐
  │  [ANT KEEP-OUT]      U1 ESP32 (top)           │  QUIET
  │  WS2812B LED1/LED2 (top, light-exit edge)     │  zone
  │  C13/C14 decap hug U1 · R19/C15 EN · R20      │  (MCU +
  │                                               │   sensors +
  │  U6 fuel-gauge   U2 IMU      +3V3 island      │   logic)
  │  R17/R18 I²C pull-ups   U9 expander           │
  │ ───────────────── ★ star-ground (R37) ────────│  ← single GND/GNDA tie
  │        U3 ToF  ▣        ▣ U8 OPTICAL-FLOW      │  centre (bottom apertures)
  │        C20/C21         U10 1V8 LDO  C18/19/31  │
  │  Q1▒ D1   Q2▒ D2     Q3▒ D3   Q4▒ D4          │  NOISY
  │  Rg/Rgs + Cn per FET · C26/C27 22µF bulk      │  zone
  │  U4 TP4056  U5 DW01A+Q7  U7 LDO  Q5/Q6/Q8 latch│  (power +
  │  USB-C (J1)            BAT solder tabs         │   motors +
  └──────────────────────────────────────────────┘   10 A return)
                      S edge
   MOTOR PADS (MP1..4 V/M) → nearest E/W/S edge per sphere motor mount
```

- **Quiet zone** (top/centre): MCU, IMU, ToF, optical-flow, fuel-gauge, expander, +3V3 + their decoupling.
- **Noisy zone** (bottom): USB/charger/protection/latch, VSYS, the 4 motor channels, battery tabs.
- **Motor return funnels straight to battery−** inside the noisy zone; **never crosses under the sensors.**

---

## 3. Per-component placement logic (every part, by group)

| Group | Parts | Where / rule |
|---|---|---|
| **Optical-flow** | U8 + C18/C19/C31/C33/C34/C35, U10 (1V8 LDO), R21 | U8 **dead-centre bottom**; U10 + its caps within a few mm; clear FoV cone, no copper under aperture |
| **ToF** | U3 + C20/C21/R22/R23 | **adjacent to centre, bottom**; own aperture; caps hug VDD |
| **IMU** | U2 + C16/C17 | near CoM, rigid; **C16/C17 touching VDD/VDDIO pins**; axes documented |
| **MCU** | U1 + C13/C14/R19/C15/R20 | top edge; **antenna keep-out copper-free all layers**; C13/C14 **against the 3V3 pin**; module EP via-stitched to ground |
| **Light dome** | LED1/LED2 + R32/C28/C29 | top, light-exit edge; **C28/C29 at each LED VDD**; R32 at LED1 DIN |
| **Fuel gauge** | U6 + C11/C12/R15 | quiet zone near BAT+ sense; **Kelvin-ish BAT+ sense**; caps at VDD |
| **Expander + I²C** | U9 + R17/R18/C30 | quiet zone, central to the I²C devices; **R17/R18 one pair only**; C30 at VDD |
| **LDO 3.3V** | U7 + R14/C7/C8/C9/C10 | quiet/noisy boundary; **C8(10µF)+C9+C10 right at VOUT**; C7 at VIN; feeds the +3V3 island |
| **Charger** | U4 (TP4056) + R3/R4/R5/C3/C4 | noisy zone near USB+battery; **thermal vias under U4 EP**; C3 at BAT, C4 at VBUS |
| **Protection** | U5 (DW01A) + Q7 (FS8205A) + R6/C5 | noisy zone in the battery−/B- return; **tight, heavy copper** |
| **Master latch + HW-off** | Q5/Q6/Q8/SW1/D6 + R7–R13/C6/R34–R36/C32 (+**D7 TBD**) | noisy zone near battery/USB; SW1 user-accessible edge; D6 in the USB→VSYS OR |
| **Motor drivers ×4** | Q1–Q4 (AO3400A), D1–D4 (SS54), MP1–4 V/M, R24–R31, C22–C25, C26/C27 | **spread across the noisy perimeter** (1 base + 3 side mounts); each **FET↔motor-pad↔flyback loop TIGHT**; Rg at gate, Rgs at gate→GND, Cn at Mn; **C26/C27 22µF at the FET cluster**; thermal vias + copper pour under each FET |
| **Battery** | solder tabs (MP-style) | edge, **shortest heavy path** to protection/VSYS; balanced mass |
| **Decoupling caps (all)** | every C next to an IC | **placed against the IC's power pin, loop area minimal** — the single most important placement rule for noise/ringing |
| **Castellated I/O (H1)** | perimeter pads | fill the free perimeter (FR-17) |

> **Golden rule:** a decoupling cap that is 5 mm from its IC pin is decorative. Place each one so the **IC-pin → cap → ground-via loop is the smallest possible** — this is what actually kills supply ringing.

---

## 4. Routing order (do in this sequence)
1. **Power & motor first** — VSYS pour, motor loops (FET↔pad↔flyback), 10 A return to battery−, bulk caps. Set widths from [10 §5](10_Routing_Guide.md) (use **pours/planes**, 2 oz if 2-layer).
2. **Decoupling loops** — IC power pin → cap → ground via, tightest first.
3. **High-speed/sensitive** — USB D± (≈90 Ω diff, short, over ground), then SPI (IMU+flow), then I²C.
4. **Control/static** — PWM1–4 (gate side short), WS_DIN, EN/IO9/HOLD/XSHUT/INT/ALRT.
5. **Ground flood** both layers, **via-stitch**, verify continuity under sensors.
6. **DRC + Check Nets** vs [net_connection §19](net_connection.md).

---

## 5. Interference & ringing reduction (the specific ask)

**Ground / return-path (root cause of most EMI):**
- Continuous ground under the quiet zone; **never route a sensor bus across a ground slit.**
- **Via-stitch** the ground flood (≤2 mm pitch quiet zone; dense around FETs + module EP) → low loop inductance.
- **Star ground (R37):** motor return and sensor ground meet at **one** point only.

**Ringing (supply + switching):**
- **Decoupling close to pins** (see §3 golden rule) — kills VDD ringing on the MCU/sensors.
- **Gate series R (Rg 47 Ω)** already damps the FET gate edge → less drain ringing + lower EMI (and protects the GPIO).
- **Flyback diode (SS54) in a TIGHT loop** with each FET/motor pad → clamps the inductive kick (the biggest ringing/EMI source on this board). Loop area minimal.
- **WS data series R (R32 330 Ω)** damps reflections on the 800 kHz LED line.
- **Bulk at the FET cluster (C26/C27 22 µF)** supplies the di/dt so VSYS doesn't ring.

**Coupling / crosstalk:**
- **Spatial partition** (noisy vs quiet) — physical distance is the cheapest isolation.
- Keep **PWM/motor traces away from SPI/I²C/IMU**; cross at 90° if unavoidable.
- **USB D±:** keep the pair together, short, over continuous ground; ESD (D5) right at the connector.
- Antenna: external IPEX → keep the module keep-out copper-free; route nothing under it.

**Thermal-as-reliability:** thermal vias + copper pour under TP4056 / LDO / each FET (only heat path with no airflow / no inner planes on 2-layer).

---

## 6. Can routing be done via node.js / standalone scripts in EasyEDA?

**Placement: YES, and it's worth scripting.** EasyEDA Pro's standalone-script API exposes PCB
primitives (component move/rotate/flip-layer, tracks, vias, copper pours). A script can **position
every component to this floorplan deterministically** (set x/y/rotation/side per the table in §3) —
that's a real, useful automation, the PCB analogue of how we generated the schematic.

**Routing: technically possible, but DO NOT auto-route this board by script.** You *can* create
copper tracks/vias programmatically, but routing here is a **judgment task**: trace widths for 10 A,
≈90 Ω USB, tight flyback loops, thermal vias, ground-flood continuity, and motor/sensor isolation.
A script can't weigh those trade-offs. **Recommended workflow:**
1. **Script the placement** to the §3 floorplan (I can write `pcb_place.js`).
2. **Route interactively** — **hand-route the critical nets** (VSYS/motor/return, USB D±, SPI/I²C,
   flyback loops); use EasyEDA's auto-router only for trivial leftovers, then hand-fix.
3. Scripts can also help with **repetitive setup**: net-class widths, bulk **via-stitching** of the
   ground flood, and copper-pour parameters.

> Caveat: the exact `eda.pcb_*` method names must be confirmed against the Pro API (our reference
> doc is schematic-focused). The **capability exists**; I'll verify signatures before writing
> `pcb_place.js`.

---

## 7. Summary
Placement is anchored by the **two centre optical apertures** + the external-antenna module; the
board is split **quiet (MCU/sensors) vs noisy (power/motors)** with a **single star-ground tie**,
which is exactly what lets a **2-layer** build work ([17](17_PCB_Layer_Stackup_Verdict.md)) and is
equally correct for 4-layer. Route **power→decoupling→USB→SPI/I²C→control→flood**, control ringing
with **tight flyback loops + at-pin decoupling + gate/data series-R**, and isolate by **distance +
star ground**. Placement can be **script-assisted**; routing should be **interactive** for the
critical nets.
