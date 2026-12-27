# Security notes

## Why this edition exists

Upstream `ceo` 1.1.6 was audited as `suspicious`: it stored sensitive company context locally
without opt-in or deletion controls. This edition removes that storage layer entirely.

## What this package contains

- Markdown only. No scripts, no executables, no network calls, no install hooks.
- No file paths outside the skill directory.
- No instructions to read or write memory, configuration or company files.

## Verifying

```bash
grep -rniE "clawic/data|config\.yaml|memory\.md|company\.md|~/ceo|npm install|npx " . | grep -v README
grep -rniE "(~/[A-Za-z0-9_./-]+|/(etc|var|home|root|opt|tmp)/)" . | grep -v README
```

Both should return nothing. A hit on the word "subprocessors" in `governance.md` is a false
positive from GDPR wording, not a command.

## Scope of the claim

This package has **not** been through the ClawHub scanner. The statement above is that the
flagged *behaviour* is absent — verifiable by grep — not that a third party has certified it.
