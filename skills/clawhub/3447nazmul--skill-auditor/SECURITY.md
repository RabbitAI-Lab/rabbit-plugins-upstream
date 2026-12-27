# Security — Verified Skill Auditor

## What this tool is

A local, read-only pattern scanner. It reads text files in a skill
directory, matches them against a rule pack, and prints a report. It
never executes the skill, never makes a network call, never sends
anything anywhere, and never writes into the scanned skill.

## Reporting a problem with the scanner

If the scanner itself is wrong — a false positive it should not emit, a
missed pattern, a crash, or a security concern in `scripts/audit.py` —
do **not** open a public issue with a live payload in it. Report it to
the maintainer (Md Nazmul Haque) through the same channel you received
this skill, with:

- the scanner version (`Skill Auditor vX.Y.Z` in the report header),
- the exact command run,
- the file and line that misbehaved (redact any real secret first),
- what you expected and what happened.

## What not to report here

- A finding on a skill you scanned. That is the scanner doing its job:
  a finding is a suspicion, not a conviction. Triage it with
  `TRIAGE.md`.
- A real leaked secret you found in a third-party skill. Rotate the
  secret first, then tell the skill's author; do not paste the secret
  into any report.
- A request to add a host to the allowlist. That is a human decision
  per host, described in `TRIAGE.md` — not a vulnerability report.

## Private by design

The scanner has no telemetry, no update check, and no network code.
There is nothing to opt out of. If a future version adds any network
use, it must be opt-in and off by default, and this file must say so.
