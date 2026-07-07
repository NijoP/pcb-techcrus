# LEARNING — PCB Design Fundamentals & KiCad Routing (Senior-Engineer Reference)

> **Purpose.** This is the project's design *bible* — the distilled fundamentals a 20-year
> hardware engineer applies on every board, written so the Light Dome 45×35 mm 4-layer build
> can be executed deliberately (not by blind autorouting). It complements
> `curzor-final/imports/imported-epro-1/PCB_DESIGN_RULES.md` (the JLCPCB number sheet) and the
> docs/ floor-plan/EMI files. Where a number is fab-specific it is tagged **[JLCPCB]**.
>
> **Sourcing.** Researched from KiCad official docs, IPC-2221/IPC-2152, LearnEMC / Henry Ott,
> Analog Devices, TI, Sierra Circuits, Altium, Espressif, and JLCPCB capability pages
> (2025–2026). Headline citations are collected in §14.
>
> **The one rule that contains all the others:** *every signal is a current that must return to
> its source through the lowest-impedance loop it can find.* Placement, stackup, routing,
> grounding, EMC, and ringing are all consequences of where you let that return current go.

---

## 0. The order of operations (how a board is actually designed)

A board is **placed before it is routed**, and **planned before it is placed**. Routing quality
is ~80 % decided by placement; placement is ~80 % decided by partitioning + the mechanical/edge
constraints. So the deliberate workflow is:

1. **Constraints & partition** — board size, layer stackup, edge-fixed parts (connectors,
   antenna, test points), functional blocks (power / RF / analog / digital / motor).
2. **Placement** — group by function, follow signal flow, decaps on pins, edge parts on edges,
   double-sided to fit area.
3. **Route the hard nets first** — high-speed/diff pairs, then clocks, then everything else.
4. **Pour planes / power copper**, stitch grounds.
5. **Verify** — DRC, then DFM, then EMC/current sanity, against *real geometry* (never a model).
6. **Manufacturing output** — Gerbers, drill, BOM, CPL; pre-flight on the fab's DFM tool.

A **senior engineer "places nothing over wrong"**: if a net, a footprint, or a constraint is
suspect, fix the source of truth first, then place/route. Verify on ground truth, never on the
tool's own optimistic model.

---

## 1. COMPONENT PLACEMENT — the foundation

### 1.1 Placement order (do it in this sequence)
1. **Connectors & edge-critical parts first** — USB, headers, antenna/RF, mounting holes,
   battery, switches, test points. Lock them to the edge the enclosure dictates. They constrain
   everything else, so they go down first.
2. **Main ICs** — MCU, regulators, motor drivers, sensors. Their position dictates routing.
3. **Auxiliary parts of each IC** — crystal/oscillator and **decoupling caps immediately
   adjacent** to their parent chip.
4. **Passives last** — series R, pull-ups, ESD diodes.

### 1.2 Partition by function & signal flow
- Cluster parts into **power / analog / digital / RF / motor** blocks; parts that share a VCC
  and GND belong together. Don't nest one block inside another.
- Lay the board out **input → process → output** so traces stay short and crosstalk drops.
- Keep **analog ≥ ~7.6 mm (0.3 in) from digital**; put **RF/high-frequency in a dedicated
  zone**; route power currents so they never cross sensitive analog/RF regions.
- Put **sensitive high-speed parts toward the board centre** (away from edges) to cut radiation
  and coupling. Put **noisy switchers (motors) at one end**, quiet logic at the other.

### 1.3 Decoupling capacitor placement (the make-or-break rule)
Effectiveness is set by **loop inductance**, not capacitance value.
- **100 nF per IC power pin, within 1–2 mm of the pin.** A 100 nF placed 5 cm away is useless at
  100 MHz — the trace inductance dominates.
- **> 100 MHz:** cap within **3 mm**, via-to-pad **< 0.5 mm**. Never route a trace *between* the
  cap pad and its via.
- **Value ordering:** smallest cap (0.01–0.1 µF) **closest** to the pin; bulk (1–47 µF) farther
  out. Prefer multiples of the *same* value over mixing values (mixing creates anti-resonance).
- Vias right at the pads; mount the cap on the **same side** as the IC when planes are far.

### 1.4 Crystal / oscillator
- **As close as possible** to the MCU clock pins; traces **< 15 mm**, direct, length-matched if a
  load cap sits on each leg. (N/A for the Light Dome ESP32-C3-MINI module — its clock is internal.)
- **Ground guard ring** around crystal + traces on all layers; **solid GND plane beneath**, but
  **no other-net traces/vias under it**; ground load caps straight to the MCU GND pin.

### 1.5 Double-sided (top + bottom) placement
- **Bottom side:** small, low-profile parts — 0402/0603 passives, small SOT/SOIC, decoupling
  caps. Keep **tall/heavy parts and connectors on top**.
- **Second-reflow physics:** on the 2nd pass keep the heavy parts on **top** (gravity helps);
  bottom SMD held by solder surface tension if light; if a bottom part must survive wave/2nd
  reflow, fix with **red-glue dots on the body centre (never on pads)**.
- Use a **lower 2nd-reflow peak (~210–230 °C)** so side-1 joints don't fully re-melt.
- Watch **courtyard overlap front-to-back** over the same area where support/rework matters.

### 1.6 Spacing / courtyard (IPC-7351)
- **Courtyard excess ≥ 0.5 mm** on SMT land patterns (dense "Most" level). BGA you might rework:
  ~2 mm.
- Practical **edge-to-edge minimums:** 0201 0.10–0.15 mm · 0402 0.15–0.20 · 0603 0.20–0.25 ·
  0805+ 0.25–0.50 · QFN/QFP 0.5–1.0 · BGA 0.2–0.4. **[JLCPCB]** assembly minimums: 0402↔0402
  0.18 mm, 0603/0805 0.25 mm, QFN↔QFN 1.0 mm, BGA↔BGA 2.0 mm. Treat CAD minimums as *floors*;
  hand-rework wants more.
- **Part-to-edge ≥ 1 mm [JLCPCB]** for assembly (add a 5 mm process rail if parts sit closer).
- **Orient like parts the same way**, keep **polarity / pin-1 marks visible** after assembly.

### 1.7 Thermal placement
- Spread power parts; don't block airflow with tall parts.
- **Thermal vias under power/QFN EP:** 9–25 vias (3×3 to 5×5), **~0.3 mm Ø on ~1.0 mm pitch**,
  tied to a large copper plane on the opposite side.
- ~1–2 in² copper per high-power part; 2 oz copper markedly improves lateral heat spread.

### 1.8 Test points (DFT) — *client-required on this board*
- **Size:** ICT bed-of-nails **1.0 mm (40 mil)** recommended, 0.9 mm min; flying probe down to
  ~0.5 mm.
- **Spacing:** **≥ 2.54 mm (100 mil)** centre-to-centre.
- **Keepout:** **≥ 3.175 mm (0.125 in) from board edge**; **never under a component**; **bare
  copper, no soldermask** over the pad. Put them all on one (lower-density) side.
- Provide TPs on rails (BAT+, VSYS, +3V3, GND) and key signals (I²C SDA/SCL, SPI, charge status).

### 1.9 Fiducials, tooling/mounting holes
- **3 global fiducials** in an "L"/diagonal for P&P registration; **2 local** at fine-pitch parts.
  **[JLCPCB]** fiducial = **1 mm Cu dot, 1 mm mask clearance**, **3.85 mm from panel edge**.
  Drilled holes **cannot** be fiducials.
- Tooling holes **[JLCPCB]** 2 mm non-plated in rails, 0.5 mm copper clearance.

---

## 2. ROUTING FUNDAMENTALS

### 2.1 The non-negotiables
- **45° / Manhattan only** — no 90° corners on signal traces (use two 45° bends or arcs).
  **Acute angles < 90° are banned** (acid traps in etch). Enforce via DRC.
- **Route the hard nets first:** high-speed/diff pairs → clocks → sensitive analog → bulk.
- **Keep high-speed short & direct, over a continuous reference plane.** Don't split the
  reference under a fast trace (see §7).
- **No traces/vias under crystals**, under antennas, or across plane splits.
- **Decoupling within ~2 mm**, return paths tight, no long stubs on fast nets.

### 2.2 Width & layer discipline (this board's rule)
- **Power / high-current nets = wide traces or pours on the OUTER layers (L1/L4).** Size by §3.
- **Signal nets = the INNER layers (L2/L3),** thin (e.g., 0.1–0.2 mm), shielded between the
  outer-layer ground pours (effectively stripline → low EMI).
- Drop a via to change layers; keep a **GND return via adjacent** to every signal via that
  changes reference (§7).

### 2.3 Fanout & junctions
- Fine-pitch parts: **dog-bone fanout** (pad → short stub → via) for ≥0.5 mm pitch; **via-in-pad
  (filled/capped)** for ≤0.4 mm pitch / QFN EP. Fan out *before* bulk routing.
- **Teardrops** at trace-to-pad/via junctions in dense areas (relieves drill-registration stress;
  KiCad 7+ has native teardrops).
- **Differential pairs** (USB D± = 90 Ω): route together, tight constant gap, intra-pair skew
  small (≤ 0.13 mm / 25–50 ps), over one solid plane, correct skew at the point it occurs.

### 2.4 Crosstalk control
- **3W rule:** centre-to-centre ≥ 3× trace width (≈ 2W edge-to-edge) → ~10–15 % coupling.
- **Guard traces** (grounded, via-stitched) for very sensitive nets only.
- **Adjacent signal layers routed orthogonally** (L2 mostly N–S, L3 mostly E–W) → minimal
  overlap length → minimal layer-to-layer crosstalk.

---

## 3. CURRENT RATING & TRACE-WIDTH PHYSICS

### 3.1 The IPC-2221 workhorse formula
**I = k · ΔT^0.44 · A^0.725**  (I in A, ΔT °C rise, A = cross-section in **mil²**)
- **k = 0.048 external** (outer layer, air-cooled) · **k = 0.024 internal** (buried).
- Invert for the area you need: **A = ( I / (k·ΔT^0.44) )^(1/0.725)**, then **width = A / thickness**.
- Valid ≤ 35 A, ≤ 400 mil, ΔT 10–100 °C, 0.5–3 oz. Internal needs ≈ **2.6×** the cross-section of
  external for the same current (½ the k, raised to 1/0.725).

### 3.2 Trace-width tables (continuous current)
**1 oz (35 µm) EXTERNAL copper:**

| Current | width @ ΔT 10 °C | width @ ΔT 20 °C |
|---|---|---|
| 1 A | 0.25 mm | 0.18 mm |
| 2 A | 0.76 mm | 0.51 mm |
| 3 A | 1.27 mm | 0.89 mm |
| 5 A | 2.79 mm | 1.91 mm |
| 10 A | 7.62 mm | 5.08 mm |

**2 oz (70 µm) EXTERNAL** (≈ half the 1 oz width):

| Current | @10 °C | @20 °C |
|---|---|---|
| 2 A | 0.38 mm | 0.25 mm |
| 3 A | 0.64 mm | 0.45 mm |
| 5 A | 1.40 mm | 0.95 mm |
| 10 A | 3.81 mm | 2.54 mm |

**1 oz INTERNAL** (k=0.024) is ~2.6× wider than external — e.g. 2 A @10 °C ≈ **2.29 mm**, 5 A
≈ 8.38 mm. *This is why high current does not belong on thin inner traces — it belongs on a wide
outer trace or a plane.*

### 3.3 Copper weights
0.5 oz = 17.5 µm · **1 oz = 35 µm (default)** · 2 oz = 70 µm · 3 oz = 105 µm. Current scales with
**area^0.725** (not linearly) — doubling copper weight ≈ half the width. **Etch derating:** 1 oz
finishes ~30–32 µm → real resistance **+10–15 %** over nominal; budget for it.

### 3.4 Vias carry current too (the classic choke point)
Single via @ 20 µm plating, ΔT 10 °C: **0.2 mm ≈ 0.5 A · 0.3 mm ≈ 0.9 A · 0.5 mm ≈ 1.7 A ·
0.8 mm ≈ 2.8 A.** Plating scales current linearly (Class-3 25 µm ≈ +25 %).
- **A via array must match the trace's current.** Feeding a 5 A trace through one 0.3 mm via is a
  ~1 A choke. **5 A → 8–10× 0.3 mm vias; 10 A → 15–18× 0.3 mm (or 5–7× 0.5 mm); +50 % margin.**
- Current does **not** split evenly — the via nearest the source carries most; use symmetric arrays.

### 3.5 Planes beat traces (and the maths)
- A solid plane spreads current in 2-D → enormous effective width → tiny drop & heat.
- **Sheet resistance: 1 oz ≈ 0.5 mΩ/square** (2 oz ≈ 0.25, 0.5 oz ≈ 1.0). "Count squares":
  R = R_sheet × (L/W). A 4-square 1 oz path = 2 mΩ → at 5 A only 10 mV / 50 mW. *That's why
  power and ground get poured, not traced.*

### 3.6 Trace resistance, worked
**R = ρ·L/(W·t)**, ρ_Cu ≈ 1.7×10⁻⁸ Ω·m, α = +0.39 %/°C.
Example — 0.5 mm × 1 oz × 20 mm @ 2 A: R ≈ **19.4 mΩ** (= 40 squares × 0.5 mΩ), drop **38.8 mV**,
heat **78 mW**. (0.5 mm/1 oz is rated ~1.5 A @10 °C, so 2 A runs warm — marginal continuous.)

### 3.7 Fusing vs continuous (never design near it)
Fusing current is *many ×* the IPC continuous rating (Preece/Onderdonk). Measured: 20 mil/1.5 oz
fused ~8.5 A after ~30 min. **Always size by the §3.2 ΔT tables, far below fusing.**

### 3.8 Heuristics (sanity only — finish with the formula)
- **~10 mil (0.25 mm)/A** for 1 oz external @10 °C — exact at 1 A, *under-sizes* above ~2 A
  (5 A wants 110 mil, not 50). **~0.5 mm/A** ≈ 1 oz external @20 °C in the 2–3 A band. Use a
  calculator for anything ≥ 3 A.

---

## 4. PRACTICALITY & MANUFACTURABILITY MINDSET

A board that is "electrically correct" but impractical fails in the real world. Practical means:
- **Standard parts & sizes** — prefer JLCPCB **Basic/Preferred** over Extended (+$3/unique part);
  0603 default for hand-reworkable prototypes; avoid exotic packages without reason.
- **One process, fewest steps** — all SMD one side if possible; THT on top; minimise unique
  rotations; consistent orientation.
- **Repairable** — leave probe/rework access; test points on key nets; don't bury fiducials or
  pin-1 marks; thermal-relief pads so an iron can actually heat a pad on a pour.
- **Robust to tolerance** — design at the *recommended* fab numbers, not the absolute minimums, so
  normal process variation doesn't scrap the board.
- **Mechanically sane** — connectors at the edge opening outward; mounting holes clear of
  courtyards; tall parts not over the enclosure ribs.
- **Honest verification** — measure on real geometry; report residuals; never ship a false "done".

---

## 5. SOLDERABILITY & ASSEMBLY (DFM / DFA)

### 5.1 Hand-rework feasibility (smallest practical)
- **0805** easy · **0603** reliable for skilled hands + magnification (**good prototype min**) ·
  **0402** slow/skilled only · **0201** practically reflow-only.
- **QFN/DFN:** paste + hot air / hotplate. **BGA:** *cannot* hand-solder — hot-air station +
  reballing, **X-ray to verify** (hidden joints).

### 5.2 Thermal pad (EP) & stencil
- **EP paste coverage 50–70 %** via **windowpane / segmented apertures** (4×4 / 5×5 grid) — stops
  float, squeeze-out, voids; gives flux an escape.
- **EP/thermal via Ø ≤ 0.3 mm** to limit solder wicking (or via-in-pad filled/capped).
- Paste ~100–125 µm; standoff ~50–75 µm. **NSMD** pads preferred for fine pitch. Void targets:
  <50 % ok, <25 % high-rel.

### 5.3 Defects to design out
- **Tombstoning** (0402/0603 worst): balance **copper/thermal mass on both pads**, shrink the
  heavier-side aperture, symmetric geometry, neck-down wide traces into pads with thermal relief.
- **Bridging** (fine pitch): reduce paste aperture (home-plate), correct stencil thickness,
  adequate part-to-part spacing; X-ray fine-pitch QFN/BGA.

### 5.4 **[JLCPCB] assembly**
0201 capable (0402 routine) · placement ±0.02 mm · BGA 0.5 mm pitch routine (0.3–0.4 capable) ·
double-sided supported (extra setup) · **5 mm process rails** when parts < 5 mm from edge ·
**Basic = no fee, Extended = $3/unique + ~$8 setup** · **Economic PCBA ≤ 30 pcs, Basic/Preferred,
single-side** · verify BOM/CPL **rotation** in the online previewer (a top assembly defect).

---

## 6. THE PHYSICS (resistance, impedance, transmission lines)

- **Resistance** §3.6. **Sheet resistance / planes** §3.5.
- **Characteristic impedance Z₀** is set by trace width W, dielectric height h to the reference
  plane, copper thickness T, and εr. **FR4 εr ≈ 4.2–4.6 (use 4.3).**
- **50 Ω single-ended microstrip on FR4: W ≈ 1.8–2× h** (e.g., h 0.2 mm → W ≈ 0.36–0.40 mm).
  **Stripline** (buried between two planes): b ≈ 2W, lower EMI, slightly slower (t_pd ~180 ps/in
  vs ~155 ps/in microstrip).
- **Propagation delay:** FR4 microstrip **≈ 150–155 ps/in (~6 ps/mm)**, stripline ~180 ps/in.
- **Skin effect / roughness** raise HF resistance; budget a few % extra above DC.

---

## 7. EMC / EMI

### 7.1 Ground planes & return current — the #1 tool
- Below ~100 kHz return spreads (least-resistance); above ~1 MHz it **flows in a narrow band
  directly under the trace** (least-inductance). So an **unbroken reference plane** is the single
  most effective EMC measure.
- **Never split/slot/gap the return plane under a high-speed or clock trace.** A slot forces a
  detour → big loop → radiation + crosstalk. (Gapping a plane for "analog/digital isolation" gives
  no HF benefit and only adds the detour penalty — usually bad advice.)
- Sensitivity is brutal: a few mA at tens of MHz across a plane discontinuity → mV; ~1 mV at a
  resonance can fail radiated emissions.
- **Layer-change return path:** GND→GND transition → put a **stitching via** next to the signal
  via. GND→PWR (different nets, can't via together) → a **100 nF stitching cap** beside the via.
- **Put all I/O connectors on one board edge** — circuitry *between* connectors develops mV ΔV
  that drives common-mode cable currents (a top emissions failure).

### 7.2 Decoupling & plane capacitance
§1.3 governs placement. A **closely spaced GND/PWR (or GND/GND) plane pair (< 0.25 mm)** behaves
like a distributed low-impedance (~2 Ω) cap from low-MHz into GHz — use tight dielectric whenever
a part has ≥ 3 power pins.

### 7.3 Via stitching, edge cage, 20H
- **Stitch pitch = λ/20** (default) to λ/10 (if λ/20 is impractical), λ at the highest frequency.
  λ_FR4 ≈ 145 mm / f[GHz]; **at 2.4 GHz, λ ≈ 60 mm → λ/20 ≈ 3 mm** pitch around RF.
- **Edge fence:** ground guard + vias **1.3–2.5 mm** near board edges.
- Stitch the GND copper of all layers together; stitch beside every reference-changing via.
- **20H rule:** pull non-GND (power) copper back from the board edge by **20×h** (h = inter-plane
  dielectric). 20H keeps ~70 % of fringing flux in-board; 100H ~98 %. *Caveat:* measurements are
  mixed — tight plane spacing + edge stitching + unbroken planes are far higher-confidence; treat
  20H as a cheap bonus, not a cornerstone.

### 7.4 Stackup for EMC (and this board's choice — see plan doc)
- **Best for high-speed: SIG / GND / GND / SIG** (or SIG/GND/PWR/SIG) — every signal layer has an
  adjacent solid reference; no two signal layers adjacent.
- **If power/signals go on the outer layers** (this board's client requirement), the EMC core is
  preserved by **pouring solid GND on the outer layers around the power/components and stitching
  it through to make the inner signal layers behave as shielded stripline between two grounds.**
  The discipline then is: keep the GND pours continuous under every fast inner trace, and stitch
  densely. (Reasoning + the exact stackup are in `docs/27_PCB_4Layer_45x35_Plan_and_Sprints.md`.)

### 7.5 Project-specific noise mitigation
- **Motor FET H-bridges:** make the **commutation/freewheel loop area tiny** (FET + diode + bus
  cap physically adjacent, loop < 25 mm²); **gate resistor R_g ≈ 22–47 Ω** to slow dV/dt; optional
  R-C snubber for critical damping; keep gate-drive return next to the source.
- **ESP32-C3-MINI-1U (IPEX):** solid continuous GND under/around the module, edge guard + λ/20
  (~3 mm) stitching around the RF region; heavy local 3V3 decoupling; D± as 90 Ω pair over solid
  GND. **-1U variant uses an external IPEX antenna → keep GND under the module (no keepout);** the
  15 mm keepout applies only to the PCB-antenna **-1** variant.
- **WS2812B:** **series R ≈ 220–470 Ω at the data source** (within a few mm of the driving pin) to
  damp the fast-edge ringing + protect DIN; **100 nF (often 1 µF) per LED VDD**; keep data short,
  over ground, away from motor nets (3W).

---

## 8. RINGING / REFLECTIONS / SIGNAL INTEGRITY

### 8.1 When is a trace a transmission line?
Treat as "electrically long" (must terminate) when **length > t_rise / (2 · t_pd)**.
- t_pd FR4 microstrip ≈ 0.155 ns/in. Example: 1 ns edge → critical length ≈ 1 / (2×0.155) ≈
  **3.2 in (~80 mm)**. Faster edges → shorter critical length. *It's the **edge rate**, not the
  clock frequency, that matters.*

### 8.2 Mechanism
Any impedance mismatch reflects: **Γ = (Z_load − Z₀)/(Z_load + Z₀)** (0 = matched, ±1 = total).
Reflections bouncing source↔load = **overshoot / undershoot / ringing** → eaten noise margin,
false clocking, more EMI.

### 8.3 Fixes (cheapest first)
- **Controlled slew / rise-time** is often the simplest: aim transition ≈ 20 % of the bit period;
  use a slower logic family or a **series resistor** to slow the edge.
- **SERIES (source) termination** — the default for point-to-point: **R_s = Z₀ − Z_driver**,
  placed **at the driver**. Driver ~10–30 Ω, Z₀ ~50 Ω → **R_s ≈ 22–47 Ω**. One resistor, no DC
  power, best for a single far-end load. *(This is exactly the WS2812 data resistor and the motor
  gate resistor in disguise.)*
- **Parallel** R = Z₀ at far end (multidrop, burns DC); **Thevenin** (two R, biases level);
  **AC/RC** (series C + R, no DC power).
- **Ground bounce:** SSO current through package/ground L shifts local ground (V = L·di/dt) →
  solid GND plane, low-inductance decoupling at the pin, slew control.

### 8.4 The unifying view
"Ringing" on a data line, "overshoot" on a clock, and "EMI" off a switching node are the **same
phenomenon**: energy in a parasitic L–C that wasn't damped. The cures are always (a) shrink the
loop, (b) slow the edge, (c) add the right series/shunt damping.

---

## 9. DFM — JLCPCB 4-LAYER NUMBERS **[JLCPCB]**

### 9.1 Trace / space / via / hole (4-layer, 1 oz out / 0.5 oz in default)
| Parameter | 4-layer value |
|---|---|
| Min trace / space (1 oz) | **3.5 mil/0.09 mm** capable; **0.1 mm standard**; use **≥ 0.15 mm** for margin |
| Min trace / space (2 oz outer) | **0.20 mm on outer**; inner stays 0.1 mm |
| Min via pad (finished) Ø | **0.45 mm** (use 0.5–0.6 mm) |
| Min via drill Ø | **0.2 mm** (use 0.3 mm) |
| Via-to-via clearance | 0.127 mm (use ≥ 0.25 mm) |
| Min annular ring | 0.15 mm (use 0.13–0.15 mm; 0.2 recommended) |
| Hole-to-hole | 0.25 mm (use 0.5 mm) |
| Copper-to-edge | ~0.2 mm min; **plane pull-back ~0.3–0.5 mm** |
| Vias | **through-hole only** on standard 4-layer (no blind/buried) |
| Aspect ratio | board:drill ≤ 10:1 |

### 9.2 Standard 4-layer stackups (1.6 mm, FR4 TG155)
Naming `JLC04 16 1H-<prepreg>`: 04 layers, 16 = 1.6 mm, 1 = 1 oz outer, H = 0.5 oz inner.
- **JLC04161H-2313 / 3313** (most common default): prepreg **0.0994 mm** L1↔L2 & L3↔L4, core
  **1.265 mm** L2↔L3, Dk ≈ 4.1. Inner planes sit close to the outer layers → good for impedance.
- **JLC04161H-7628:** prepreg **0.2104 mm**, core 1.065 mm, Dk 4.4 (thicker outer dielectric).
- **JLC04161H-1080:** prepreg **0.0764 mm** (thinnest → tightest impedance to L2).
- Copper: L1 **0.035 mm**, L2/L3 **0.0152 mm (0.5 oz)**, L4 0.035 mm. **1 oz-inner option exists**
  (extra cost) — relevant if inner planes must carry serious current.
- **Impedance control is FREE** on multilayer — use the JLC impedance calculator for the 90 Ω USB
  pair (pick -2313/3313 or -1080). The **L1↔L2 prepreg height** also sets the 20H pull-back.

### 9.3 Soldermask / silk
Mask dam/sliver **≥ 0.1 mm** · mask expansion **0.05 mm/side** · silk line **≥ 0.15 mm** · silk
text **≥ 1.0 mm** · silk off pads ≥ 0.15 mm · via tenting standard/free · POFV (via-in-pad,
filled+capped) chargeable on 4-layer.

### 9.4 Files & pre-flight
Gerber **RS-274X** (or upload `.kicad_pcb`), Excellon drill (PTH+NPTH), **BOM** (Designator,
Comment/Value, Footprint, LCSC/MPN) and **CPL/centroid** (Designator, Mid X, Mid Y, Layer,
Rotation; mm, geometric centre, consistent origin). Pre-flight on **jlcdfm.com** (loginless;
checks traces, mask, drilling, silk, and assembly/DFA).

---

## 10. DRC — what to check & how

DRC checks: clearance, track-width/via/annular/hole below min, hole-to-hole, edge clearance,
courtyard overlap, **unconnected nets (ratsnest)**, zone/fill issues, silk overlaps, and optional
**schematic parity**. **Always refill zones (`B`) before DRC.** Verify against *real geometry*,
never the placer's grid model.

**Headless (kicad-cli 8/9/10):**
```bash
kicad-cli pcb drc --schematic-parity --format json --severity-error \
  --exit-code-violations -o drc.json board.kicad_pcb     # exit 5 if violations
```
Custom JLCPCB rules live in `<project>.kicad_dru` (S-expression). Example skeleton:
```lisp
(version 1)
(rule "trace_min" (constraint track_width (min 0.15mm)) (condition "A.Type=='track'"))
(rule "clear_min" (constraint clearance (min 0.15mm)) (condition "A.Type=='track'"))
(rule "via_min"   (constraint hole_size (min 0.3mm)) (constraint via_diameter (min 0.5mm))
                  (constraint disallow buried_via) (condition "A.Type=='via'"))
(rule "edge"      (constraint edge_clearance (min 0.3mm)) (condition "A.Type=='track'"))
(rule "h2h"       (constraint hole_to_hole (min 0.5mm)) (condition "A.Net != B.Net"))
```

---

## 11. KiCad ROUTING — practical how-to (v7/8/9/10)

### 11.1 Interactive router
- **`X`** route single track · click to start/commit corners · double-click/`End` finish ·
  `Esc` abort · `Backspace` delete last segment.
- **Modes** (Prefs ▸ PCB Editor ▸ Interactive Routing): **Highlight collisions** (manual),
  **Walk around** (route avoids obstacles), **Shove** (pushes movable tracks/vias — the default
  productive mode).
- **`W` / `Shift+W`** step track width up/down (from Board Setup ▸ Pre-defined Sizes) ·
  **`V`** drop a via **and switch layer** to continue · **`/`** switch posture (H/V first).
- **`D`** drag (45°, keeps connections) · **`G`** drag free-angle.

### 11.2 Differential pairs
Nets must share a base name + `+`/`-` (or `_P`/`_N`). Set **Diff Pair Width / Gap / Via Gap** in
the net class. **`6`** route diff pair · **`8`** tune pair length · **`9`** tune pair skew ·
**`7`** tune single-track length.

### 11.3 Stackup & zones
- **Board Setup ▸ Physical Stackup**: set copper-layer count, per-layer thickness/εr, board
  thickness (1.6 mm). Inner "planes" are just **full-board copper zones** assigned to GND/PWR.
- **`Ctrl+Shift+Z`** add filled zone → set Net, Layer(s), **priority** (higher fills on top, lets a
  GNDA island nest in a GND pour), **pad connection** (Solid vs **Thermal relief** — use thermal
  relief so pads are hand-solderable), clearance, min width, **remove islands**. **`B`** fill all
  zones · **`Ctrl+B`** unfill. Always refill before DRC/Gerber.

### 11.4 Via stitching
KiCad has no native "fill with vias" — place GND vias manually + refill, or use the **ViaStitching
action plugin** (square/staggered/hex pattern; set size/drill/spacing/edge clearance). Tent stitch
vias by default.

### 11.5 Net classes & DRC
Board Setup ▸ Net Classes set per-class clearance, track width, via size/hole, diff-pair geometry
(router defaults, can't undercut the Constraints minimums). Constraints set board-wide absolute
minimums. Custom rules → `.kicad_dru` (§10). **Inspect ▸ Design Rules Checker** to run in GUI.

### 11.6 kicad-cli manufacturing export
```bash
# 4-layer Gerbers
kicad-cli pcb export gerbers -o ./mfg \
  -l F.Cu,In1.Cu,In2.Cu,B.Cu,F.Mask,B.Mask,F.SilkS,B.SilkS,F.Paste,B.Paste,Edge.Cuts \
  board.kicad_pcb
# Drill (separate plated/non-plated + map)
kicad-cli pcb export drill -o ./mfg --format excellon --excellon-separate-th \
  --generate-map --excellon-units mm board.kicad_pcb
# Pick-and-place (CPL / centroid)
kicad-cli pcb export pos -o cpl.csv --format csv --units mm --use-drill-file-origin board.kicad_pcb
```

---

## 12. PCB-editor hotkey card

| Action | Key | Action | Key |
|---|---|---|---|
| Route single track | `X` | Add filled zone | `Ctrl+Shift+Z` |
| Route diff pair | `6` | Fill / unfill zones | `B` / `Ctrl+B` |
| Tune pair length / skew | `8` / `9` | Drag 45° / free | `D` / `G` |
| Tune single length | `7` | Step width up/down | `W` / `Shift+W` |
| Via + switch layer | `V` | Switch posture | `/` |
| Delete last seg / abort | `Backspace` / `Esc` | DRC | Inspect ▸ DRC |

---

## 13. THE 12 LAWS (the senior-engineer checklist before tape-out)

1. **Placement decides routing.** Partition, signal-flow, edge parts on edges — fix this first.
2. **Decap on the pin** (≤ 2 mm), smallest value closest, via at the pad.
3. **Continuous reference plane** under every fast trace — never slot it.
4. **Return path is a circuit element** — give every layer-change via a GND via or stitch cap.
5. **Size current by the table, not the eye** — wide outer traces / poured planes for power; via
   arrays sized to the trace.
6. **45° only, no acute angles, no copper under crystals/antennas.**
7. **Diff pairs:** matched, tight, one reference, 90 Ω for USB.
8. **Damp every fast edge** — series R / slew control / tiny loops (ringing = EMI = the same bug).
9. **Stitch grounds** — λ/20 at RF, edge cage, both planes tied.
10. **Design at the recommended fab numbers, not the minimums.** Thermal-relief pads for rework.
11. **Test points + fiducials + clear silk/polarity** — DFT and DFA are part of "working".
12. **Verify on real geometry; report residuals honestly.** No false "done".

---

## 14. Headline sources
KiCad docs (docs.kicad.org pcbnew + cli 9.0); IPC-2221 & IPC-2152 (Sierra Circuits, TraceWidth
Calculator, Schemalyzer); EDN sheet-resistance/counting-squares; LearnEMC (return current,
grounding, layout); Analog Devices MT-094/MT-097 (impedance, termination); Altium (EMC stackup,
power planes in 4-layer); TI SBAA698 (gate slew); SparkFun (WS2812 series R); JLCPCB capabilities
+ impedance + assembly help pages + jlcdfm.com; Espressif ESP32-C3-MINI hardware guide. Full URL
lists are in this session's five research-agent runs (2026-06-20).

---
*Authored 2026-06-20 for the Light Dome 45×35 4-layer build. Treat as the design bible; the JLCPCB
number sheet (`PCB_DESIGN_RULES.md`) and this file together are the source of truth for layout.*
