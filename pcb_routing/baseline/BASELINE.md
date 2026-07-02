# Phase 1 — Approved Placement Baseline (pre-routing)

**Date:** 2026-07-02 13:25 · **Source:** LIVE EasyEDA Pro PCB (`8fbb545583bea90d` in project `6bc5d40…`), extracted via CDP on :9222 · **Document saved to cloud after extraction: ✅ (`pcb_Document.save() → true`)**

## Board state at baseline

| Item | Value |
|---|---|
| Outline | **40.0 × 55.0 mm** (layer-11 rectangle, bbox (0,0)→(40.005,54.991)) |
| Copper layers | **4** (Top / Inner1 / Inner2 / Bottom) |
| Components | **108** (all placed; TOP + BOTTOM) |
| Pads | 397 total = 352 net-bearing + 41 NC + 4 mounting holes (MH1–MH4) |
| Nets | **61** — parity-clean vs `verification/live_netlist.json` (only diffs: ESP32 U4 phantom symbol pins 54–61 & duplicate thermal-pad 49s — cosmetic, known) |
| Routing | **0 tracks, 0 vias, 0 pours** — clean unrouted board |
| DRC rule config | `JLCPCB Capability(Two Layers Board)` ⚠ **wrong for 4-layer — replace in Phase 8** |
| Net classes / diff pairs | none defined ⚠ **create in Phase 8** |

## Files

| File | What |
|---|---|
| `board_state_pre_routing.json` | full raw dump: components, pads(+nets), outline, layers, active DRC rule config |
| `placement_live_mm.json` | 108 parts → x/y (mm, y-up), rot, layer, device, footprint |
| `net_pad_map.json` | **routing input**: net → [pad, x, y, layer] (exact component-pad join, 393/393) + outline + MH positions |
| `editor_at_baseline.png` | editor screenshot at baseline |

## Delta vs `pcb_placement/redo/placement_refined.json` (13:02 readback)

14 parts moved ≤1.35 mm between the 13:02 refinement readback and this snapshot (user final hand-nudges in the editor): C8, C11, C12, C20, C29, C31, C38, D5, Q5, R13, R30, U4 (0.97 mm), U6, U8. Rotations/layers unchanged; all other 94 parts identical ≤0.01 mm. **The live state is adopted as the frozen baseline** per the master task ("save the current PCB layout as the approved placement baseline").

> **Placement is FROZEN from this point.** Any change requires a critical routing finding + explicit approval, and must be re-snapshotted here.
