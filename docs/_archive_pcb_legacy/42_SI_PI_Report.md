# 42 — Signal & Power Integrity Review (4-Layer, 55.1 × 35.1 mm)

> Finishing-review (not a redesign) of `kicad/route_tools/work/finalize/board.kicad_pcb`
> on **real geometry** (`pcbnew` + `kicad-cli pcb drc`, 2026-06-29). Builds on and extends
> docs/33 (engineering model), docs/36 (routing lessons), docs/37 §3.3 (SI/PI), docs/38
> (finish/verdict). Scope: USB D± diff pair, SPI/I²C routing + return, motor power-pour
> impedance, decoupling. **Ground-truth DRC at review: `viol=6 open=0 shorts=0` (5 USB-C
> solder-mask bridges + 1 U7.1 starved thermal — both documented non-functional).**

Stackup (no custom `(stackup)` block in the board → JLCPCB default JLC04161H-7628, 1.6 mm):
**F.Cu sig / In1.Cu solid GND plane / In2.Cu sig+power / B.Cu sig**, with F→In1 ≈0.21 mm
prepreg, In1→In2 ≈1.065 mm core, In2→B ≈0.21 mm prepreg. **Consequence that drives this whole
review:** F references the solid In1 GND plane (good); **In2 and B reference each other** across
0.21 mm (both carry signal + power + GND fill), so In2/B traces only have a clean return where
GND copper happens to sit on the adjacent inner/bottom layer.

---

## Verdict: **CONDITIONAL**
Board is **electrically complete and manufacturable** (0 unrouted / 0 shorts / 0 functional DRC).
No SI/PI defect breaks function. The items below are reliability/margin improvements; **one
violates the project's own hard rule (HF decap ≤2 mm) on the WiFi MCU** and is the single
recommended fix-before-fab. All signal speeds are low (SPI ≤24 MHz, I²C 400 kHz, WS2812 800 kHz,
USB **Full-Speed 12 Mbps**, motor PWM ~20 kHz), so the broken-return/impedance items are tolerable
but should be tightened for a robust production build.

---

## 1. USB D+/D− differential pair — FUNCTIONAL, geometry not ideal
Path: `USBC1`(A6/B6,A7/B7) → `D6`(USBLC6 ESD) → `U4.26/.27` (ESP32-C3).

| Net | Length | Vias | Layers | Return reference |
|---|---|---|---|---|
| **USB_DM** | 18.0 mm | **0** | F.Cu only | solid In1 GND plane — **clean** |
| **USB_DP** | 22.2 mm | **3** | F 14.1 / In2 4.2 / B 3.9 | F→In2→B detour, reference changes 3× |

- **Skew DP−DM = 4.2 mm** (~28 ps). Negligible for FS USB (83 ns bit, ~4 ns edges).
- **DP is not a coupled pair** — it leaves F and tunnels through In2/B while DM stays on F, so
  there is no controlled 90 Ω geometry on DP at all. Two of DP's three vias are **4.0 mm and
  4.6 mm from the nearest GND stitch via** → return-current discontinuity at each transition, and
  the DP detour **clips the SW corner of the GNDA analog island** (docs/37 §3.1 risk, confirmed:
  DP vias at (138.4,112.3)/(141.3,108.4) border the island).
- **Impedance:** the pair width was never tuned and no stackup is declared. For w=s=0.20 mm F-microstrip
  over In1 at 0.21 mm, Zdiff ≈ **~100–103 Ω** (target 90 Ω) — and undefined on the DP detour.
- **Why not critical:** ESP32-C3 USB is Full-Speed (12 Mbps); it enumerates/programs fine over a
  broken 90 Ω. **Recommended (not blocking):** re-route DP **coupled with DM on F.Cu over In1**,
  drop the 3-via detour, target w≈0.25 mm / s≈0.20 mm for ~90 Ω, keep it off the GNDA island. This
  matches docs/37's "#1 SI fix" and is the right move if the board ever goes to a USB-HS part.

## 2. SPI (IMU U8 + optical-flow U5) & I²C (ToF U1 / fuel-gauge U6 / expander U7) — ACCEPTABLE
- **SPI** SCLK 39.3 / MISO 37.5 / MOSI 37.7 mm — **well length-matched (<2 mm spread)**, shared
  bus U4↔U5↔U8 with separate CS (IMU_CS, OF_CS). Mostly on **In2** (SCLK 30.8 mm), which references
  B.Cu beneath; in the sensor region B is GND fill, so the return is GND — acceptable.
- **I²C** SDA 57.1 mm / SCL 63.9 mm (6 vias) — long and via-heavy but **400 kHz, DC-like**; SI is
  a non-issue. Pull-ups present (expander block). No action.
- **Return discontinuity:** SPI/CS vias sit **4.5–6.6 mm from the nearest GND stitch via**. At
  ≤24 MHz (critical length ≫ board) this is tolerable; for margin, add a GND stitch via within
  ~1–2 mm of the SPI_SCLK layer-transition vias if the cluster is ever touched.
- **Crosstalk (carried from docs/37 §3.3, re-measured):** gate-drive/PWM run parallel to SPI/INT
  at **P_GATE↔SPI_SCLK 0.64 mm, Q4_G↔OF_CS 0.65 mm, Q4_G↔TOF_INT 0.62 mm**. Gate edges are slowed
  by the 47 Ω gate-R, so injection is bounded, but **widen these to ≥3× trace (≥0.6 mm edge-edge)
  or interpose GND** in the motor↔sensor band before a production run.

## 3. Power-pour impedance for motor current (~10.5 A peak stall) — ADEQUATE, two margin items
Topology is sound: **BAT+ on a 724 mm² In2 pour → Q6 (FS8205A) → VSYS on a 310 mm² B pour →
CN5-8 motor-power pads (all coplanar on B)**, GND return on the solid In1 plane. Because the
high-current devices (Q6, CN5-8) and the VSYS pour are **coplanar on B.Cu, current flows in-plane —
no via is in the main 10.5 A path** (the low "vias-near-pad" counts are not chokepoints).
- **M1–M4 switched drains = 0.8 mm / 1 oz** carry ~2.0 A at +10 °C; per-channel can reach ~2.6 A
  (≤2 motors) → ~17 °C rise. Transient (stall), short traces — OK, but **widen to 1.0 mm** for
  continuous-stall margin (docs/37 §3.2, docs/36 L3).
- **VSYS B-pour is the smaller pour (310 vs BAT+ 724 mm²)** and was flagged congested; verify no
  pour neck <2 mm between Q6.3 and CN5-8 after any edit. Drop ≥2 stitch vias from the B VSYS pour
  to the In2/F VSYS copper at CN5-8 to parallel the path.
- BAT+/VBUS bulk (22 µF C1/C2 at VSYS, 10 µF C27/C29 at VBUS/BAT+) correctly placed at the
  charger/protection. Flyback loops (SS54 D1-4 co-located with FETs) are tight — good di/dt.

## 4. Decoupling — ONE real defect: the ESP32-C3 has no local 3V3 bypass
`+3V3` is **trace-routed** (137 mm, 6 vias — not a plane), so each load's HF bypass must be local.
Per-IC nearest **same-net** decap (real geometry):

| IC | 3V3 pin | nearest +3V3 decap | dist |
|---|---|---|---|
| **U4 ESP32-C3** | U4.3 (127.1,101.6) | C15 (100 nF) / C8 (10 µF) | **16.3 mm / 22.3 mm** ❌ |
| U8 IMU | U8.5/.8 | C8 10 µF | 1.8–2.0 mm ✓ |
| U1 ToF | U1.1/.11 | C33/C17 100 nF | 2.2–2.8 mm ✓ |
| U7 expander | U7.16 | C7 100 nF | 2.4 mm ✓ |
| U5 optical | U5.3/.7 | C7/C15 100 nF | 3.1–4.0 mm △ |
| U9 1V8 LDO | U9.1/.5 | C18 / C20 | 3.9–5.4 mm △ |
| U11 DW01A | U11.5 | C31 100 nF | 1.9 mm ✓ |

- **U4's single 3V3 pin (U4.3) has its nearest 100 nF 16.3 mm away and nearest 10 µF 22.3 mm away.
  C16 next to U4 is the EN reset cap (net EN), not a bypass.** This **violates the project's stated
  hard rule "decap ≤2 mm"** and Espressif's ESP32-C3-MINI layout guidance, on the one device that
  pulls bursty ~300–350 mA radio-TX current. The module's internal bypass means it will likely
  **function** (computed rail droop <1 %: ~19 mV IR + ~8 mV L·di/dt at 22 mm), so this is **HIGH,
  not a hard functional blocker** — but it is the correct fix-before-fab and the one must_fix below.
  All 12 of the +3V3 caps were pooled into the sensor cluster (x142-156); the left/MCU zone
  (docs/33 "B decaps") got none.
- U5/U9 at 3–5 mm are acceptable for their currents; tighten opportunistically only.

---

## Must-fix (Recover phase)
1. **Relocate one redundant +3V3 100 nF (e.g. C13) to ≤2 mm of U4.3** and keep a 10 µF (C8) within
   ~5 mm, re-stitching the short +3V3 + GND. The sensor cluster has 7× 100 nF on +3V3 (more than its
   4 sensors need), so one can be spared without de-coupling a sensor. Bounded single-part move on the
   B side near U4; **must re-run `drc.sh` to confirm 0 unrouted / 0 shorts is preserved.**

## Recommended (non-blocking, for production robustness)
- Re-route **USB_DP coupled with DM on F over In1** (drop the 3-via detour, target ~90 Ω, off GNDA).
- Widen **M1–M4 drains 0.8→1.0 mm**; add ≥2 VSYS stitch vias at CN5-8.
- Increase **gate/PWM ↔ SPI/CS/INT spacing** to ≥0.6 mm (or interpose GND) in the motor↔sensor band.
- Add a GND stitch via within ~1–2 mm of SPI_SCLK transition vias if the sensor cluster is reopened.

**Bottom line:** SI/PI is sound for this Full-Speed / low-clock, motor-driver product. The board is
fab-safe today; the single decoupling relocation restores the MCU power-integrity margin the
project's own rules require.
