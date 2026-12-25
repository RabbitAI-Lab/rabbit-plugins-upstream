# Changelog — Verified Skill Auditor

All notable changes, newest first. Dates are the day the change was
measured, not the day it was imagined: every number in this file comes
from a run listed in `MEASUREMENTS.md`.

## 0.2.0 — data update 2026-11-21 (no code change)

- Snyk re-assessment detail added from the same 9 Nov 2026 report
  (research.snyk.io, read live 2026-11-21): 982 skills with direct
  financial capabilities (168 skills.sh, 814 ClawHub) — trading,
  crypto swaps, invoice payments — often exposing private keys to the
  agent. A secondary summary's "1,023" figure was checked against the
  primary source and NOT used: the report says 168 + 814 = 982.
- Scans re-run 2026-11-21: safe-skill PASS, risky-skill CRITICAL
  lethal-trifecta (unchanged). No version bump.

## 0.2.0 — data update 2026-11-17 (no code change)

- Snyk's November re-assessment added (9 Nov 2026, research.snyk.io):
  18 actively malicious skills of 20,000 scanned (7 skills.sh, 11
  ClawHub), 930 high-severity on ClawHub, over 64% vulnerable. The
  February ToxicSkills numbers stay as the earlier audit.
- Acronis campaign added: 575+ malicious OpenClaw skills across 13
  developer accounts (documented 30 Apr 2026, resurfaced in Cyber
  Pulse 2026 on 9 Nov 2026).
- Sample scans re-run 2026-11-17: safe-skill PASS (0 findings),
  risky-skill CRITICAL lethal-trifecta. No rule changes, no version
  bump.

## 0.2.0 — 2026-11-10 (careful rebuild of the v0.1.0 sample)

The v0.1.0 build was too fast; this rebuild fixes the 16 ranked gaps
in the 2026-11-10 critical review, each fix measured before and after
on the real skills it affects.

### Fixed — correctness

- `.github/` is now scanned. The skip matched any name starting with
  `.git`, which swallowed `.github/` (workflows live there). The skip
  now matches only the directory literally named `.git`, and skipped
  paths are listed in the report.
- Symlinked directories are listed as skipped instead of being silently
  invisible. Symlinked files pointing outside the skill are listed and
  not read; symlinked files pointing inside are still followed. Broken
  symlinks are listed too.
- Printed verdict and exit code now agree under `--fail-on`. One rule:
  FAIL (exit 2) is a finding at or above `--fail-on`; WARN (exit 1) is
  findings below it; PASS (exit 0) is no findings. `--fail-on never`
  lists findings, prints WARN, and exits 0 — the one deliberate
  exception, stated in the report when it applies.
- `is_known_host` no longer allows any subdomain of an allowlisted
  host. Only exact hosts plus an explicit safe-subdomain list pass
  (`gist.github.com`, `www.github.com`, `docs.github.com`).
  `evil.github.com` now fails, and `*.github.io` stays unlisted
  (user-controlled pages).
- `URL_RE` now handles uppercase schemes (`HTTPS://…`) and URLs with
  userinfo (`https://user:pass@host/…`), and bracketed IPv6 literals.
  A bracketed value that is not an IPv6 literal (a template
  placeholder such as `[Target Domain]`) is not treated as a host.

### Fixed — precision (each measured before/after, see MEASUREMENTS §5)

- `exec-pipe` no longer fires on a pipe inside a quoted string.
- The negation guard ("Never…", "Do not…") now applies to every rule,
  not only prose rules — including `exec-pipe`, `exfil`, `obfuscated`,
  `secret-leak`, the URL rules, and instructions inside HTML comments
  (a comment saying a value "can never execute" is denying it).
- `suspicious-url` no longer fires on XML namespace identifiers or
  licence-text URLs.
- `injection` no longer fires on an attack phrase quoted as test data
  or as an example. An apostrophe (don't, it's) never hides a match.
- `secret-leak` placeholder guard now covers test-fixture values such
  as `fixture-key`, plus quoted values made only of lowercase words
  (`gemini-key`, `gateway-token`). A realistic-looking key
  (`phc_…`, mixed case and digits) is still flagged for human review.
- `net-unknown` is unchanged in rule strength — no host was allowlisted
  that was not verified. The flood is documented honestly in `TRIAGE.md`
  with the real counts.

### Added — coverage (verified at pattern level, 67 checks, 0 failures)

- Multi-line `<!-- -->` comments are now scanned, not only single-line
  ones.
- `cred-access`: `grep`/`head`/`sed`/`tail`, `shutil.copy`,
  `Path(...).read_text()`, and paths `~/.kube/config`, `~/.netrc`,
  `~/.config/gh/hosts.yml`.
- `exfil`: `scp`/`rsync`, `sftp`/`ftp`, the curl file-upload flag,
  `urllib.request.urlopen` with a data argument, `httpx.post` with a
  body, `fetch()` with a body, DNS exfil via command substitution.
- Persistence: `tee -a`, `sed -i`, Python `open(..., "w"/"a")` writes,
  `Path(...).write_text()`, and absolute paths (`/home/…`, `/Users/…`).
- `hidden-text`: U+202E RTL override, bidi isolates, soft hyphen,
  tag characters (U+E0000–U+E007F) on top of the zero-width set.
- `secret-leak`: `sk-ant-…`, `github_pat_…`, `glpat-…`, JWT shape,
  unquoted `password=…` (with guards against schema definitions and
  variable references).
- `obfuscated`: hex decoding, character-code construction, and
  URL-decoding inside `eval`/`exec` (narrow shapes only — the full
  list is in `MEASUREMENTS.md` §7).
- New combination rule `lethal-trifecta` (CRITICAL): a skill firing
  injection + credential-access + network/exfil together gets one
  extra escalation finding. It fires on the risky fixture and on no
  other skill in the 126-skill inventory.

### Added — samples and docs

- `samples/safe-skill/` now carries six benign near-misses that must
  still scan PASS: a GitHub URL, a placeholder key, a quoted attack
  example, an SVG namespace string, a forbidden-behaviour line, and a
  quoted pipe. It still scans PASS, 0 findings.
- `samples/README.md` warns that the risky fixture is test data with
  fake values and must never be installed.
- The risky fixture gained a second wave of payloads exercising the new
  rules (multi-line comment, `scp`, the curl file-upload flag, `tee -a`,
  `sk-ant-…`, a JWT shape, a U+202E line, `Path.read_text`,
  `shutil.copy`, `bytes.fromhex`). It now scans FAIL with 35 findings
  across all 14 checks.
- `LICENSE` (MIT), `CHANGELOG.md` (this file), `TRIAGE.md`
  (false-positive triage guide), `SECURITY.md` (how to report a problem
  with the scanner).
- `SKILL.md` no longer contradicts itself about the fixture (it is
  included), the ClawHavoc attribution is corrected (Koi Security:
  341 live on 1 Feb 2026; Antiy CERT: 1,184 historical as of
  5 Feb 2026), and exit codes including `--fail-on` are documented.
- `README.md` restructured: cited Snyk numbers first (with the
  page-title warning), one-command install, a "nothing leaves your
  machine" box, a counted rule table, the verdict scale on the first
  screen, a real FAIL/PASS example, and a Limitations section.
- The "a clean scan is not proof of safety" disclaimer is now printed
  in every scanner report and carried in the `--json` output.
- Single-file scan is supported (`scan <path-to-file>`); a missing
  path errors cleanly on stderr with exit 2.

### Measured (2026-11-10, full inventory of 126 skills)

- v0.1.0 on the same tree: 71 PASS / 1 WARN / 54 FAIL, 488 findings.
- v0.2.0: 71 PASS / 1 WARN / 54 FAIL, 441 findings.
- The full before/after per rule and per fix is in `MEASUREMENTS.md`.

## 0.1.0 — 2026-11-10 (first sample)

- 13 line rules (`exec-pipe`, `cred-access`, `exfil`, `injection`,
  `hidden-instruction`, `hidden-text`, `persistence-memory`,
  `persistence-startup`, `obfuscated`, `secret-leak`, `net-unknown`,
  `broad-access`, `suspicious-url`), mapped to OWASP AST01–AST04.
- Safe sample (PASS), risky fixture (FAIL, 22 findings), self-scan,
  full 126-skill inventory.
- Known gaps at release: `.github/` never scanned, symlinked
  directories invisible, verdict/exit-code disagreement under
  `--fail-on`, subdomain allowlisting, no multi-line comment scan,
  narrow obfuscation and exfil coverage — all fixed in 0.2.0.
