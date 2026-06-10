# 19 — 2-Layer PCB Execution Plan (Light Dome prototype)

**Decision:** build the prototype on **2 layers** (client cost goal; viable because the antenna is
**external/IPEX** — see [17 Layer Verdict](17_PCB_Layer_Stackup_Verdict.md)).
**Board:** 32 × 32 mm · 0.8 mm · **2 oz copper both sides**.
**Cross-refs:** [17](17_PCB_Layer_Stackup_Verdict.md) · [18 Floorplan/EMI](18_PCB_Placement_Routing_EMI.md) · [10 Routing](10_Routing_Guide.md) · [05 Power](05_Power_Architecture.md) · [12 Validation](12_Validation_Test_Plan.md)

> This plan supersedes the "4-layer mandatory" note in [08 §2](08_PCB_Design_Plan.md) **for the prototype** (that note pre-dated the external-antenna change). 4-layer is retained as the **fallback** (§9) if the validation gate (§8) fails.

---

## 0. Board-size relief — the lever that makes 2-layer LOW-RISK (client: 2-layer is mandatory)

**Client requires 2 layers; board size is now negotiable for the prototype.** Use the size to buy
back everything 2-layer normally costs. With more area, 2-layer moves from *conditional* to a
**confident GO**:

| Use the extra area to… | Effect |
|---|---|
| Route **almost all signals on TOP (L1)** → leave **L2 a near-solid GROUND plane** | a 2-layer board that *behaves* like it has a ground plane → clean MEMS-sensor reference |
| **Physically separate** the noisy (motors/power) and quiet (MCU/sensors) blocks with a wide ground corridor | near-4-layer motor→sensor isolation |
| **Wide 2 oz VSYS/GND pours** for the 10 A path without competing with signals | low-impedance power + return |
| **Spread the hot parts** (TP4056, U7/U10 LDOs, 4 FETs) over more copper | better thermal (no airflow, no inner planes) |

**Recommended prototype size:** **~40–45 mm square (1600–2000 mm²)** — ≈1.5–2× the 32 mm area
(component footprints sum to only ~640 mm², so this leaves L2 mostly free for ground).
**Hard ceiling = sphere internal diameter** (client/mechanical input — confirm the max board that
fits the sphere). Pick the largest allowed, up to ~45 mm.
**Later revision** can shrink back toward the 25 mm cost-down target once 2-layer is validated (§8).

> With this size relief the external-antenna design has **no remaining structural blocker to 2-layer** —
> ground, current, thermal and routing are all satisfied by area + the partition below.

---

## 1. Stackup (2-layer, 0.8 mm, 2 oz)
```
L1 (TOP)    2oz Cu : components + signals + VSYS pour (noisy zone) + quiet-zone signal routing
   core     ~0.8 mm FR-4
L2 (BOTTOM) 2oz Cu : GROUND FLOOD (priority, near-solid under the quiet zone)
                     + the 2 down-facing optical sensors (centre) + motor return + minimal signals
```
- **No inner planes** → the **bottom copper IS the ground reference**; protect its continuity.
- **2 oz** is mandatory here for the 10 A motor current **and** for thermal mass (no inner copper to spread heat).
- Confirm the fab supports **2-layer / 2 oz / 0.8 mm**, min trace/space (target **≥0.15 mm/0.15 mm**), via **0.3 mm drill** ([11](11_Manufacturing_Guide.md)).

## 2. Layer assignment rules
- **Quiet-zone signals route on TOP (L1)** so the **bottom (L2) stays a solid ground island** under the MCU/IMU/ToF/optical-flow. *Do not slice the bottom flood under the sensors.*
- **IMU on TOP**, sitting over the solid bottom ground island → clean reference.
- **Optical-flow + ToF on BOTTOM** (must face down) — their pads + the two aperture cut-outs are the only permitted interruptions of the centre flood; keep them local.
- **Noisy zone:** **VSYS = a wide TOP pour**, **GND = the BOTTOM flood**; both large-area, heavily via-stitched.

## 3. Ground strategy (the make-or-break of a 2-layer build)
- **Flood L2 with GND everywhere**; flood unused L1 areas with GND too; **stitch with vias ≤2 mm pitch** in the quiet zone and densely around the FET cluster, USB, and module pad.
- **Star ground:** the motor/battery return (noisy) and the sensor/logic ground (quiet) meet at **exactly one point** — the **R37 0 Ω GNDA↔GND tie**. Place R37 at that boundary.
- **Motor return funnels straight to battery−** inside the noisy zone; it must **never** pass under the IMU/ToF/optical-flow.
- Every IC decap and the module EP get **their own ground vias** to L2.

## 4. Power & current on 2 layers
- **VSYS (≤10 A peak, transient):** top pour in the noisy zone, mirrored by the L2 GND flood, **via-stitched** (each 0.3 mm via ≈0.5–1 A → use many in parallel). Bulk **C26/C27 22 µF at the FET cluster**.
- **Motor M1..M4 (~5 A/ch):** wide top traces/pours, **tight FET↔pad↔flyback loop**, sized per the 2 oz table below.
- **+3V3 (~0.4 A):** local top pour/island in the quiet zone; **C8/C9/C10 at the LDO out**.
- **VBUS (≤3 A charge):** ≥0.6 mm; bulk + ESD at USB.

### Trace-width table — **2 oz**, ~10 °C rise (≈0.55× the 1 oz widths in [10 §5](10_Routing_Guide.md))
| Current | 2 oz width | Use |
|--------:|-----------|-----|
| 0.5 A | ~0.15 mm (use 0.25 mm min) | signals/3V3 stubs |
| 1 A | ~0.2 mm (use 0.3 mm) | VBUS-ish |
| 2 A | ~0.45 mm (use 0.6 mm) | per-motor light |
| 4–5 A | ~1.0–1.2 mm | **per motor channel** |
| 10 A peak | **pour/flood + via array** | VSYS/GND (never a trace) |

## 5. Placement
Use the **floorplan in [18 §2–§3](18_PCB_Placement_Routing_EMI.md)** verbatim — it was drawn for this
2-layer partition. Anchors: optical-flow dead-centre bottom, ToF adjacent, IMU at CoM (top),
module top edge (antenna out), USB opposite. Noisy zone (USB/charger/protection/latch/motors)
bottom-ward; quiet zone (MCU/sensors) top-ward; **R37 star tie at the boundary**. Decaps against pins.

## 6. Routing order
**Power/motor → decoupling loops → USB D± → SPI(IMU+flow) → I²C → control(PWM/WS/EN…) → GND flood + stitch → DRC/Check-Nets.** (Detail + rationale in [18 §4](18_PCB_Placement_Routing_EMI.md).)

## 7. Thermal (no inner planes, no airflow)
- **Thermal vias** under **TP4056, both LDOs (U7/U10), and each motor FET** → into the L2 ground flood (the only heat path).
- Generous **copper pour around each FET**; spread the 4 FETs (don't cluster heat).
- Cap charge current at **≤0.6 A** (R3 = 2 kΩ → ~0.58 A) to bound TP4056 heat.
- If a single AO3400A runs hot at the 2-motor peak → populate the **DNP parallel FET** option.

## 8. ✅ Validation gate (decides whether 2-layer survives)
After fab + assembly, on the bench ([12](12_Validation_Test_Plan.md)):
1. **IMU noise floor with motors OFF vs at hover PWM** — gyro/accel noise must not degrade meaningfully.
2. **ToF ranging stability with motors running** — no excess jitter/dropouts.
3. **+3V3 droop under Wi-Fi TX + ToF VCSEL** (LDO headroom R-06).
4. **Thermal camera** under sustained hover load (FETs, LDO, TP4056).
5. **Protection trip** (OV/UV/OC) functional.

**Pass → 2-layer confirmed. Fail (esp. IMU/ToF noise) → spin 4-layer (§9).**

## 9. Fallback: 4-layer (pre-agreed trigger)
If §8.1/8.2 fail, move to the **4-layer stackup in [08 §3](08_PCB_Design_Plan.md)** (Sig / **GND plane** /
PWR / Sig). **Placement and net list carry over unchanged** — only the stackup + ground/power
strategy change, so the respin is low-effort. Dedicated GND plane removes the motor→sensor coupling.

## 10. Build checklist
- [ ] Confirm fab: 2-layer · 2 oz · 0.8 mm · ≥0.15/0.15 mm · 0.3 mm via.
- [ ] Board outline 32 × 32 mm (round corners for sphere); two optical apertures + module keep-out.
- [ ] Place to the [18] floorplan (script-assisted placement OK; see [18 §6]).
- [ ] Net classes + 2 oz widths (§4); VSYS/GND as pours.
- [ ] Route in the §6 order; tight flyback loops; decaps at pins.
- [ ] Flood GND both sides; **via-stitch**; R37 star tie at the boundary.
- [ ] DRC + Check Nets vs [net_connection §19](net_connection.md).
- [ ] Fab + assemble → **run §8 validation gate** → confirm 2-layer or trigger 4-layer.

## 11. Risk register (2-layer-specific)
| Risk | Severity | Mitigation | Gate |
|---|---|---|---|
| Motor switching noise → IMU/ToF (shared ground) | **HIGH** | partition + star ground + solid L2 island under sensors | §8.1/8.2 |
| 10 A return on 2 layers | MED | 2 oz + VSYS top pour / GND bottom flood + via arrays | §8.4 |
| Thermal (no inner Cu, no airflow) | MED | 2 oz + thermal vias + spread FETs + ≤0.6 A charge | §8.4 |
| Routing completion at density | MED | quiet signals on top, keep L2 flood solid; de-pop optical-flow if needed | DRC |
| Ground flood fragmentation | MED | route quiet signals on TOP only; minimal bottom signals | Check-Nets |

> **Bottom line:** a 2-layer Light Dome prototype is achievable with **2 oz + strict quiet/noisy
> partition + star ground + bench validation**. The plan keeps a **low-effort 4-layer fallback** so
> the only thing 2-layer risks is one respin if the sensor-noise gate fails — not the schedule.
