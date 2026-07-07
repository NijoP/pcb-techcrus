# 48 — Manual Routing Guide (bench reference for hand-routing in EasyEDA Pro)

🔄 **2026-07-02** — Everything you need to route the **live 40×55 mm 4-layer Light Dome PCB by hand** in EasyEDA Pro, distilled from the reviewed plan (`docs/47`, all 20 findings closed) + the machine artifacts. **Placement is FROZEN — do not move any part.** Full detail: [`pcb_routing/plan/route_sequence.json`](../pcb_routing/plan/route_sequence.json), [`design_rules_easyeda.json`](../pcb_routing/plan/design_rules_easyeda.json), [`trace_width_table.md`](../pcb_routing/plan/trace_width_table.md).

**Verified this session:** in EasyEDA Pro V3.2.148 the Design-Rules dialog + Copper Area / Fill Region tools do everything below; the DRC ground-truth gate is **Tools ▸ DRC** against the `LightDome-4L-JLC` ruleset (§1).

---

## 0. One-time board setup (do first)
1. **Stackup — 4 layers.** Layer Manager: 4 copper layers. Assign inner planes: **Inner1 (In1) = GND plane**, **Inner2 (In2) = VSYS plane**. Outer F.Cu + B.Cu = signal + pours. Board 1.6 mm (JLC04161H-7628: outer 1 oz, **inner 0.5 oz**).
2. **DRC ruleset.** Design Rules ▸ clone `JLCPCB Capability(Multiple Layers Board)` → save as **`LightDome-4L-JLC`**, then enter the values in §1. **Do NOT route on the live "JLCPCB Capability(Two Layers Board)" set — it's wrong for 4 layers.**
3. Keep **Inner1/Inner2 UNCHECKED** as routing layers everywhere (they are planes — never route signals on them).

---

## 1. Design Rules — exact values to enter

### Global (defaults)
| Rule | Value |
|---|---|
| Safe spacing (clearance) | **0.15 mm** |
| Min track width | **0.15 mm** (default 0.20) |
| Via | **0.30 mm drill / 0.45 mm dia** |
| Hole ↔ Hole | **0.25 mm** |
| Copper ↔ Board Outline | **0.30 mm** |
| Pour (copper-zone) clearance | **0.25 mm** |
| Solder-mask expansion | **0.0255 mm** · Paste-mask **0.0** |

### 9 net classes (Design Rules ▸ Net Class)
| Class | Nets | Track | Min | Max | Clearance | Via drill/dia |
|---|---|---|---|---|---|---|
| **GND_PLANE** | GND | 0.5 | **0.4** | 20 | 0.15 | 0.30/0.45 |
| **GNDA_PLANE** | GNDA | 0.5 | 0.3 | 20 | 0.15 | 0.30/0.45 |
| **POWER_HC** | VSYS, BAT+, B-, Q7_DRAIN | 2.8 | 0.4 | 20 | **0.20** | **0.40/0.60** |
| **POWER_MOTOR** | M1, M2, M3, M4 | **1.8** | 0.8 | 2.5 | 0.20 | 0.40/0.60 |
| **POWER** | VBUS, +3V3, DW_VDD | 0.5 | 0.3 | 20 | 0.15 | 0.30/0.45 |
| **ANALOG_PWR** | +1V8, OF_VREG | 0.3 | 0.25 | 3 | 0.15 | 0.30/0.45 |
| **USB_DIFF** | USB_DP, USB_DM | 0.25 | 0.15 | 0.3 | 0.15 | 0.30/0.45 |
| **GATE** | Q1_G–Q4_G, P_GATE, Q7_OCG, Q7_ODG | 0.25 | 0.2 | 0.4 | 0.15 | 0.30/0.45 |
| **SIGNAL** | the other 37 control/comm/status nets* | 0.2 | 0.15 | 0.5 | 0.15 | 0.30/0.45 |

\* SIGNAL = CC1, CC2, CHG_PROG, CHG_STAT, CHG_TEMP, EN, EXP_INT, FG_ALRT, I2C_SCL, I2C_SDA, IMU_CS, IMU_INT, LDO_EN, LED1_DIN, LEDCHG_A, LEDHB_A, LEDPWR_A, LED_CHG, LED_HB, OF_CS, OF_INT, PDT_T, PWM1–4, PWR_BTN_N, PWR_INT, PWR_KILL, SPI_MISO, SPI_MOSI, SPI_SCLK, TOF_INT, TOF_XSHUT, WS_D2, WS_DIN, WS_DOUT.
*(Why max-widths are 20 mm on pour classes: so EasyEDA's "max track width" check doesn't false-fail the pours.)*

### USB differential pair
Design Rules ▸ Differential Pair: **name USB, USB_DP / USB_DM, width 0.25, gap 0.15, length-tolerance 0.15 mm.** (Trombone the shorter D+ leg near U4, or waive the length-tol — FS USB @≈14 mm is electrically short.)

### GNDA isolation (set as a Plane Safe-Spacing override, NOT general clearance)
**GNDA ↔ GND = GNDA ↔ +3V3 = GNDA ↔ +1V8 = 0.50 mm** (pour-to-pour). Star-tie GNDA to GND **only at R33** (0 Ω @ 11, 21.76). Verify: deleting R33 must fully isolate GNDA.

---

## 2. Layers / stackup planes + copper pours to draw

Draw the two inner planes **first** (set rebuild = manual), then the outer pours **last** (after traces). Coordinates are mm, y-up, board (0,0)→(40,55).

| # | Pour / plane | Layer | Net | Region | Notes |
|---|---|---|---|---|---|
| 1 | GND plane | **In1** | GND | SOLID full board | **NO relief/slot anywhere** — In1 stays 100 % solid. No neck < 0.4 mm. |
| 2 | VSYS plane | **In2** | VSYS | SOLID full board **minus** the two islands below | keep ≥10 mm, never <5 mm on the battery→Q6→motor spine |
| 3 | BAT+ island | **In2** | BAT+ | rect (32,23)-(38,39) | carries BT1→Q6.2 (the B-/protection cluster blocks any F.Cu path) |
| 4 | B- assist island | **In2** | B- | rect (34.3,27)-(37.6,37.2) | under the F.Cu B- strip |
| 5 | **BAT+ bridge** | **B.Cu** | BAT+ | rect (33.5,23.5)-(38.5,39.5) | **REQUIRED** — In2 island alone is under-rated (3.15 A@ΔT20); B.Cu 1oz doubles it. Right corner is clear of B.Cu pads. |
| 6 | VSYS head pour | **F.Cu** | VSYS | rect (14,39)-(32.5,41.7) | captures Q6.3, C36, C1/C2/C9/C10/C32, LDO1.1 |
| 7 | BAT+ F assist | **F.Cu** | BAT+ | lobes (34,38)-(38,42) + (32,19)-(38,33) | Q6.2/C37/C26/R21 + charger/gauge lobes |
| 8 | B- strip | **F.Cu** | B- | rect (34.3,27)-(37.5,37.2) | BT2→Q5; avoid Q5 GND (x<34.2) & Q7_DRAIN (x32.8). **Never merge to GND.** |
| 9 | Q7_DRAIN fill | **F.Cu** | Q7_DRAIN | rect (32.3,30)-(33.3,37) | Q5.1↔Q5.8, short fat bar, no via |
| 10 | +3V3 pour | **B.Cu** | +3V3 | board-spanning leftover, **around** both optical rings | verify neck ≥1 mm after sensor escapes land |
| 11 | GNDA island | **B.Cu** | GNDA | bbox (4.21,21.76)-(23.71,37.74) | voids r2.5 at (13.5,27.5) & (20,27.5); single R33 tie; ≥0.4 mm neck around each lens void |
| 12 | +1V8 local | **B.Cu** | +1V8 | small pour (16.7,28.8)-(18.3,37.7) | U9→U5.2, **zero vias** |
| 13 | OF_VREG local | **B.Cu** | OF_VREG | tiny, U5.4↔C23/C24 | zero vias |
| 14 | GND fill | **F.Cu + B.Cu** | GND | all leftover outer area | poured LAST, stitched to In1 (§6) |

---

## 3. Via specs + high-current via farms

**Via menu:** signal/stitch **0.30 drill / 0.45 dia**; power junctions **0.40 / 0.60**. **No via-in-pad** on hand-soldered pads (CN7.1 is the one documented exception); vias ≥0.30 mm off pad edges, tented.

**Via farms (mandatory — the real high-current bottleneck is pad→plane, not trace width):**
| Node | Net | Vias |
|---|---|---|
| BT1 tab | BAT+ | **8 × 0.4** |
| Q6.2 source | BAT+ | **8 × 0.4** |
| Q6.3 drain | VSYS | **8 × 0.4** |
| BT2 tab | B- | **6–8 × 0.4** |
| Q5.6 / Q5.7 | GND | 4 × 0.4 |
| C36.1 bulk | VSYS | 4 × 0.4 |
| CN5 / CN6 / CN8 (CN7 = in-pad) | VSYS | 3 × 0.4 each |
| each Qx.2 source | GND | 3 × 0.4 (≥2 min) |
| each Dx.2 | VSYS | 2 × 0.4 |
| D5.1 | VSYS | 2 × 0.4 |
| LDO1.1 | VSYS | 1 × 0.4 |
| U10.5 | BAT+ | 1 × 0.4 |
| U2.1 / U3.1 | VSYS (LED) | 1 × 0.3 |
| **fast SPI (SCLK/MOSI/MISO)** | — | via near R33 **+ a 2nd via near each sensor pad** (keeps B.Cu stub <3 mm) |
| **PWM3 / PWM4** | — | ~2 each crossing the F.Cu VSYS head-pour (via-under, don't slot the pour) |

---

## 4. Routing sequence (route in THIS order)

1. **Inner planes first** (In1 GND solid, In2 VSYS + islands) — manual rebuild.
2. **High-current power** (manual): VSYS head pour, BAT+ F assist + **B.Cu BAT+ bridge**, F.Cu B- strip, Q7_DRAIN fill + all via farms. Lock them.
3. **Motor loops M1–M4:** one contiguous **1.8 mm** F.Cu shape CNx→Dx→Qx.3+Cx; flyback loop 2.77 mm; **zero 0.2 mm segments**; 0.8 mm only at the SOT-23 drain pad; ≥2×0.4 source vias per Qx.2 into In1.
4. **USB_DP/DM** (manual pair) — §5.
5. **+1V8 / OF_VREG** tiny B.Cu local pours, zero vias.
6. **SPI / I2C / WS_DIN** manual criticals — §5.
7. **Everything else** — autoroute in two passes (power nets VBUS/DW_VDD first, then the 36 signal nets), **Inner1/Inner2 UNCHECKED, 45°, Existing traces = KEEP**. Hand-finish the tail. (Exact net lists + keepouts in `route_sequence.json`.)
8. Whitelist **EXP_INT + WS_DOUT** (single-pad by design — no route).
9. **Ground system LAST** — §6.

---

## 5. Critical nets — route these by hand, carefully

- **USB_DP/DM** — 0.25/0.15 on **F.Cu over solid In1**, y6–18 (north of the sensor island y≥21.76). Never a via/cut between or under the pair. Skew ≤0.15 mm. **At the connector mouth**: fan the 0.5 mm-pitch pads at 45°, route at the 0.15/0.15 floor, and draw a **Copper-Area keepout + solder-mask keepout across the mouth** (this is where the prior board threw 5 mask bridges).
- **SPI (SCLK/MOSI/MISO)** — escape U4 south edge (y≈20), drop F→B via **within 3 mm of R33 (11,21.8)**, then a **2nd via near each sensor pad** so the B.Cu run over In2/VSYS is **<3 mm** (hard rule). Keep ≤13 mm. No PWM/motor net parallel >5 mm.
- **I2C** — daisy-chain **U4→U7→U6** with a short branch to **U12**, over solid In1; run SDA around U4's south edge (**not** under the RF module).
- **PWM1–4 (west/east split)** — **PWM1→R3.1 (6.257, 48.26) and PWM2→R5.1 (13.75, 48.26): WEST**, jog around SW1, F.Cu over solid In1. **PWM3/PWM4: CENTRE/EAST**, exit U4's east edge; budget ~2 B.Cu via-under each across the VSYS head-pour. **No PWM on B.Cu over the GNDA island.**
- **WS_DIN** — U4.16→R11(27.5,4.25)→U2→WS_D2→U3; route S→E(y20-21)→N(x24-27), **never the straight diagonal**, keep ≥3 mm from the USB pair.
- **Gates (Q1_G–Q4_G, P_GATE)** — short, at the FET/driver clusters; don't run parallel to SPI/USB.

### Keepouts (draw as Prohibited/keepout regions, both layers where noted)
- **Optical FoV cones:** r2.5 mm **no-via** at (13.5,27.5) and (20,27.5) — BOTH layers. (The r5.5/r4.7 rings are the shell window, not a copper keepout.)
- **M2 screws:** r2.6 mm at the four corners (3.5,3.5)(36.5,3.5)(3.5,51.5)(36.5,51.5).
- **Under the RF module (U4 body x3.4–16.6/y8.7–21.2):** no *foreign* net may cross — only U4's own nets (USB, SPI, I2C, PWM, EN, WS, CC) + its decaps C13–C16.
- **USB connector mouth:** F.Cu zone + mask keepout (above).
- **GNDA island:** no foreign net traverses it (sensor SPI/I2C/CS/INT land on their own pads).

---

## 6. Ground system (do LAST)

1. Rebuild **In1 solid GND** + **F.Cu/B.Cu GND fill** on all leftover area.
2. **Pad→In1 GND drop-vias:** ≥1 per non-TH GND pad (~86); ≥2 on every motor-FET source and protection GND.
3. **Stitch grid** (after everything else): **5.0 mm** general; **3.0 mm** in the MCU/RF zone (x2–17/y2–21) and a board-edge guard ring 1.2 mm in. **Exclusions:** inside either optical r2.5 cone, M2 r2.6, **inside the GNDA island** (a GND via there shorts GNDA↔In1 — forbidden), <0.6 mm from board edge, <1.0 mm from any pad center.
4. **GNDA is tied to GND at EXACTLY ONE point — R33.** No grid stitch inside the island.
5. Final **Rebuild-All**.

---

## 7. Acceptance checklist (the "done" bar)
- [ ] **Tools ▸ DRC against `LightDome-4L-JLC` = 0 errors** (this is ground truth). Investigate every warning.
- [ ] 100 % routed: **59/59 routable nets** (EXP_INT + WS_DOUT whitelisted).
- [ ] GND & GNDA: **0 ratlines**; **exactly one** GNDA↔GND tie (R33); delete-R33 test = full isolation.
- [ ] No In1 neck < 0.4 mm; In2 VSYS spine >10 mm (never <5 mm).
- [ ] 0 vias inside either optical r2.5 cone; USB pair skew ≤0.15 mm over continuous In1; connector-mouth mask+zone keepout present.
- [ ] No via-in-pad (CN7.1 exception); via farms placed per §3.
- [ ] Total vias ≈ **270–320**.
- [ ] Ctrl+S (autosaves to cloud too).

---

## 8. Sign-off items (not routing blockers — decide before fab)
Q6 AO3401A & Q5 FS8205A current ratings (accept-as-transient or upsize) · C36 6.3 V tantalum → swap to ≥10 V polymer/MLCC · FR-17 header/test-points absent · VL53L3CX-vs-L4CD BOM · SW1 pole-pairing · U12.2 = GNDA (recorded fixed 2026-07-01). Detail in `docs/47` §16.
