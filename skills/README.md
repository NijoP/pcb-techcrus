# Project Skills — Techcrus "Light Dome"

This folder captures **how this project is worked**, so a fresh session can reproduce it.
The root [`CLAUDE.md`](../CLAUDE.md) auto-loads each session and tells the agent to follow these.

## The three skills (read the one that fits the task, in full, before acting)
| Skill | Use it for |
|-------|-----------|
| [`hw-design-docs/SKILL.md`](hw-design-docs/SKILL.md) | Write/maintain `docs/build_sheet.md` (truth source), `docs/net_connection.md` (netlist + master index), BOM, constraint/verdict docs. |
| [`easyeda-schematic-gen/SKILL.md`](easyeda-schematic-gen/SKILL.md) | Build one EasyEDA schematic section at a time with a standalone JS script (`*.js`). Engine = [`section_template.js`](section_template.js); API + pitfalls = [`easyeda-schematic-gen/references/easyeda_pro_api.md`](easyeda-schematic-gen/references/easyeda_pro_api.md). |
| [`senior-hw-review/SKILL.md`](senior-hw-review/SKILL.md) | Evaluate a section/project net-by-net vs the truth source and issue a PASS / CONDITIONAL / FAIL verdict. |

## The loop (always)
**docs** (hw-design-docs) → **generate one section** (easyeda-schematic-gen) → **review + verdict** (senior-hw-review) → fix → next section.

## Standing posture
Act as **both a senior software engineer and a senior hardware/PCB engineer**: rigorous,
quantified, honest verdicts; "place nothing over wrong"; verify each section before moving on.

## Files
- `section_template.js` — the clean section-builder engine (edit only the CONFIG block).
- `easyeda-schematic-gen/`, `hw-design-docs/`, `senior-hw-review/` — the three skills.

## How these load (packaged as a plugin)
These three skills are bundled into the **`light-dome-hw`** plugin, defined by the repo's
[`.claude-plugin/marketplace.json`](../.claude-plugin/marketplace.json) (marketplace
`light-dome-skills`, `source: ./skills`). This committed manifest makes the skills travel with
the repo. A **fresh clone** activates them once with:

```
claude plugin marketplace add /abs/path/to/this/repo
claude plugin install light-dome-hw@light-dome-skills --scope project
```

The plugin caches the **committed** `skills/` tree (keyed by commit), so after editing a skill,
**commit** then `claude plugin marketplace update light-dome-skills` to refresh the cache. The
enable-state lives in the gitignored `.claude/settings.json`, so the install step is per-clone;
the skill *content* is fully tracked in git.
