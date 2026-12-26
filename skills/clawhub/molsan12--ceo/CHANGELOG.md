# Changelog

## 1.2.0 — stateless edition

Behavioural change, not a content change.

**Removed**
- `setup.md` and `memory-template.md`: the entire local storage layer for user preferences,
  company facts and memory (cash, burn, board roster, key accounts, red lines, decisions,
  open threads, pain points).
- `configPaths` from the front matter, which directed the agent to a directory outside the
  workspace for persistence.
- Every instruction to read or write `config.yaml`, `company.md` or `memory.md`.
- The `voice_file` setting (a filesystem path); replaced by `voice_sample`, supplied in
  conversation.
- Install/promotional call-to-action in "Related Skills" and the footer. Attribution retained.

**Changed**
- `SKILL.md` now states explicitly that the skill stores nothing and keeps no company facts
  between sessions.
- Configuration values and stated preferences apply for the current session only.
- The "Company context" preference area asks for stage facts instead of recording them.

**Kept unchanged**
All advisory material: the nine core rules, "By Company Stage", "By Operating Context",
"Human-in-the-Loop", "Output Gates", "Traps", "Where Experts Disagree", and the twenty-six
topic chapters (`strategy`, `decisions`, `metrics`, `board`, `fundraising`, `finance`, `pricing`,
`people`, `scaling`, `layoffs`, `communication`, `crisis`, `pivot`, `competition`, `customers`,
`partnerships`, `acquisitions`, `exit`, `cofounders`, `governance`, `first-90-days`, `succession`,
`shutdown`, `international`, `pe-backed`, `ceo-operating-system`).

## 1.1.6 and earlier

See the upstream skill: <https://clawhub.ai/ivangdavila/skills/ceo>
