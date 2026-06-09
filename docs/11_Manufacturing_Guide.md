# 11 — PCB Manufacturing & Assembly Package

**Project:** Techcrus "Light Dome" · 7 June 2026 · **Updated 9 June 2026 (client call)**

> **🔄 9 Jun 2026 update:** now **two centre optical apertures** (PMW3901 optical-flow + VL53L4CD ToF) to keep clean; the **PMW3901 may be a breakout sub-assembly** with a lens (handling/standoff care); motor FETs sized for **2 motors/channel**.
**Cross-refs:** [04 BOM](04_BOM_Selection.md) · [08 PCB Plan](08_PCB_Design_Plan.md) · [10 Routing](10_Routing_Guide.md) · [12 Validation](12_Validation_Test_Plan.md)

> **Scope note on sourcing rule:** The "Robu.in-only" rule governs **electronic components**. **PCB fabrication and SMT assembly are services**, not Robu catalog items — use a capable fab/assembler (e.g., local Indian SMT house, PCBPower, or JLC for proto) able to do **0.8 mm 4-layer, ENIG, double-sided fine-pitch LGA/QFN**. Confirm this distinction with the client.

---

## 1. PCB Specifications
| Spec | Value |
|------|-------|
| Layers | 4 |
| Thickness | 0.8 mm (±10 %) |
| Material | FR-4 (Tg ≥150 recommended for reflow + thermal) |
| Size | **32 × 32 mm (prototype)**; expandable to 35; 25 × 25 mm = Rev-B ([16 C-1](16_Engineering_Constraints_Verdict.md)) |
| Min trace/space | 0.127 mm (5 mil) typ; 0.1 mm if needed |
| Min drill | 0.3 mm (laser µvia if HDI) |
| Impedance control | 50 Ω GCPW + ~90 Ω USB diff — **declare to fab** |
| Surface finish | **ENIG** (flatness for LGA/QFN, fine pitch) |
| Castellated edges | yes (plated half-vias for I/O) |

## 2. Copper Weight
- **Outer: 1 oz** standard; **2 oz optional** if motor-current copper density requires ([10 §5](10_Routing_Guide.md)) — note 2 oz increases min trace/space and cost.
- **Inner: 0.5 oz** typical (L2 ground, L3 power) — verify ampacity of L3 VSYS plane; widen/parallel-via as needed.

## 3. Soldermask
- Both sides; color per client (matte dark aids ToF crosstalk control + aesthetics).
- **Two optical apertures (optical-flow + ToF):** defined mask openings, **no mask in either optical FoV**; keep mask off castellations.
- Thermal-pad mask windows per IPC (paste reduction 70–80 %).
- Mask slivers between fine LGA/QFN pins avoided.

## 4. Silkscreen
- White (or contrasting); **pin-1 marks**, polarity, ref-des where space allows (sparse at this density).
- Keep silk **out of** ToF FoV, RF keepout, pads, and castellations.
- Board ID + revision + date code + a fiducial-friendly layout.

## 5. Minimum Trace Width
- Signal: 0.127 mm; power/motor handled as planes/pours ([10 §5](10_Routing_Guide.md)).
- Declare the **most aggressive feature** to the fab and confirm yield before release.

## 6. Minimum Via
- 0.3 mm drill / 0.6 mm pad standard; thermal/power via farms; plugged/tented thermal vias to stop solder wicking off pads.
- If HDI µvias used, confirm fab stackup + aspect ratio.

## 7. Panelization
- Panelize for assembly: **V-score or tab-route with mouse-bites**, with **rails (≥5 mm)** carrying **3 fiducials** + tooling holes.
- Castellated edges → **tab-route** (not V-score across half-vias).
- Multiple up per panel for cost; maintain consistent orientation for pick-and-place.
- Provide **paste stencil** (laser-cut, e.g. 0.1–0.12 mm) with area-ratio-safe apertures for LGA/QFN/0603.

## 8. Assembly Notes
- **Double-sided SMT reflow.** Plan side order: heavier/larger parts (module, USB-C, U.FL) on the **first-reflow (top)** side; bottom-side parts (ToF, IMU, FETs) on second reflow — keep bottom parts within mass that won't drop, or use SMT adhesive.
- **LGA/QFN (ICM-42688-P, MAX17048, ESP32 module pad, TP4056 pad):** controlled paste volume, good thermal profile, AOI + ideally **X-ray** for hidden joints.
- **ToF + optical-flow:** handle per ST/PixArt MSL; **do not** block either aperture with flux residue → clean process or no-clean validated for optics; protect both windows. **PMW3901 is likely a breakout sub-assembly with a lens** — mount/standoff it after main reflow; protect the lens; verify focus/standoff to the shell window.
- **0603** everywhere (NFR-07) — eases rework.
- USB-C and U.FL: ensure mechanical anchoring soldered well (mechanical stress parts).
- ESD-safe handling for ESP32/IMU/ToF.

## 9. Inspection Notes
- **AOI** both sides (polarity, tombstoning on 0603, bridging on fine pitch).
- **X-ray** for LGA/QFN/exposed-pad voiding (TP4056 thermal pad, ICM-42688, module).
- **Optical check** of ToF aperture cleanliness.
- First-article: cross-section/solder-joint check on LGA if volume warrants.
- Verify castellation plating integrity.

## 10. Production Risks
| ID | Risk | Mitigation |
|----|------|------------|
| MF-1 | LGA/QFN solder defects (hidden joints) | X-ray, paste/profile control, ENIG, local fiducials |
| MF-2 | 0603 tombstoning at this density | balanced pads, thermal relief, profile tuning |
| MF-3 | Double-sided second-reflow part drop | side ordering, adhesive, mass limits |
| MF-4 | Optical aperture contamination (ToF + optical-flow) → bad ranging/flow | clean/no-clean validation, protect both windows |
| MF-10 | PMW3901 lens/standoff misfocus or damage (sub-assembly) | mount after reflow, fixture standoff, protect lens, verify focus |
| MF-5 | Thermal-pad voiding (TP4056) → overheating | via plugging, paste windowing, X-ray |
| MF-6 | Castellation depanel damage | tab-route, careful breakout |
| MF-7 | Impedance out of spec | declare controlled-Z, fab coupon/TDR |
| MF-8 | Component substitution off-Robu (against rule) | locked AVL = Robu PNs only; document any deviation |
| MF-9 | USB-C/U.FL mechanical fatigue | anchored pads, strain relief, glue if needed |

## 11. Documentation deliverables to fab/assembler
- Gerbers (RS-274X) + drill (Excellon) + **stackup + impedance spec**
- IPC-356 netlist (bare-board test)
- Paste stencil files
- **Centroid/XY pick-and-place**, **assembly drawings** (top/bottom), fab notes
- **BOM with Robu PNs/links** ([04](04_BOM_Selection.md)) — locked AVL
- Panel drawing (rails, fiducials, tooling, depanel method)
- Test point map + functional test spec ([12](12_Validation_Test_Plan.md))

---

### Manufacturing gate
Buildable at a capable double-sided 4-layer fine-pitch house. Highest manufacturing risks are **LGA/QFN yield (MF-1)**, **ToF optical cleanliness (MF-4)**, and **thermal-pad voiding (MF-5)**. Carried to [12](12_Validation_Test_Plan.md)/[14](14_Design_Readiness_Review.md).
