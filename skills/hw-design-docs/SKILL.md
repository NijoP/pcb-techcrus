---
name: hw-design-docs
description: >-
  Produce and maintain the engineering documentation set for a hardware / PCB
  project: build_sheet.md (the place-and-wire TRUTH SOURCE), net_connection.md
  (the net-label netlist with a master net index), the phase docs (requirements,
  architecture, component research, BOM, power, RF, schematic/PCB plans, risk,
  readiness), and constraint/verdict docs. Use WHENEVER the user asks to create
  or update a build sheet, net list/netlist, BOM, hardware design docs, or to
  turn a client spec / call / sketch into engineering docs. build_sheet.md and
  net_connection.md are the source of truth for the easyeda-schematic-gen skill.
---

# Hardware Design Documentation

Two documents drive everything downstream and must be exact: **`build_sheet.md`** (how a
human/Claude places-and-wires the schematic) and **`net_connection.md`** (the canonical
netlist). The schematic generator and the senior review both treat these as ground truth,
so keep them correct and in sync.

## The doc set (numbered phase docs are optional; the two below are mandatory)
- **`net_connection.md`** — the netlist. Net dictionary + per-section `pin → net` tables +
  a **master net index** (every pin on every net). This is the authoritative connectivity.
- **`build_sheet.md`** — the actionable place-and-wire checklist derived from the net list.
- *(Optional, for full packages)* `01_Requirements … 14_Readiness`, `16_Constraints_Verdict` —
  the analysis trail. Cross-link them; give each a one-line change-log banner when edited.

## How to write `net_connection.md`
1. **§0 Net dictionary** — name every net with a one-line meaning, grouped (power/ground,
   buses, signals, actuation, RF). Use stable names: `VBUS, BAT+, B-, VSYS, +3V3, GND, GNDA,
   I2C_SDA/SCL, SPI_SCLK/MOSI/MISO, PWMn, Mn, WS_DIN, …`.
2. **Per-section pin→net tables** — for each IC/connector: `Pin → Net`. For each 2-terminal
   passive: `value | END-A net | END-B net` (the two nets it bridges). Map shield/EP/NC pins.
3. **§ Master net index** — for each net, list **every pin on it** (e.g. `I2C_SDA = U1.IO2 +
   U3.SDA + U6.SDA + U9.SDA + R17`). This is the DRC/"Check Nets" target and the thing the
   senior review audits against.
4. State the wiring method (net-label / named-wire) and any GPIO/pin map up front.

## How to write `build_sheet.md`
Mirror the net list, section by section, as a tick-list for capture. For **every part**:
- `[ ] <ref>` + **library search term** (the exact part name to find, e.g. `TP4056`,
  `ESP32-C3-MINI-1U-N4`, `USBLC6-2SC6`) — these become the queries in the generator.
- a **pin → NET table**.
- every **passive as `[ ] value · END-A net · END-B net`** with the value.
Put **build order** at the top (power → MCU → sensors → actuation → headers → verify) and a
"wiring method" note (place part → net-label each pin → same name connects). Add a
verification checklist (compile/DRC, net membership = net_connection §master-index, single
star ground tie). **build_sheet.md is the truth source** — when anything conflicts, it wins,
and the generator/review defer to it.

## Truth-source & sync rules
- One fact, one place: nets live in `net_connection.md`; the build sheet references them.
- When a client call/sketch/brief changes a decision, **update both docs** and add a dated
  `🔄` banner naming what changed and why. Surface — don't silently bury — any conflict with
  prior assumptions (e.g. "client says optical-flow; docs assumed ToF").
- Keep exact part identity in the build sheet (name + footprint, and an LCSC # if you want
  the generator to fetch the precise part). EasyEDA library search keys off these.

## Constraint / verdict docs (when asked to "evaluate the project")
Write a `NN_Constraints_Verdict.md`: a quantified constraint register (id, severity,
quantified basis, resolution, mapped risk), a short priority-fixes list, and a single
**engineering verdict box** (GO / CONDITIONAL GO / NO-GO with the conditions). Reconcile the
risk register and readiness doc to it. (Pair this with the `senior-hw-review` skill, which
covers the *evaluation* method; this skill covers *writing it down*.)

## Style
Imperative, quantified, honest. Tables for pin→net and BOM. Cross-link docs. Convert relative
dates to absolute. Don't restate what the schematic/repo already encodes — capture the
*non-obvious* decisions and the *why*.
