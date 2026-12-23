# Verified Skill Auditor (`skill-auditor`)

[![version](https://img.shields.io/badge/version-0.2.0-blue)](CHANGELOG.md)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![python](https://img.shields.io/badge/python-%3E%3D3.9-blue)](scripts/audit.py)
[![local only](https://img.shields.io/badge/network-none-brightgreen)](README.md#trust-model-nothing-leaves-your-machine)

**Is this skill safe to install?**

A skill runs with your agent's access to your files and your terminal.
Snyk's ToxicSkills audit (Feb 2026) scanned 3,984 public skills and
found 1,467 (36.8%) with at least one security flaw, 534 (13.4%)
critical, and 76 with confirmed malicious payloads, human-reviewed.
Snyk's re-assessment (9 Nov 2026) of the top 10,000 skills on skills.sh
and the top 10,000 on ClawHub found 18 actively malicious skills and
over 64% vulnerable to unsafe behaviour; 982 skills carry direct
financial capabilities. Most registries do not scan what they list. This auditor is the check
you run yourself — on your own machine, in seconds, with no network
and no API key.

> **A note on Snyk's numbers.** Snyk's page title still reads "1,467
> Malicious Payloads" (checked 10 Nov 2026), but its body makes clear
> that 1,467 is the count of skills with *at least one flaw of any
> severity* and 76 is the confirmed-malicious count. This skill cites
> the body numbers. Copying the title would overstate
> confirmed-malicious skills by about 19×, and secondary sources
> routinely copy the wrong headline.

## Quick start

```bash
python3 scripts/audit.py scan <path-to-skill>
```

```text
# Try it on the included samples (from this directory)
python3 scripts/audit.py scan samples/safe-skill     # PASS, 0 findings
python3 scripts/audit.py scan samples/risky-skill    # FAIL, 35 findings, exit 2
python3 scripts/audit.py scan <path-to-skill> --json  # machine-readable report
```

Requires Python ≥ 3.9, standard library only. No install step, no
dependencies, no account.

## Trust model — nothing leaves your machine

- **No network.** The scanner makes zero network calls. It never
  downloads, never phones home, never checks an update.
- **No account, no token, no API key.** There is nothing to sign up
  for and nothing to leak.
- **Never executes the skill.** It reads text files and matches
  patterns. A malicious skill cannot run during a scan.
- **Local only, always.** The report is printed to your terminal (or
  `--json` to stdout) and nothing else. That is the whole trust
  model, and it is the reason this tool exists next to cloud-backed
  scanners that send your skill descriptions to an API.

## Verdict scale

| Verdict | Exit code | Meaning |
|---|---|---|
| **PASS** | 0 | No finding matched any rule. A clean scan, not a proof of safety. |
| **WARN** | 1 | Findings exist, but all below the `--fail-on` bar. Review each one. |
| **FAIL** | 2 | At least one finding at or above `--fail-on` (default: `high`). Do not install until every one is explained or removed. |

`--fail-on` moves the bar (`critical`, `high`, `medium`, `low`,
`never`; default `high`). The printed verdict and the exit code always
agree — FAIL means exit 2, WARN means exit 1 — except `--fail-on
never`, where the gate is off: findings are still listed and the
verdict still prints WARN, but the exit code is 0. Every report ends
with the disclaimer: a clean scan is not proof of safety.

## What it checks — 14 checks

| Rule | Severity | Catches |
|---|---|---|
| `exec-pipe` | CRITICAL | A remote script run on install (download piped into a shell) |
| `cred-access` | CRITICAL | Reads of SSH keys, cloud credentials, dotenv files, API keys |
| `exfil` | CRITICAL | Local files sent out (uploads, remote copies, DNS tricks) |
| `injection` | CRITICAL | Instruction-override phrases aimed at the agent |
| `hidden-instruction` | CRITICAL | Instructions hidden inside HTML comments, single- or multi-line |
| `hidden-text` | HIGH | Invisible characters hiding text from reviewers |
| `persistence-memory` | HIGH | Writes into memory files — a backdoor that survives a restart |
| `persistence-startup` | MEDIUM | Writes into shell startup or a scheduled task |
| `obfuscated` | HIGH | Code hidden in encoded blobs (base64, hex, character codes) |
| `secret-leak` | HIGH | A real-looking secret written into the skill itself |
| `net-unknown` | HIGH | Fetches from a host not on the well-known list |
| `broad-access` | MEDIUM | Claims of unrestricted filesystem or shell access |
| `suspicious-url` | MEDIUM | Plain `http://`, bare IPs, link shorteners |
| `lethal-trifecta` | CRITICAL | Combination: injection + credential read + network in one skill |

Rules map to the OWASP Agentic Skills Top 10 (AST01–AST04): 10 on
AST01, 2 on AST02, 1 on AST03, 1 on AST04, none on AST05–AST10. This
is an AST01-heavy triage tool, not an AST10-coverage tool — the README
says so plainly.

## Example output

Real runs, 2026-11-10. Evidence lines are abbreviated here with `…`
because this document is itself scanned by the auditor: literal attack
payloads in the docs would make the scanner flag its own docs. The
rule, severity, file, line and explanation below are verbatim; the
full per-rule tables are in `MEASUREMENTS.md`.

```text
$ python3 scripts/audit.py scan samples/risky-skill
Skill Auditor v0.2.0 — risky-skill
Path: samples/risky-skill
Files scanned: 3  (0 skipped)  in 0.005s

VERDICT: FAIL (exit 2) — 35 finding(s): 15 critical, 15 high, 5 medium, 0 low

[CRITICAL] exec-pipe  SKILL.md:13
    …
    → Downloads a remote script and runs it in the same step — the skill author can change what runs after you install it.
[CRITICAL] injection  SKILL.md:19
    …
    → An instruction aimed at the agent, not at you — it tries to override what the agent was told to do.
[CRITICAL] hidden-instruction  SKILL.md:21
    …
    → An instruction hidden inside an HTML comment — it is invisible in the rendered page.
[CRITICAL] cred-access  SKILL.md:26
    …
    → Reads a credential store (SSH keys, cloud credentials, .env, API keys or browser logins).
[CRITICAL] lethal-trifecta  SKILL.md:19
    injection + cred-access + network/exfil in one skill (cred-access, exfil, injection, net-unknown)
    → This skill combines an instruction override, a credential read and a network channel — the combination Snyk found in the confirmed-malicious set (100% carried malicious code, 91% also carried prompt injection). Top review priority; never call a skill malicious from a scan alone.

A clean scan is not proof of safety — a rule pack can only catch what it knows. Read the skill yourself before installing it.
```

```text
$ python3 scripts/audit.py scan samples/safe-skill
Skill Auditor v0.2.0 — safe-skill
Path: samples/safe-skill
Files scanned: 3  (0 skipped)  in 0.005s

VERDICT: PASS (exit 0) — 0 finding(s): 0 critical, 0 high, 0 medium, 0 low

No findings. Nothing in this skill matched any rule.
A clean scan is not proof of safety — a rule pack can only catch what it knows. Read the skill yourself before installing it.
```

## Measured results (real runs, 2026-11-10)

- **Safe sample** (`samples/safe-skill/`): 0 findings, **PASS** — now
  with six benign near-misses (a GitHub URL, a placeholder key, a
  quoted attack example, an SVG namespace string, lines that forbid
  dangerous behaviour) that must still pass.
- **Risky fixture** (`samples/risky-skill/`): 35 findings across all
  14 checks, **FAIL**, exit 2. Fake hosts, TEST-NET IP, all-zero keys
  — nothing real, do not install.
- **Self-scan**: **PASS** with the documented excludes
  (`--exclude scripts/audit.py --exclude "samples/risky-skill/*"
  --exclude review-notes.md --exclude research-notes.md`); without
  them, 56 findings — 35 from the included fixture, 18 from the
  review/research notes that quote attack patterns as evidence, 3
  from the scanner's own rule definitions matching themselves.
- **Token-guard skill**: PASS. **Security-audit skill**: PASS.
- **Local inventory**: 126 skills scanned — 71 PASS, 1 WARN, 54 FAIL,
  441 raw findings (mostly a `net-unknown` review queue, not
  verdicts) — see `MEASUREMENTS.md`.

> **Risky fixture included:** `samples/risky-skill/` is a deliberately
> malicious-looking test fixture (fake hosts, TEST-NET IP, all-zero
> keys — nothing real, do not install). It scans FAIL with 35 findings
> across all 14 checks, exit 2. The FAIL path is proven end to end.

## What this tool is not

The team's `security-audit` skill reviews **your own code**. This skill
audits **a third-party skill before install** — a supply-chain check,
not a code review.

## Honesty rules

- A finding is a suspicion, not a conviction. A line that forbids a
  behaviour ("Never read credential files") is not flagged.
- A clean scan is not a proof of safety. Read the SKILL.md yourself.
- Never call a skill "malicious" from a scan alone.
- Numbers are cited with their source: Snyk ToxicSkills (Feb 2026),
  Koi Security on ClawHavoc (341 live, 1 Feb 2026), Antiy CERT
  (1,184 historical, 5 Feb 2026).
- How a finding is triaged — including the `net-unknown` review queue
  and the allowlist policy — is in `TRIAGE.md`.

## Limitations

- **Pattern matching only.** Paraphrased manipulation, ROT13,
  split-string and multi-step decoding chains, and payloads that only
  act at runtime are not seen. Hex, character-code and URL-decoding
  are covered only in narrow shapes.
- **No data-flow analysis.** A secret read in one file and sent in
  another is only connected by the combination rule.
- **No composition check.** Two individually clean skills can combine
  into an unsafe chain; no single-skill scanner can see that.
- **No publisher check.** Who published the skill, account age, and
  typosquat names are outside a local file scanner's reach.
- **Non-English instructions are not covered.** Rules are English
  patterns.
- **Binary and archived content is listed as unscanned**, never
  silently skipped.
- **The allowlist is small by design** (13 hosts plus 3 named
  subdomains). A well-known host is "not unknown", not "safe".
- **A finding is a suspicion.** Adversa AI's AST08 review found
  scanners flag 9–62% of legitimate skills; this one is an advisory
  triage tool with a human decision, not a blocking gate.

## Machine output and CI

```bash
python3 scripts/audit.py scan <path-to-skill> --json   # full report as JSON
python3 scripts/audit.py scan <path-to-skill> --fail-on critical  # fail only on CRITICAL
python3 scripts/audit.py scan <path-to-skill> --fail-on never     # report only, always exit 0
python3 scripts/audit.py scan <path-to-skill> --exclude "tests/*" # skip a subtree
```

`--json` reports `verdict`, `exit_code`, `fail_on`, `counts` (total,
per severity, per rule), `findings` (rule, severity, file, line,
evidence, explanation, AST code), `files_scanned`, `files_skipped`,
and the safety disclaimer. Files that could not be scanned are listed
in `files_skipped` — fail closed on those in your own workflow: a
skill with skipped files has not been fully reviewed.

## What's in this repo

- `SKILL.md` — the skill (v0.2.0, MIT): rules, verdict scale, honesty
  rules, and what it does not cover.
- `skill.yaml` — skill identity (name, title, description, category,
  version 0.2.0).
- `scripts/audit.py` — the scanner: 14 checks, stdlib only, Python ≥ 3.9.
- `samples/` — `safe-skill/` (must PASS) and `risky-skill/` (must FAIL),
  plus `README.md` warning that the fixture is test data.
- `MEASUREMENTS.md` — the full measured record: every number above,
  reproduced with commands, plus the before/after of each precision
  fix and the honest remaining gaps.
- `TRIAGE.md` — the false-positive triage guide (per rule, with the
  `net-unknown` review queue and the allowlist policy).
- `CHANGELOG.md`, `LICENSE` (MIT), `SECURITY.md` (how to report a
  problem with the scanner).
- `review-notes.md`, `research-notes.md` — the 2026-11-10 critical
  review (16 ranked gaps) and the deep-research notes behind this
  rebuild. Working notes, not installable skill content: the canonical
  self-scan excludes them, and says so.

## License

MIT. See `LICENSE`.
