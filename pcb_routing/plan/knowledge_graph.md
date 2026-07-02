# Routing Feasibility Knowledge Graph — Light Dome 40×55 4-Layer

🔄 **2026-07-02** — Phase-4 feasibility/congestion analysis, assembled from the reviewed feasibility-agent output. **Verdict: READY_WITH_CAUTIONS · routability 78/100 · zero findings require a part move → PLACEMENT REMAINS FROZEN.**

**Sources:** `pcb_routing/baseline/net_pad_map.json` (393 pad→net joins, exact geometry), `placement_live_mm.json` (108 parts), `pcb_routing/baseline/BASELINE.md` (frozen 2026-07-02). Current/thermal numbers cited from `docs/05_Power_Architecture.md`. All geometry computed via Python over the baseline JSONs. **No routing performed. No part moved.**

**Layer semantics (verified from pad layer IDs vs part side):** `L1 = F.Cu (TOP)`, `L2 = B.Cu (BOTTOM)`, `L12 = through-hole`. Stackup planes: **In1 = GND**, **In2 = VSYS**. `+3V3` has no dedicated plane (In2 is VSYS) → routing must give it an **outer-layer pour or an In2 split** (flagged; resolved downstream as B.Cu pour — docs/47 §3/§7 C5).

> ✅ **RESOLVED (R2-F12):** the `block_bundles`, `congestion_zones`, and `via_hotspots` machine payloads are now embedded in **§7b** (alongside `net_forecast` in §7). The knowledge-graph deliverable is self-contained for a downstream consumer.

---

## 1. Routing knowledge graph — functional blocks & net bundles

Blocks (from placement, mm, y-up; y=0 = USB edge, y=55 = motor edge):

| Block | Parts | Side | Extent (x,y) |
|---|---|---|---|
| **USB** | USBC1, D6(ESD), C27/28/30(VBUS) | TOP | x15–24, y1–11 |
| **DOME/STATUS** | U2,U3(WS2812B), R11, D7–D9, R36–38 | TOP | x6–31, y1–6 |
| **MCU** | U4 ESP32-C3, C13–C16, R14–R16 | TOP+BOT decaps | x4–16, y9–20 |
| **I2C HUB** | U7 PCF8574T, R34/R35 | TOP | x26–33, y8–18 |
| **SENSORS (analog)** | U5 PMW3901, U8 IMU, U12 ToF, U9 1V8 LDO + decaps | **BOTTOM** | x6–24, y25–38 |
| **POWER/CHARGE** | U10 TP4056, U6 gauge, U11 DW01A, Q5, Q6, U13 LTC2954, LDO1, BT1/BT2 | TOP | x25–40, y15–42 |
| **MOTORS** | Q1–Q4, D1–D4(SS54), R1–R8, C3–C6, CN1–CN8 | TOP | x4–34, y42–53 |

**Bundles (corridor + flow):** the dominant cross-board flows are (a) **MCU south-edge → BOTTOM sensor cluster** (SPI+CS+INT, 8 nets, one via each), (b) **I2C spine** spanning x4→36 (U4↔U7↔U12↔U6), (c) **4 long vertical PWM runs** MCU→gate row (up to 46.9 mm), (d) **U7 expander fan-out** (9 slow control nets radiating from x28,y13), (e) **VSYS motor-power band** y40–53.

## 2. Congestion map (5×5 mm grid; score = pad count + net-bbox passes)

Score grid (row y0 = USB edge, row y50 = motor edge):

```
      x0   x5   x10  x15  x20  x25  x30  x35
y0     0    7   10    4    4   11    4    0
y5     0   10   14   19   21    6    4    1
y10    8   12    9   21   20    9   11    3
y15    8   22*  20   18   17   13    9    5
y20    5   10   12   12    8   10   14   13
y25    7   14   18   24** 15   18   13    4
y30    7   22*  10    8    5   12   13    5
y35    1    3    4   11   10   14   14    6
y40    0    8    5   10   12    7    8    3
y45    0    8    6    8    8    6    6    0
y50    0    2    3    2    2    3    2    0
```

`**` = board peak (sensor band), `*` = secondary peaks (MCU escape / IMU).

The motor gate-drive row (y40–48) is **lower** than feared (peak 8–12) — CN/Q/D/R are evenly pitched across the full 40 mm width, so it is NOT a hot zone; the real heat is the **sensor band (y25–32)** and the **USB/MCU/I2C stack (y5–20)**.

## 3. Via hotspots (layer changes + plane drops)

Total layer-transition + plane-drop density peaks are all in the **MCU↔sensor crossing corridor**. 15 signal nets are mandatory TOP↔BOTTOM crossings (MCU on TOP, sensors on BOTTOM) — each needs ≥1 signal via; the SPI/I2C/sensor-control set concentrates ~40 signal+plane vias into x5–24 / y15–32.

## 4. Via estimate (ballpark)

| Category | Count | Basis |
|---|---|---|
| GND (In1) plane drops | ~84 | 1 via per non-TH GND pad |
| VSYS (In2) plane drops | ~24 (+~10 current-parallel) | 1/pad + parallel vias at CN/Q6/D5 for 10.5 A |
| +3V3 pour interconnect | ~36 | 1/pad if outer pour / In2-split |
| GNDA island | ~10 | mostly L2; only 4 L1 pads + R33 tie need vias |
| +1V8 / BAT+ / VBUS pours | ~15 | local pours, few drops |
| Signal layer-change vias | ~17 | 15 mixed-layer trace nets |
| GND/VSYS plane stitching (λ/20 ≈ 5 mm) | ~50 | 2200 mm² minus keep-outs |
| **TOTAL** | **~250–300 (nominal ~270)** | |

> ✅ **RESOLVED (R1-F3, R1-F4):** the PWM under-forecast (**+8** B.Cu via-under detours across the F.Cu VSYS head-pour) and the SPI under-forecast (**+6–11** near-pad vias for the hard <3 mm B.Cu-stub rule) are now budgeted — total revised to **~270–320** (see `route_sequence.json` `via_budget` and docs/47 §14).

## 5. High-current loops (cite `docs/05_Power_Architecture.md`)

- **VSYS peak ≈ 10.5 A** (4 motors stall + Wi-Fi TX + LEDs) [05 §6, §7]. Per channel up to ~4–5 A (2 motors/ch) [05]. VSYS is the In2 plane (24 pads, spans whole board y2→52.8).
- **Motor switching loops (excellent):** flyback SS54 sits **2.77 mm** from every FET drain (M1–M4 identical), well inside the ≤3 mm rule (L5). Loop = Qx.drain(Mx) → Dx.1(Mx) → Dx.2(VSYS) → Cx(VSYS decap) → back. Routing MUST keep this Mx-node copper tight on F.Cu and the FET **source→GND return directly into In1 under Qx.source** (Qx.2 at y42.8, ~1 mm from drain) to minimise di/dt loop area.
- **Battery discharge path (10.5 A):** BT1(BAT+,37,24.5) → Q6 P-FET(32–34, 38.5–39.5) → VSYS. This is a **~15 mm diagonal on the crowded TOP-right** and carries FULL system current — needs a wide BAT+ pour, not a trace. **B- return:** BT2(37,28) → Q5 FS8205 → U11 DW01A → GND (also 10.5 A).
- **Charge loop (~0.58 A):** VBUS → TP4056 U10 → BAT+ [05: Ichg 0.58 A @ Rprog 2 kΩ]. Low current, easy.

## 6. Sensitive analog domain

- **GNDA island: 26 pads, bbox x4.2–23.7 / y21.8–37.7 (≈310 mm²).** Owners: U5(3), U8(6), U12(5), U9(1), decaps C7/C8/C17–C24. Almost all on **B.Cu (L2)** → implement GNDA as a **B.Cu island pour under the sensors**, with **single-point tie at R33 (0 Ω, L2, x11.0 y20.3↔21.8)** at the island's north edge — clean star topology.
- **Optical apertures (BOTTOM, keep FoV clear):** PMW3901 ring c(13.5,27.5) r5.5; ToF ring c(20.0,27.5) r4.7. **31 sensor pads sit inside the rings** — this is inherent to bottom-mounted sensors; their B.Cu escape traces are unavoidable. **CAUTION:** do NOT drop stitching/signal vias into the **ToF FoV cone center**; keep the GNDA pour continuous under both sensors for return-path integrity. *(Downstream resolution C2: the operative copper/via keep-out is the r2.5 FoV cone per sensor; r5.5/r4.7 = sphere-shell window — see `optical_sensor_review.md`.)*
- **+1V8** (PMW3901 core only) is isolated: 4 pads all on L2 in x16.7–18.3 / y28.8–37.7 — keep as a tiny local L2 pour by U9/U5, not a plane.

## 7. Per-net forecast (embedded payload)

```json
{
 "net_forecast": [
  {"net":"GND","pins":90,"airwire_mm":82.8,"difficulty":"PLANE","plane_or_trace":"In1 GND plane","via_est":84,"critical":false},
  {"net":"VSYS","pins":24,"airwire_mm":73.4,"difficulty":"PLANE","plane_or_trace":"In2 VSYS plane","via_est":34,"critical":true},
  {"net":"+3V3","pins":36,"airwire_mm":70.0,"difficulty":"PLANE","plane_or_trace":"+3V3 pour (outer / In2-split)","via_est":36,"critical":false},
  {"net":"VBUS","pins":10,"airwire_mm":45.1,"difficulty":"PLANE","plane_or_trace":"VBUS pour","via_est":8,"critical":true},
  {"net":"BAT+","pins":13,"airwire_mm":31.3,"difficulty":"PLANE","plane_or_trace":"BAT+ pour (10.5A)","via_est":13,"critical":true},
  {"net":"GNDA","pins":26,"airwire_mm":35.5,"difficulty":"PLANE","plane_or_trace":"GNDA B.Cu island","via_est":10,"critical":false},
  {"net":"+1V8","pins":4,"airwire_mm":16.4,"difficulty":"PLANE","plane_or_trace":"+1V8 local L2 pour","via_est":4,"critical":false},
  {"net":"I2C_SDA","pins":5,"airwire_mm":46.2,"difficulty":"HIGH","plane_or_trace":"trace","via_est":2,"critical":false},
  {"net":"I2C_SCL","pins":5,"airwire_mm":36.7,"difficulty":"HIGH","plane_or_trace":"trace","via_est":2,"critical":false},
  {"net":"PWM4","pins":2,"airwire_mm":46.9,"difficulty":"MED","plane_or_trace":"trace","via_est":0,"critical":false},
  {"net":"LED_CHG","pins":2,"airwire_mm":40.3,"difficulty":"MED","plane_or_trace":"trace","via_est":0,"critical":false},
  {"net":"PWM3","pins":2,"airwire_mm":38.6,"difficulty":"MED","plane_or_trace":"trace","via_est":0,"critical":false},
  {"net":"PWM2","pins":2,"airwire_mm":36.0,"difficulty":"MED","plane_or_trace":"trace","via_est":0,"critical":false},
  {"net":"PWR_BTN_N","pins":2,"airwire_mm":35.8,"difficulty":"MED","plane_or_trace":"trace","via_est":0,"critical":false},
  {"net":"WS_DIN","pins":2,"airwire_mm":34.8,"difficulty":"MED","plane_or_trace":"trace","via_est":0,"critical":false},
  {"net":"PWR_INT","pins":3,"airwire_mm":29.9,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"PWR_KILL","pins":3,"airwire_mm":28.6,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"TOF_INT","pins":3,"airwire_mm":26.5,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"TOF_XSHUT","pins":3,"airwire_mm":25.0,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"IMU_CS","pins":3,"airwire_mm":23.9,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"SPI_MISO","pins":3,"airwire_mm":22.2,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"SPI_MOSI","pins":3,"airwire_mm":21.7,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"OF_INT","pins":2,"airwire_mm":21.3,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"SPI_SCLK","pins":3,"airwire_mm":21.2,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"OF_CS","pins":3,"airwire_mm":19.6,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"B-","pins":5,"airwire_mm":18.9,"difficulty":"MED","plane_or_trace":"trace/pour (10.5A)","via_est":0,"critical":true},
  {"net":"IMU_INT","pins":2,"airwire_mm":17.6,"difficulty":"MED","plane_or_trace":"trace","via_est":1,"critical":false},
  {"net":"USB_DM","pins":5,"airwire_mm":17.2,"difficulty":"MED","plane_or_trace":"trace (90Ω diff)","via_est":0,"critical":true},
  {"net":"USB_DP","pins":5,"airwire_mm":15.7,"difficulty":"MED","plane_or_trace":"trace (90Ω diff)","via_est":0,"critical":true},
  {"net":"M1","pins":4,"airwire_mm":12.8,"difficulty":"MED","plane_or_trace":"trace (4-5A)","via_est":0,"critical":true},
  {"net":"M2","pins":4,"airwire_mm":12.8,"difficulty":"MED","plane_or_trace":"trace (4-5A)","via_est":0,"critical":true},
  {"net":"M3","pins":4,"airwire_mm":12.8,"difficulty":"MED","plane_or_trace":"trace (4-5A)","via_est":0,"critical":true},
  {"net":"M4","pins":4,"airwire_mm":12.8,"difficulty":"MED","plane_or_trace":"trace (4-5A)","via_est":0,"critical":true},
  {"net":"PWM1","pins":2,"airwire_mm":29.3,"difficulty":"LOW","plane_or_trace":"trace","via_est":0,"critical":false},
  {"net":"remaining_28_control_nets","pins":"2-3","airwire_mm":"<24","difficulty":"LOW","plane_or_trace":"trace","via_est":0,"critical":false}
 ],
 "total_via_est": 270,
 "total_via_range": "250-300",
 "routability_score": 78
}
```

## 7b. Machine payloads — block_bundles / congestion_zones / via_hotspots (R2-F12)

```json
{
 "block_bundles": [
  {"block": "USB",         "parts": ["USBC1","D6","C27","C28","C30"], "side": "TOP", "bbox": [[15,1],[24,11]], "bundle": "USB_DP/USB_DM diff pair + CC1/CC2 + VBUS caps -> D6 inline ESD -> U4.26/27", "corridor": "F.Cu y6-18 over solid In1, north of GNDA island"},
  {"block": "DOME_STATUS", "parts": ["U2","U3","R11","D7","D8","D9","R36","R37","R38"], "side": "TOP", "bbox": [[6,1],[31,6]], "bundle": "WS_DIN->R11->U2->WS_D2->U3; status LED anodes LEDPWR_A/HB_A/CHG_A", "corridor": "USB-edge strip"},
  {"block": "MCU",         "parts": ["U4","C13","C14","C15","C16","R14","R15","R16"], "side": "TOP+BOT decaps", "bbox": [[4,9],[16,20]], "bundle": "SPI(4/5/6)+CS south edge; I2C SDA west/SCL south; PWM1-4 IO0/1/20/21; WS_DIN IO10; USB IO18/19", "corridor": "south-edge fanout to sensors; RF/IPEX corner NW"},
  {"block": "I2C_HUB",     "parts": ["U7","R34","R35"], "side": "TOP", "bbox": [[26,8],[33,18]], "bundle": "U7 PCF8574T expander fan-out (9 slow nets: PWR_KILL/INT, CHG_STAT, FG_ALRT, TOF_XSHUT/INT, OF_INT, LED_HB) + I2C branch", "corridor": "short I2C to U4; radial slow-net fan"},
  {"block": "SENSORS_GNDA","parts": ["U5","U8","U12","U9","R33","C7","C8","C17","C18","C19","C20","C21","C22","C23","C24"], "side": "BOTTOM", "bbox": [[4.2,21.8],[23.7,37.7]], "bundle": "SPI+CS+INT from MCU (8 nets, 1+1 vias each); I2C to U12; GNDA island single-tie R33", "corridor": "single north entry at R33 (11,21.8); B.Cu escapes; r2.5 FoV voids"},
  {"block": "POWER_CHARGE","parts": ["U10","U6","U11","Q5","Q6","U13","LDO1","BT1","BT2"], "side": "TOP", "bbox": [[25,15],[40,42]], "bundle": "BAT+ discharge BT1->Q6->VSYS; B- BT2->Q5->GND; charge VBUS->U10->BAT+; P_GATE latch U13", "corridor": "right edge; In2 BAT+ island + B.Cu BAT+ bridge; F.Cu B- strip"},
  {"block": "VSYS_DIST",   "parts": ["LDO1","C36","C1","C2","C37","R21","C26","C9","C10","C32"], "side": "TOP", "bbox": [[14,37],[33,42]], "bundle": "VSYS head-pour Q6.3->C36->motor fingers + LDO1 input", "corridor": "transition band y37-41; F.Cu head pour + In2 plane"},
  {"block": "MOTORS",      "parts": ["Q1","Q2","Q3","Q4","D1","D2","D3","D4","R1","R2","R3","R4","R5","R6","R7","R8","C3","C4","C5","C6","CN1","CN2","CN3","CN4","CN5","CN6","CN7","CN8"], "side": "TOP", "bbox": [[4,42],[34,53]], "bundle": "4 byte-identical channels: PWMx->47R gate->Qx; Mx CNx->Dx->Qx.3 flyback 2.77mm; VSYS feeds CN5-8", "corridor": "pitch 7.5mm; gate row y48; connector row y52.8"}
 ],
 "congestion_zones": [
  {"zone": "sensor_band",   "grid": [15,25], "cell": "x15-20/y25-30", "score": 24, "rank": "board_peak", "driver": "MCU->BOTTOM sensor SPI/I2C/CS/INT crossing + GNDA island entry", "mitigation": "single R33 north corridor; 2nd near-pad SPI via; r2.5 FoV via-keepout"},
  {"zone": "mcu_escape",    "grid": [5,15],  "cell": "x5-10/y15-20",  "score": 22, "rank": "secondary", "driver": "U4 south-edge fanout (SPI 0.8mm pitch + PWM west + I2C)", "mitigation": "F=V preferred; PWM1/2 west, SPI drop at R33"},
  {"zone": "imu_corner",    "grid": [10,30], "cell": "x10-15/y30-35", "score": 22, "rank": "secondary", "driver": "U8 IMU B.Cu escapes into GNDA island", "mitigation": "B=H preferred; short B.Cu stubs"},
  {"zone": "usb_cc_stack",  "grid": [15,5],  "cell": "x15-25/y5-10",  "score": 21, "rank": "tertiary", "driver": "USB diff + CC + VBUS caps behind connector", "mitigation": "connector-mouth zone/mask keepout; 0.5mm-pitch fanout at 0.15/0.15"},
  {"zone": "i2c_x15_y10",   "grid": [15,10], "cell": "x15-20/y10-15", "score": 21, "rank": "tertiary", "driver": "I2C spine + MCU top decaps", "mitigation": "SDA around U4 south edge over solid In1"},
  {"zone": "motor_gate_row","grid": [10,45], "cell": "x5-30/y40-48",  "score": "8-12", "rank": "LOWER_than_feared", "driver": "evenly pitched CN/Q/D/R across full 40mm - NOT a hot zone", "mitigation": "none needed"}
 ],
 "via_hotspots": [
  {"hotspot": "mcu_sensor_crossing", "bbox": [[5,15],[24,32]], "via_density": "~40 signal+plane vias", "driver": "15 mandatory TOP<->BOTTOM signal crossings (MCU top, sensors bottom) concentrate SPI/I2C/sensor-control drops", "note": "single R33 entry (11,21.8) = the pinch; +6-11 near-pad SPI vias (R1-F4)"},
  {"hotspot": "power_corner_farms", "bbox": [[30,19],[38,42]], "via_density": "8x0.4 x3 + 6-8x0.4", "driver": "Q6.2(BAT+)/Q6.3(VSYS)/BT1 + BT2(B-) HC via farms into In2 planes/islands", "note": "the real HC bottleneck = pad->plane farms, not trace width"},
  {"hotspot": "motor_source_returns", "bbox": [[7,42],[35,43]], "via_density": "3x0.4 x4 + connector 3x0.4", "driver": "Q1-Q4 source di/dt return straight into In1 + CN5-8 VSYS feeds", "note": "vias directly under FET source pad to minimize loop area"},
  {"hotspot": "vsys_head_pour_crossing", "bbox": [[14,39],[32.5,41.7]], "via_density": "~8 PWM via-under", "driver": "PWM3/PWM4 cross the F.Cu VSYS head-pour (R1-F3)", "note": "via-under detour, NOT a slot in the 10.5A pour"},
  {"hotspot": "lambda20_stitch_grid", "bbox": [[0,0],[40,55]], "via_density": "~50-90 stitch", "driver": "GND plane stitch 5.0mm general / 3.0mm MCU-RF+edge", "note": "excludes GNDA island, optical r2.5 cones, MH r2.6, board edge"}
 ]
}
```

## 8. Verdict

**READY_WITH_CAUTIONS.** The placement is **fully routable on 4 layers** — 2 signal layers + GND/VSYS planes give enough headroom for the 54 trace nets (866 mm total HPWL, only 15 mandatory vias) and the well-partitioned quiet-left / sensors-center / power-motors-right layout. **Zero findings require a part move**, so PLACEMENT REMAINS FROZEN. The cautions are **routing-plan decisions**, not placement defects, and must be resolved before/at Phase 8. Routability score **78/100**: dense but disciplined; the sensor band and MCU escape are the pinch points, and the diff pair + motor loops are already well-placed.

### Placement changes that WOULD cut congestion (advisory only — do NOT apply)

1. If a future spin allows: rotate U4 90° or shift its SPI pins to the west edge so the MCU→sensor bundle drops straight down instead of crossing the sensor band. (Not needed for routability.)
2. Splitting the 4 PWM nets to escape on B.Cu immediately below U4 would relieve the TOP center — this is a **routing** choice, no move required.

## 9. Strategy bits this graph feeds (cross-references, deduplicated)

- **Corridors:** MCU→sensor bundle enters the GNDA island at its **north boundary near R33 (11,21)** — the single entry for all SPI/I2C/via traffic (optical rings + zero-via +1V8 + B.Cu +3V3 pour close every other approach). If routing finds this corridor infeasible → **CRITICAL finding, do NOT move parts** (docs/47 §13 playbook item 4).
- **PWM columns:** route down GND-referenced corridors, never across the sensor island (exact corridor choice is an OPEN review item — R1-F3/R2-F9, docs/47 §5/§15).
- **Pour order:** define In1/In2 planes first (manual rebuild), area pours + GND fill + stitch LAST — docs/47 §9.
- **The real HC bottleneck is pad→plane via farms, not trace width** — every high-current pad is on F.Cu; see docs/47 §4 and the via-farm schedule.
- **Congestion-driven layer preference:** F.Cu = N-S (vertical) preferred, B.Cu = E-W (horizontal) preferred (refines the tentative F=H/B=V; congestion-only, since two planes isolate F from B) — docs/47 §3.
