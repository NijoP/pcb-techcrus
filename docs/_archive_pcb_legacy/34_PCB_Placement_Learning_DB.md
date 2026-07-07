# 34 — PCB Placement Learning Database (permanent engineering rules)

> Every entry is a mistake observed on a real Light Dome placement, converted into a permanent rule.
> The 6 placement agents (`.claude/agents/pcb-*`) and the deterministic executor MUST honor these on
> every future run. Source of truth model: `docs/33_PCB_Engineering_Model.md`. Append new lessons here;
> never delete a validated rule.

Legend per entry: **Mistake → Root cause → Why it happened → Consequence → Corrective action →
Validation rule (auto-checkable) → Prevention rule.**

---

## L1 — Back-side passives clustered in the board centre
- **Mistake:** 66 bottom-side passives piled in the middle (61/96 grid cells empty), big empty edges/corners.
- **Root cause:** "other passives" were targeted at the *global connectivity centroid* of all their nets.
- **Why:** a centroid of many nets always resolves near board centre, so every loosely-connected R/C converged there.
- **Consequence:** dead board area, long passive→IC traces, unprofessional "blob" look (screenshot, B.Cu).
- **Corrective action:** target each passive at its **single primary IC/net partner**, not the centroid; it then distributes following the ICs (which are spread across the board).
- **Validation rule:** every passive ≤ 6 mm from its primary connected IC/anchor; no 5 mm cell holds >4 parts while another non-keepout cell is empty.
- **Prevention rule:** NEVER use a multi-net centroid as a passive target. Pick the highest-weight non-plane net's nearest already-placed anchor.

## L2 — Silkscreen / fab overlap between large parts
- **Mistake:** D2 flyback (7.1 mm SMA) overlapped U7 expander graphic bbox by 3.1 mm (courtyard-DRC still 0).
- **Root cause:** collision spacing used pad/courtyard size only, ignoring fab+silk extents.
- **Why:** `GetBoundingBox(False,False)` (pads only) underestimates the real keep-clear of large SMA/SOP parts.
- **Consequence:** unreadable silkscreen, blocked AOI/inspection, hard rework.
- **Corrective action:** size every collision rectangle from the **graphic bounding box (pads+silk+fab) + ≥0.3 mm**.
- **Validation rule:** no two same-side footprint graphic bboxes overlap; no reference-designator text over a pad.
- **Prevention rule:** spacing margin = max(courtyard, fab/silk extent) + 0.3 mm; large SMA (SMA/SMB/SOP/SOT-223) get an extra 0.4 mm.

## L3 — Poor space utilization (empty regions, central crowding)
- **Mistake:** ~63 % of grid cells empty per side; central crowding + empty edges.
- **Root cause:** spiral-from-centre + central targets; zones did not tile the full board.
- **Why:** anchors sat mid-board and the packer grew inward-out from there.
- **Consequence:** sparse/auto-placed look; wasted copper; higher average net length.
- **Corrective action:** zones **tile the entire board** (minus hole keep-outs + tagged corridors); spread block anchors to fill each zone edge-to-edge.
- **Validation rule:** each functional zone 35–70 % filled; no contiguous empty area >25 mm² unless tagged corridor/thermal/mechanical.
- **Prevention rule:** every empty region must have a declared purpose; otherwise pull a block into it.

## L4 — Inconsistent alignment
- **Mistake:** only ~57–62 % of parts shared a row/column.
- **Root cause:** spiral displacement broke intended rows.
- **Why:** alignment was applied as a final grid-snap, after the spiral had already scattered parts.
- **Consequence:** untidy, slower inspection, "not engineered" feel.
- **Corrective action:** **align-first** — lay like-parts (decaps of one IC, gate-Rs, motor pads) in explicit rows/cols, then spiral only true overflow.
- **Validation rule:** ≥ 80 % of passives share an X-column or Y-row (±0.25 mm) with ≥2 peers.
- **Prevention rule:** assign each cluster an alignment axis + pitch before placement; snap to 0.5 mm grid.

## L5 — Large flyback diodes cram the motor channels
- **Mistake:** 7.1 mm SMA flybacks (D1–D4) couldn't fit between FET (x162.6) and pad (x168) at 5 mm row pitch → silk overlap, loose di/dt loop.
- **Root cause:** channel laid out as if flyback were small; horizontal 7.1 mm part too long for the gap.
- **Consequence:** L2 overlap + poor flyback loop.
- **Corrective action:** give flybacks a **dedicated inboard column rotated 90° (2.9 mm wide)** or widen the channel; keep ≤3 mm from the FET drain.
- **Validation rule:** flyback ≤3 mm from its FET drain pad AND no graphic overlap.
- **Prevention rule:** layout channels from the **largest** part's real footprint first.

## L6 — Decoupling not ≤2 mm from the power pin (known limit)
- **Mistake:** many HF decaps 2–12 mm from their IC power pin.
- **Root cause:** a 3.0×1.7 mm 0603 cannot sit on a 0.5 mm-pitch pin; generic spiral ejects collisions.
- **Consequence:** larger power loop, worse PDN/EMI.
- **Corrective action:** big ICs → cap on opposite side at the exact power-pin XY (via to pin); small SOT-23 → cap on same side beside the pin.
- **Validation rule:** ≥80 % of HF decaps ≤2 mm to a power pin; the rest flagged for interactive finish.
- **Prevention rule:** assign each decap to a **distinct individual power pin**; never the averaged pin.

## L7 — Power/test pads (VSYS/VBUS/GND) scattered
- **Mistake:** VBUS bulk caps stranded far from the charger; VSYS pads spread board-wide.
- **Root cause:** power nets are plane nets (In2) so the packer ignored their grouping.
- **Consequence:** untidy power section; harder probing; misleading "scatter".
- **Corrective action:** group power-entry caps with their regulator/charger in an aligned row at the entry.
- **Validation rule:** VBUS/charger-input caps ≤4 mm from the charger; like power pads aligned.
- **Prevention rule:** treat power-section passives as a grouped block even though the rail routes on a plane.
