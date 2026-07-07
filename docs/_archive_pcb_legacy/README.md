# Archived — legacy PCB-layout / routing workflow (superseded 2026-07-01)

These files belong to the **old workflow** (schematic captured in EasyEDA → exported to KiCad →
PCB placement/routing/DRC/manufacturing at various board sizes: 32×32, 45×35, 55×35, 70×35,
100×50). That workflow is **no longer active**.

The project has been **re-focused on schematic validation first**: prove the schematic is
electrically correct before any PCB work resumes. The new client board size is **40 × 55 mm**
(supersedes every size referenced in these archived docs).

Nothing here is deleted — it is preserved for reference (current/thermal budgets, EMI rules,
IPC-2221 width tables, KiCad migration recipe, DRC ground-truth method). The **live** engineering
knowledge needed to validate the schematic lives in the active `docs/` set:
`01`–`08`, `12`–`14`, `16`, `build_sheet.md`, `net_connection.md`, `Schematic_Explanation_Report.md`,
`Schematic_Guide.md`, `44_Status_LED_Evaluation.md`, `evaluator.md`.

If PCB layout resumes, re-plan against the 40 × 55 mm outline — do not reuse the old board files verbatim.
