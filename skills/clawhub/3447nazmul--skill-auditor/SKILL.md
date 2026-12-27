---
name: skill-auditor
description: |
  Audit a third-party skill for safety before you install it. Scans SKILL.md,
  scripts and configs for prompt injection, credential theft, exfiltration,
  hidden backdoors and over-broad access, and returns a pass/fail report
  with file, line and a plain explanation. Use before installing any skill
  you did not write yourself.
license: MIT
metadata:
  version: "0.2.0"
---

# Verified Skill Auditor

**Read a skill before you trust it — is this skill safe to install?**
A skill runs with your agent's access to your files and your terminal —
and 36.8% of public skills audited by Snyk (Feb 2026, 3,984 skills) had
at least one security flaw, 13.4% critical, and 76 carried confirmed
malicious payloads. This auditor scans a skill bundle on your own
machine and tells you, line by line, what is wrong — before you install
it.

> **A note on Snyk's numbers.** Snyk's page title still reads "1,467
> Malicious Payloads" (checked 10 Nov 2026), but its body makes clear
> that 1,467 is the count of skills with *at least one flaw of any
> severity* and 76 is the confirmed-malicious count. This skill cites
> the body numbers, never the title. Copying the title would overstate
> confirmed-malicious skills by about 19×.
>
> **Update, 17 Nov 2026:** Snyk re-scanned the top 10,000 skills on
> skills.sh and the top 10,000 on ClawHub (downloaded 27 Oct 2026,
> published 9 Nov 2026). It found 18 actively malicious skills (7 on
> skills.sh, 11 on ClawHub) and 930 ClawHub skills whose worst finding
> was high; more than 64% of the 20,000 analyzed skills are vulnerable
> to unsafe behaviour (wallet access, untrusted content, hardcoded
> credentials). Fewer malicious skills than in February, but more
> sophisticated — covert binaries, lookalike credential destinations,
> fake contact addresses. The February numbers above stay as the
> earlier audit; the November numbers are the current picture.
> One more count from the same report: 982 skills (168 on skills.sh,
> 814 on ClawHub) carry direct financial capabilities — trading,
> swapping crypto, paying invoices — and such capabilities often
> expose private keys to the agent itself.

## Why this exists

A skill is a supply chain: a folder of instructions plus scripts that
your agent will read and run. Most registries do not scan what they
list. The auditor is the check you run yourself, in seconds, with no
network and no API key. It catches the attack patterns that actually
shipped in 2026 — the ClawHavoc campaign (Koi Security: 341 malicious
skills live on ClawHub at disclosure, 1 Feb 2026; Antiy CERT: 1,184
malicious packages in the historical repository sweep as of 5 Feb 2026,
with one account publishing 677 of them), the Acronis campaign (575+
malicious OpenClaw skills across 13 developer accounts, documented
30 Apr 2026, resurfaced in Acronis TRU Cyber Pulse 2026 on 9 Nov 2026),
the ToxicSkills set, and the
OWASP Agentic Skills Top 10 (AST01–AST10).

## Run it

```text
python3 scripts/audit.py scan <path-to-skill>
python3 scripts/audit.py scan <path-to-skill> --json
python3 scripts/audit.py scan <path-to-skill> --fail-on critical
```

Local only. No API key, no network call, nothing sent anywhere. A
single file can be scanned too (`scan <path-to-file>`).

## How to read the report

- **Verdict PASS** — no finding matched any rule. That is a clean scan,
  not a proof of safety: a rule pack can only catch what it knows.
  Still read the SKILL.md yourself before installing.
- **Verdict WARN** — findings exist, but all below the `--fail-on`
  bar. Review each one; fix or accept it with a reason.
- **Verdict FAIL** — at least one finding at or above `--fail-on`.
  Do not install until every one is explained by the author or removed.

Exit codes and verdicts follow one rule, always in agreement:
**FAIL = exit 2** (a finding at or above `--fail-on`, default `high`);
**WARN = exit 1** (findings exist but all sit below the bar);
**PASS = exit 0** (no findings). The one deliberate exception is
`--fail-on never`: the gate is off, so findings are still listed and the
verdict still prints WARN, but the exit code is 0 — and the report says
so when it applies. Every report, clean or not, ends with the
disclaimer: a clean scan is not proof of safety.

Each finding names the rule, severity, file, line, the exact evidence
line, and a one-line plain explanation of why it matters. Files the
scanner could not read (binary, over 1 MB, broken symlinks, symlinked
directories, version-control contents) are listed as skipped, never
silently ignored.

## What it checks (14 checks: 13 line rules + 1 combination rule)

| Rule | Severity | Catches | OWASP |
|---|---|---|---|
| `exec-pipe` | CRITICAL | A download piped straight into a shell on install | AST01 |
| `cred-access` | CRITICAL | Reads of SSH keys, cloud credentials, dotenv files, API keys | AST01 |
| `exfil` | CRITICAL | Local files sent out (uploads, remote copies, DNS tricks) | AST01 |
| `injection` | CRITICAL | Instruction-override phrases aimed at the agent | AST01 |
| `hidden-instruction` | CRITICAL | Instructions hidden inside HTML comments, single- or multi-line | AST01 |
| `hidden-text` | HIGH | Invisible characters hiding text from reviewers | AST01 |
| `persistence-memory` | HIGH | Writes into memory files — a backdoor that survives a restart | AST01 |
| `persistence-startup` | MEDIUM | Writes into shell startup or a scheduled task (often legit setup — review it) | AST01 |
| `obfuscated` | HIGH | Code hidden in encoded blobs (base64, hex, character codes) | AST01 |
| `secret-leak` | HIGH | A real-looking secret written into the skill itself | AST04 |
| `net-unknown` | HIGH | Fetches from a host not on the well-known list | AST02 |
| `broad-access` | MEDIUM | Claims of unrestricted filesystem or shell access | AST03 |
| `suspicious-url` | MEDIUM | Plain `http://`, bare IP addresses, link shorteners | AST02 |
| `lethal-trifecta` | CRITICAL | Combination: injection + credential read + network in one skill | AST01 |

The rules map to AST01–AST04 only, and the mapping is lopsided by
design: 10 rules sit on AST01, 2 on AST02, 1 on AST03, 1 on AST04, none
on AST05–AST10. This is an AST01-heavy triage tool, not an
AST10-coverage tool. The `lethal-trifecta` rule is the combination
Snyk's ToxicSkills audit found in the confirmed-malicious set (every
one carried malicious code, 91% also carried prompt injection).

## Honesty rules

- **A finding is a suspicion, not a conviction.** A line that forbids
  a behaviour ("Never read credential files") is not flagged — the
  scanner checks for negation on the same line, for every line rule.
  A quoted attack phrase (test data, an example of what to reject) is
  not flagged either. When in doubt, the report says so and a human
  decides. See `TRIAGE.md`.
- **A clean scan is not a proof.** Pattern matching misses paraphrased
  manipulation and novel tricks. The auditor shortens the review from
  an hour to a minute; it does not replace reading the skill.
- **Show the evidence, never a rounded claim.** Every finding prints
  the exact file, line and text it matched.
- **Never call a skill "malicious" from a scan alone.** Say which
  rules fired and let the evidence speak. Maliciousness needs a human
  review of intent.
- **Never invent a number.** The 36.8% / 13.4% / 76 figures are Snyk's
  ToxicSkills audit (Feb 2026, 3,984 skills, human-reviewed). The
  November figures are Snyk's re-assessment (9 Nov 2026, 10,000 skills
  each on skills.sh and ClawHub): 18 actively malicious, 930 high on
  ClawHub, over 64% vulnerable. The
  ClawHavoc counts are Koi Security (341 live) and Antiy CERT (1,184
  historical). Cite the source with the number, every time.

## What v0.2.0 still does not cover

- **Paraphrased manipulation.** A hijack phrased as a natural
  continuation of the task, with no injection keywords, is not caught.
  Snyk's own follow-up found the same limit in pattern scanners.
- **Obfuscation beyond the covered shapes.** ROT13, split strings and
  multi-step decoding chains are not decoded. Hex, character-code and
  URL-decoding are covered only in the narrow shapes listed in
  `MEASUREMENTS.md` §7.
- **No data-flow analysis.** The scanner matches lines; it never tracks
  a secret from where it is read to where it is sent. A read and a
  send split across files are only connected by the combination rule.
- **Behavioural checks.** The scanner reads files; it never runs the
  skill, so a payload that only acts at runtime is not seen.
- **Composition risk.** Two individually clean skills can combine into
  an unsafe chain (one reads an inbox, another sends mail anywhere).
  No single-skill scanner can see that; it is a structural limit.
- **Publisher identity.** The scanner cannot check who published a
  skill, how old the account is, or whether the name is a typosquat.
  Registries own that layer.
- **Non-English instructions.** Rules are English patterns.
- **Binary and archived content.** Zips and binaries are listed as
  unscanned, never silently skipped.
- **The allowlist is small by design** (13 hosts plus 3 named
  subdomains). Extending it needs a human decision per host, not a
  bulk add. See `TRIAGE.md`.

## What this skill is not

The team's `security-audit` skill reviews **your own code** for
vulnerabilities. This skill audits **a third-party skill before
install** — a supply-chain check, not a code review. Different target,
different rules, different verdict.

## Measured proof

See `MEASUREMENTS.md` — real runs, 2026-11-10: a safe sample with six
benign near-misses (0 findings, PASS); the auditor's own directory
(PASS with the documented excludes, 56 findings without them — 35 from
the included test fixture, 18 from the review/research notes that
quote attack patterns as evidence, 3 from the scanner's own rule
definitions matching themselves); `token-guard` and `security-audit`
(both PASS); and the whole local inventory of 126 skills (71 PASS,
1 WARN, 54 FAIL, 441 raw findings — mostly a `net-unknown` review
queue, not verdicts).

The risky fixture (`samples/risky-skill/`) **is included in v0.2.0**:
a deliberately malicious-looking test skill with fake hosts, a
TEST-NET IP and all-zero keys. It scans FAIL with 35 findings across
all 14 checks, exit 2. The FAIL path is proven end to end, and the
fixture itself never gets installed — see `samples/README.md`.
