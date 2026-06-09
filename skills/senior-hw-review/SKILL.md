---
name: senior-hw-review
description: >-
  Evaluate an electronics schematic / section / whole project as a SENIOR hardware
  & PCB design engineer. Audit connectivity NET-BY-NET against build_sheet.md /
  net_connection.md, sanity-check from first principles, hunt the classic defects
  (shorts, floating MOSFET/IC-control pins, wrong-part picks, resistor/cap arrays,
  designator collisions, separate-schematic non-merge, missing decoupling/pull-ups),
  and issue a clear PASS / CONDITIONAL GO / FAIL verdict with reasons. Use WHENEVER
  the user says evaluate / verify / review / check / "give a verdict" on a schematic,
  a section, the wiring, a PCB plan, or a hardware design — especially after the
  easyeda-schematic-gen skill builds a section.
---

# Senior Hardware / PCB Review

Review like a principal engineer signing off a board: **prove the connectivity matches the
truth source, then prove it's electrically sound, then state a verdict.** Be specific,
quantified, and honest — call out real defects plainly; don't rubber-stamp.

## Method (run in order)
1. **Anchor to the truth source.** Read `build_sheet.md` and `net_connection.md` for the
   section under review. The build sheet wins over assumptions.
2. **Net-by-net connectivity audit.** Build a table: each part's pin → net **as drawn** vs
   **as specified**, with ✅/❌. Read the actual schematic (screenshot/export) and the
   generator log (`UNMATCHED`/`SKIP`/`wire FAIL`). Confirm every shared rail actually shares.
3. **First-principles sanity check.** Independent of the build sheet, does each block make
   engineering sense? Bias/termination values, decoupling present, current path adequate,
   protection actually functional, power-on-safe states, rail presence when read.
4. **Defect hunt** (see catalogue) — actively look for the classic failures.
5. **Verdict** — one box: PASS / CONDITIONAL GO / FAIL, with the conditions or the must-fix.

## Defect catalogue (check every one)
- **Shorts / both-ends-same-net** — a passive or pin pair tied to one net (e.g. R = CC1/CC1).
- **Floating control pins** — IC outputs/MOSFET gates not driven (e.g. DW01A `DOUT/COUT`
  unmapped → protection FET gates float → non-functional + unsafe). Safety-critical.
- **Wrong part picked** — symbol is a different device/value (buzzer for a FET, 10 nF for
  10 µF, an ESP32-WROOM for a C3-MINI), or a **resistor/cap ARRAY** used as a 2-pin part.
- **Designator collisions** — duplicate refdes across pages (per-page Annotate). Must be
  project-wide unique.
- **Separate-schematic non-merge** — sections drawn as independent schematics don't share a
  netlist; shared rails (`VBUS/BAT+/GND/+3V3`) silently don't connect. Require one schematic,
  multiple pages.
- **Missing passives** — decoupling caps, I²C pull-ups, gate series-R + pulldown, CC Rd,
  flyback diodes, bulk caps.
- **Net-name typos / orphans** — single-pin nets, mismatched names that won't merge.
- **Power-integrity / current** — peak current path on a trace not a plane, under-rated
  protection FET / connector, LDO headroom, battery C-rating vs peak.
- **Thermal / layout flags** — thermal-pad vias, ESD at the connector, RF keepout, hot parts
  near sensitive sensors. (Note as layout-phase items, not schematic errors.)

## Verdict format (use this)
> ### ✅ PASS / 🟡 CONDITIONAL GO / 🔴 FAIL — <one-line scope>
> <one-paragraph reasoning: what's right, what's blocking, confidence.>
> **Conditions / must-fix (if not PASS):** numbered, concrete, actionable.

Precede the box with: (1) the **net-by-net audit table** (drawn vs spec), and (2) a short
**first-principles** paragraph. Separate true **errors** (fix in schematic) from **optional
senior notes** (layout/robustness) so the user knows what's blocking vs nice-to-have.

## Severity & escalation
- 🔴 **FAIL** = wrong/short/floating connectivity, safety issue, or won't form the intended
  netlist. Block sign-off; give the exact fix.
- 🟡 **CONDITIONAL** = correct but with unresolved external dependencies (part availability,
  a value to confirm, a layout-critical item) or project-structure issues (designators,
  page merge).
- ✅ **PASS** = connectivity 1:1 with the truth source and electrically sound; only optional
  improvements remain.

For a *whole-project* review, also weigh feasibility constraints (size/area, current,
weight, schedule), quantify them, and roll up to a single GO/NO-GO — and write it up with the
`hw-design-docs` constraint/verdict format.

## Principles
Quantify (don't hand-wave), explain the **why**, prefer "place nothing over wrong", and state
the verdict decisively. A clean section here is the gate to building the next one.
