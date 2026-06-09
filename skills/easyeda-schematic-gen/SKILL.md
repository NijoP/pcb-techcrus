---
name: easyeda-schematic-gen
description: >-
  Generate clean EasyEDA (Pro / Std-with-eda.* API) schematics section-by-section
  using a standalone JavaScript script. Use this WHENEVER the user is building or
  wiring a schematic in EasyEDA, asks for an EasyEDA "standalone script", wants to
  place parts + net labels programmatically, mentions usb.js/charger.js-style
  section scripts, or hits EasyEDA part-search / wiring / designator problems.
  Builds ONE section per run, connects everything by NET NAME, and is verified
  against a build sheet. Always pair with senior-hw-review for the verdict.
---

# EasyEDA Section Schematic Generator

Build a schematic in EasyEDA **one section at a time** with a standalone JS script that
runs in **Settings ▸ Extensions ▸ Standalone Script**. Connectivity is by **net name**
(named wire stubs), so exact placement doesn't affect the netlist — the build sheet is
the source of truth.

## When to use
- "Build the <USB/charger/LDO/...> section in EasyEDA", "write a standalone script",
  "place these parts and wire them", "the script picked the wrong part / shorted pins /
  shows R? designators", "labels overlap the symbol".

## Workflow (do this every time)
1. **Read the truth source.** Open `build_sheet.md` (and `net_connection.md` if present).
   Identify the section's parts (ICs/connectors/FETs) and passives with their **exact
   nets** (pin → net) and values. The build sheet wins over any assumption.
2. **Copy the template** `scripts/section_template.js` and fill **only the CONFIG block**
   at the top: `BASE_X/Y`, the `PARTS` array (ref, search query, match token(s), pin-map),
   and the `PASSIVES` array (ref, R|C, value, netA, netB). One section per file
   (e.g. `charger.js`). Do NOT change the engine below the CONFIG line.
3. **Pin maps:** key by the symbol's **pin NAME** (e.g. `VCC`, `CHRG`, `DOUT`) with a
   `#<pinNumber>` fallback. Map shield/EP/NC pins too (`EP:"GND"`, `NC:null`). You will
   not know every symbol's pin names up front — that's fine, the run logs `UNMATCHED`.
4. **Run it**, open the F12 Console, read the `[GEN]` log. Then fix-and-rerun on:
   - `SKIP <ref>` → part not found / token didn't match → adjust the query/token, or it's
     not in the (offline) library → go online or add it by hand.
   - `UNMATCHED <ref> #n '<NAME>'` → the symbol's real pin name differs → add that name to
     the pin-map (e.g. DW01A uses `DOUT/COUT/VM`, not `OD/OC/CS`).
   - `wire FAIL` → almost always overlapping stubs; the rotation-based router prevents it,
     so check the part isn't a weird symbol.
5. **Designators:** the script CANNOT set them (the API exposes no Designator field).
   Run **Design ▸ Annotate** afterwards. Annotate **project-wide** so refdes are unique
   across pages (per-page annotation creates `R1` collisions between sections).
6. **Verify** with the `senior-hw-review` skill: net-by-net vs the build sheet, issue a
   PASS/FAIL verdict, fix, re-run until clean. Then move to the next section.

## Hard rules (these are the lessons that make it work — see references/ for the why)
- **Never take `search()[0]`.** EasyEDA search is fuzzy/ranked. Token-match the result
  name; **reject arrays/networks** (`4D03…`, `CAY16`, `EXB`, "array"); for passives search
  `"<value> 0603 <resistor|capacitor>"` and prefer the first **clean single** of the right
  type. (Taking [0] gave a buzzer for "AO3400" and a 10 nF cap for "10 µF".)
- **Connect by NET NAME**, via `eda.sch_PrimitiveWire.create([x,y,x2,y2], netName)`. Net
  labels are virtual in Pro. Same name = same node across the whole schematic.
- **Stub direction = axis from `pin.rotation`, sign from the symbol centroid.** This stops
  adjacent pins shorting (the classic CC2/VBUS/GND short). `OUT≈90` so labels clear the body.
- **Normalize pin names**: strip trailing `#` and leading `/`/`~`.
- **Online search rate-limits** → retry 4× with backoff + ~150 ms between parts.
- **One schematic, multiple PAGES** — not separate schematics. Separate schematics don't
  share a netlist (shared rails won't merge) and break designator uniqueness.
- **Offline mode** only sees the local library; specialty parts (ESP32 modules, sensors,
  MAX17048, …) will SKIP — go online once to fetch them, then re-run.

## Files
- `../section_template.js` — the proven engine; edit only the CONFIG block. Read it
  before writing a section script; it already implements every rule above. (Working section
  scripts in the repo root — `usb.js`, `charger.js`, `protection.js` — are real examples.)
- `references/easyeda_pro_api.md` — the `eda.*` API surface, exact method signatures, and
  the full pitfalls catalogue with the reasons. Read it when adapting the engine, debugging
  a new symbol, or when something behaves unexpectedly.
