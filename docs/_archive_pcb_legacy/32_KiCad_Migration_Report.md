# 32 — EasyEDA → KiCad PCB Migration Report (Light Dome)

**Date:** 2026-06-28
**Source:** EasyEDA Pro V3.2.148, cloud project `epro` (id `22fff7b5a1ed4bf7a58b47b6be85a970`) → `Board1 / Schematic1 / P1`
**Target:** new KiCad 10.0.4 project → `kicad/LightDome/LightDome.kicad_pro` + `LightDome.kicad_pcb`
**Scope:** transfer the completed schematic into a fresh 4-layer KiCad PCB and initialise the board envelope. **No placement, routing, pours, vias, or electrical changes were performed** (next design stage).

---

## How it was done (method)

KiCad's CLI/GUI cannot read EasyEDA's native cloud project, and EasyEDA's web export emits **ASCII-Protel** for the "Altium" option (which KiCad's binary Altium importer rejects). The path that worked, end-to-end and scriptable:

1. **Export from EasyEDA** (File ▸ Export, read-only) → `Altium Designer` and `PADS` (both whole-project). Driven via Agent Browser CLI on a cloned, logged-in Chrome profile.
2. **Import the PADS PCB** (`PCB1.asc`, PADS PowerPCB V9.5 ASCII) → `kicad-cli pcb import --format pads`. KiCad's PADS importer reads it natively, preserving **footprints + pad-level nets + reference designators**.
3. **Board initialisation** via the `pcbnew` Python API (`source/board_init.py`): 4-layer stackup, 35×55 mm outline, 4 mounting holes, components staged beside the outline.
4. **Verification**: `kicad-cli pcb drc`, independent netlist parse (`source/parse_pads.py`), and a 3D render.

Source artefacts and scripts are kept under `kicad/LightDome/source/` for full reproducibility.

---

## 1. ERC summary (EasyEDA native "Check DRC" on the schematic)

Run 2026-06-28 20:29 — **Fatal: 0 · Error: 1 · Warning: 4 · Info: 2**

| Severity | Item | Assessment |
|---|---|---|
| **Error (1)** | `ESP32-C3-MINI-1U-N4` symbol pins **54–61 have no corresponding pad** | **Non-blocking, cosmetic.** The footprint `WIFIM-SMD_61P` has all real pads (1–53 + split thermal-GND pad 49/49_0..7); pins 54–61 are phantom symbol pins. **No connectivity is lost** — verified on the KiCad side (61 pads, 47 netted). Did **not** block PCB generation. *Fix (optional, library hygiene): correct the module part's symbol↔footprint pin map in EasyEDA.* |
| Warn (1) | `EXP_INT` single-pin net (expander INT, U7) | By design — expander interrupt left unconnected (polling). Carried over faithfully (dangling). |
| Warn (1) | `WS_DOUT` single-pin net | By design — data-out of the last WS2812B is a dangling output. |
| Warn (2) | Floating pins, suggest No-Connect flags (USBC1, U5/U7/U8 GPIO/NC, etc.) | Intentional unused/NC pins. No action required; add NC flags for a clean ERC if desired. |

No power, short, or net-name errors. **No blocking issue prevented PCB generation.**

## 2. Import summary

| Stage | Result |
|---|---|
| EasyEDA export | `Altium_epro_*.zip` (170 KB) + `PADS_epro_*.zip` (60 KB) — schematic + PCB + decal libs |
| KiCad import (PADS PCB) | **Success** — 104 footprints, 0 tracks/vias/zones (clean, unrouted) |
| Reference designators | **Preserved 1:1** (C1…C35, D1…D6, Q1…Q8, R1…R33, U1…U11, USBC1, CN1–8, SW1, LDO1) |
| Footprints | **Preserved** (EasyEDA decal geometry, e.g. `WIFIM-SMD_61P`, `SOT-23-6`, `TYPE-C`) |
| Net names | **Preserved** (GND, +3V3, VSYS, GNDA, BAT+, VBUS, SPI_*, I2C_*, M1–M4, PWM1–4, …) |

## 3. Number of components imported

**104 components** migrated (the clean, correct design) **+ 4 mounting holes added = 108 footprints** in the KiCad PCB.

> The live schematic contains **106** parts; the extra two are **accidental duplicates** — see "Discrepancies" below — and were correctly excluded.

## 4. Number of nets imported

- **57** logical nets in the design (matches the documented "57/57 nets").
- **55** multi-pin nets imported into the PCB with **334 pad-level net assignments** (e.g. GND = 91 pads, +3V3 = 32, VSYS = 23, GNDA = 21).
- **2** single-pin nets (`EXP_INT`, `WS_DOUT`) are intentionally dangling and are not materialised as KiCad nets.

## 5. Missing-footprint report

**None.** All 104 schematic symbols had valid footprints and imported with full pad geometry. 0 missing footprints, 0 unresolved decals.

## 6. Board initialisation summary

| Setting | Value |
|---|---|
| Board outline (Edge.Cuts) | **35.0 mm (X) × 55.0 mm (Y)** rectangle at origin (0,0)→(35,55) |
| Mounting holes | **4 × M2 (2.2 mm) NPTH** — `H1 (3.5,3.5)`, `H2 (31.5,3.5)`, `H3 (3.5,51.5)`, `H4 (31.5,51.5)` — one near each corner, 3.5 mm inset (≈2.4 mm hole-edge to board edge) |
| Components | Staged beside the outline via a single rigid translate — **relative positions and rotations preserved exactly**; ready to be placed |
| DRC | **0 violations**, 279 unconnected (ratsnest) — the expected unrouted state |

## 7. Layer-stack confirmation

**4-layer copper stackup confirmed:** `F.Cu · In1.Cu · In2.Cu · B.Cu`.
Inner layers intentionally left unassigned (no plane/pour added — that is the routing stage).

## 8. Readiness

✅ The KiCad PCB (`kicad/LightDome/LightDome.kicad_pcb`) is a valid, complete board: every clean-design component present with its footprint, full netlist/ratsnest intact, 4-layer stack, 35×55 outline, 4 corner mounting holes, **0 DRC errors**. **Ready for component placement and routing.**

---

## Discrepancies & findings (action for the user)

1. **Two accidental duplicate parts — RESOLVED (deleted 2026-06-28):**
   - `D7 = USBLC6-2SC6` was a **duplicate of `D6`** (USB ESD array — design needs one).
   - `U12 = DW01A` was a **duplicate of `U11`** (1S battery-protection IC — design needs one).
   These matched the earlier *"DELETE THE LAST CHANGE I ACCIDENTLY PASTED"* note. On user request, `D7` and `U12` were **deleted from the live EasyEDA schematic** via the standalone-script API (`eda.sch_PrimitiveComponent.delete`) and the project saved. **Verified: schematic now = 104 components, D7/U12 gone, D6/U11 intact** — the EasyEDA source and the migrated KiCad board now match exactly. (The `source/*.zip` exports are the pre-cleanup 106-part snapshot, kept as a recovery point.)

2. **ESP32 module library hygiene:** symbol pins 54–61 have no pad (cosmetic; no electrical impact). Optional fix in the EasyEDA module part.

3. **`C37`** (220 µF bulk cap, referenced in an earlier session) is **not** in the live schematic — consistent with it having been reverted.

## What was deliberately NOT done
Routing · placement optimisation · component rotation · copper pours · vias · differential-pair tuning · any electrical-design change · any write to the live EasyEDA cloud project.
