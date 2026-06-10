# 17 — PCB Layer / Stackup Verdict (2-layer vs 4-layer)

**Project:** Techcrus "Light Dome" · **32 × 32 mm prototype** (25 × 25 mm = Rev-B target) · 2026-06-10
**Question (client):** *Can this board be built in **2 layers**? If yes, what are the constraints and how do we overcome them? If not, go 4-layer.*
**Cross-refs:** [08 PCB Plan](08_PCB_Design_Plan.md) · [09 Placement](09_Component_Placement.md) · [10 Routing](10_Routing_Guide.md) · [05 Power](05_Power_Architecture.md) · [06 RF](06_RF_Design_Guide.md) · [evaluator.md](evaluator.md)

> **Note:** docs 08/09 previously stated "4-layer mandatory." That verdict was written partly on a **PCB-antenna assumption**. The design later moved to the **ESP32-C3-MINI-1U (external antenna via onboard IPEX)** — there is **no on-board RF trace/antenna**, which removes the single biggest reason 2-layer normally fails here. This doc re-decides the layer count on the *current* design.

---

## 1. Decision drivers (what the layer count must satisfy)

| Driver | Demand on the stackup | 2-layer difficulty |
|---|---|---|
| **~10 A peak motor/VSYS current + return** ([05 §4–7](05_Power_Architecture.md)) | heavy copper + a low-impedance return that does **not** share the sensor ground | **HIGH** |
| **MEMS sensors (IMU ICM-42688-P, ToF VL53L4CD)** need a quiet, continuous ground | a solid, unbroken ground reference under the sensors | **HIGH** |
| **Motor PWM switching noise** (16–24 kHz + fast FET edges) | isolation between the noisy motor return and the sensor/MCU ground | **HIGH** |
| **RF** | **none on-board** — antenna is external (module IPEX) | **NONE ✅** |
| **USB 2.0 D±** | ~90 Ω diff, short, ground-referenced | **LOW–MED** (short run) |
| **SPI ≤24 MHz / I²C ≤1 MHz** | route over continuous ground, short | **MED** |
| **Density** (~106 parts both sides, 32 × 32 mm) | routing channels + room for pours | **MED–HIGH** |
| **Thermal** (no airflow; TP4056 / LDO / FETs) | copper mass to spread heat | **MED** (less Cu on 2-layer) |

**The two hard ones are coupled:** carrying ~10 A of motor return on the *same two copper layers* that must also give the IMU/ToF a quiet ground is the crux. 4-layer solves it with a dedicated ground plane; 2-layer must solve it with **spatial partitioning + discipline**.

---

## 2. What helps 2-layer here (genuinely)
- ✅ **External antenna (IPEX):** no PCB antenna → no requirement for a solid RF reference plane. This is the decisive change vs the original 4-layer verdict.
- ✅ **Modest logic rail:** +3V3 ~400 mA peak — trivial on 2-layer.
- ✅ **Low-speed sensor buses:** SPI ≤24 MHz, I²C ≤1 MHz — routable on 2-layer with care.
- ✅ **Prototype, low volume:** hand-rework friendly; can iterate.
- ✅ **Optical-flow is optional-populate** — if dropped, density + one optical aperture ease.

## 3. What fights 2-layer here
- ❌ **10 A return path shares copper with sensor ground** → ground bounce/noise can couple into the IMU (attitude error) and ToF.
- ❌ **No internal ground plane** → bottom-layer ground pour gets **sliced by signal traces** → broken return paths, higher loop area, more EMI.
- ❌ **Density under the module + center sensors** leaves few routing channels; vias further fragment the ground pour.
- ❌ **Thermal:** only top+bottom copper to spread TP4056/LDO/FET heat (no inner planes) — worse with no airflow.

---

## 4. Can 2-layer be made to work? — mitigations

Yes — *for a prototype* — **if all of the following are applied** (this is the "how to overcome"):

1. **Spatial partition (the #1 enabler).** Split the board into a **NOISY zone** (battery/USB, charger, protection, master-latch, the 4 motor FETs + flyback + motor pads) and a **QUIET zone** (MCU, IMU, ToF, optical-flow, fuel-gauge, +3V3). Put the **star-ground tie (R37 0 Ω / GNDA↔GND)** at the single boundary point. Motor return funnels **straight back to battery−** inside the noisy zone, never crossing under the sensors.
2. **2 oz copper** (outer) for current ampacity **and** extra thermal mass. (1 oz cannot carry the motor pours at this width.)
3. **Ground flood on BOTH layers**, **heavily via-stitched** (≤2 mm pitch in the quiet zone, dense around the FET cluster and the module pad). Keep the **quiet-zone bottom pour as continuous as possible** — route quiet-zone signals on top, leave bottom as a near-solid ground island under the sensors.
4. **VSYS as a wide top-layer pour** in the noisy zone (not a thin trace); bulk 22 µF at the FET cluster; tight FET↔motor-pad↔flyback loops.
5. **Keep SPI/I²C short and entirely over the quiet-zone ground island**; never route a sensor bus across the motor zone or a ground slit.
6. **Thermal vias** under TP4056 / LDO / each FET into the opposite-side copper pour (the only heat path without inner planes).
7. **Validate on the bench** ([12](12_Validation_Test_Plan.md)): IMU noise floor & ToF stability **while motors run** — this is the gate that decides if 2-layer survives.
8. *(Optional density relief)* de-populate optical-flow for the first 2-layer spin.

**Residual risk that cannot be fully removed on 2-layer:** motor-switching noise coupling into the IMU/ToF via the shared (necessarily imperfect) ground. 4-layer's dedicated ground plane eliminates this; 2-layer only *minimizes* it.

---

## 5. Verdict

> 🔄 **2026-06-10 update — client mandates 2-layer; board size is now negotiable.** Board **area is the lever** that removes 2-layer's remaining risks (solid bottom ground, motor/sensor separation, 10 A pours, thermal). Growing the prototype to **~40–45 mm square** upgrades 2-layer from *conditional* to a **confident GO**. See **[19 §0](19_PCB_2Layer_Plan.md)**. The verdict below stands for the *32 mm* case; with size relief, 2-layer is GO.

> ### 🟡 2-LAYER = CONDITIONAL GO at 32 mm · ✅ GO with size relief (~40–45 mm) · 4-LAYER = fallback
>
> Because the antenna is **external (IPEX)**, the usual show-stopper for a 2-layer RF+sensor board is **gone**, so a **2-layer prototype is a legitimate, defensible attempt** — *provided* the **spatial partition + 2 oz + stitched ground-flood + star-ground + bench validation** in §4 are all applied. It is **not** a no-risk choice: the ~10 A motor return sharing copper with the MEMS-sensor ground is a real coupling risk that **must be validated** (IMU/ToF noise under motor load).
>
> **4-layer remains the engineering-correct, low-risk choice** (dedicated GND plane = clean sensor reference + motor-noise isolation + a power layer for 10 A + thermal spreading), and at proto quantities the cost delta is small.

### Decision rule
- **If the client mandates 2-layer (cost):** proceed 2-layer with **all** §4 mitigations; treat the **IMU/ToF-under-motor-load bench test as a hard gate**. If it fails, escalate to 4-layer — the placement/floorplan ([18](18_PCB_Placement_Routing_EMI.md)) is designed to carry over unchanged.
- **If cost allows:** build **4-layer** now (stackup in [08 §3](08_PCB_Design_Plan.md)) and remove the risk.

### If 2-layer is chosen — the non-negotiables (summary)
2 oz Cu · spatial noisy/quiet partition · star ground at one point · ground flood both sides, via-stitched · VSYS pour + tight motor loops · sensor buses only over the quiet ground island · thermal vias under hot parts · **bench-validate IMU/ToF under motor load**.

> **My recommendation as the reviewing engineer:** attempt the **2-layer prototype** (the external antenna makes it viable and it honors the client's cost goal), built to the §4 rules, **with 4-layer as the pre-agreed fallback** if validation shows sensor-noise coupling. Layout floorplan and routing/EMI rules: see [18](18_PCB_Placement_Routing_EMI.md).
