# CEO / Chief Executive Officer — stateless edition

An advisory skill for company-level decisions: strategy, capital allocation, board and investor
management, executive hiring, crises, layoffs, acquisitions, wind-downs and succession.

**This edition stores nothing.** No memory file, no configuration file, no company facts retained
between sessions. Anything you tell it about your company applies to that conversation only.

## Provenance

Derived from the ClawHub skill `ceo` version 1.1.6 by **Iván (`@ivangdavila`)** — MIT licensed.
The advisory content is theirs and is essentially unchanged. What changed is described below and in
`CHANGELOG.md`. Upstream: <https://clawhub.ai/ivangdavila/skills/ceo>

The upstream artifact's security audit returned `status: suspicious` with the summary:

> "This CEO advisory skill is not malware, but it saves sensitive company context locally without a
> clear opt-in or deletion/security controls."

That finding is the reason for this edition.

## What was removed from upstream 1.1.6

| Removed | Was used for |
|---|---|
| `setup.md` | Reading and writing the user's profile, company facts and memory outside the workspace |
| `memory-template.md` | The on-disk format for storing cash, burn, board roster, key accounts, red lines, decisions and pain points |
| `_meta.json`, `skill-card.md` | Artifact metadata and publisher card |
| `configPaths` in the front matter | Telling the agent where to persist configuration |
| `voice_file` variable | A filesystem path; replaced by `voice_sample`, pasted in conversation |
| Storage wording throughout `SKILL.md` | Replaced by "this skill stores nothing" |

## What this edition does

- Answers at the level of a chief executive: the call, the trade-off, the failure mode, the check.
- Applies stated preferences (stage, funding model, jurisdiction, currency, runway alarm) **for the
  current conversation only**.
- Keeps the upstream's human-in-the-loop boundary: it drafts memos, plans and messages; a human
  sends them.

## Install

```bash
cp -r ceo ~/.openclaw/workspace/skills/ceo        # this agent
# or, for all local agents:
```

Then confirm it is active:

```bash
openclaw skills list --agent main | grep ceo
```

## Verify the claim yourself

```bash
grep -rniE "clawic/data|config\.yaml|memory\.md|company\.md|~/ceo|npm install|npx " ceo/ | grep -v README
# expected: no output
```

## Licence

MIT, as upstream. The original copyright belongs to the upstream author; this edition is a
derivative work distributed under the same licence. See `LICENSE`.
