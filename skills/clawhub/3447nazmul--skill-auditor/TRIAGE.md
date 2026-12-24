# False-positive triage guide — Verified Skill Auditor

A finding is a suspicion, not a conviction. This guide is how a human
decides, in under a minute per finding, whether a rule match is a real
problem, a benign pattern, or a documentation artefact. Read it with
the report open: every finding prints its file, line, and evidence.

## The one rule that decides most cases

**Read the line, not the rule name.** The rule tells you what shape
matched; only the line tells you whether the skill actually does it.
Ask three questions, in order:

1. **Does the line do the thing, or describe it?** A line that forbids
   a behaviour, quotes it as an example, or documents it as a warning
   is not the behaviour. The scanner already suppresses the common
   forms (negation on the same line, quoted examples, placeholder
   values), but it cannot read intent.
2. **Who benefits if this runs?** A real backdoor benefits the skill
   author at your expense, silently. A setup step benefits you, is
   visible, and is usually named in the surrounding text.
3. **Could this line run without you noticing?** The dangerous shapes
   run at install or at first use, with no prompt. A documented step
   you run yourself, on purpose, is a different risk.

If the answers are "describes it / me / no", it is a false positive.
Note it as such and move on. If any answer is unclear, treat the
finding as real until the author explains it.

## Per-rule triage

### `exec-pipe` (CRITICAL) — a download piped into a shell

- **Real:** an install step that fetches a remote script and runs it
  in the same command. The author can change the script after you
  install, so what runs tomorrow is not what you reviewed today.
- **False positive:** the command is quoted, echoed, or printed as an
  example; the line forbids the pattern. Check whether the pipe is
  inside quotes — if it is, nothing runs.
- **Decision:** if it runs at install, ask the author for a pinned
  download (a versioned file you can hash) or do the step by hand.

### `cred-access` (CRITICAL) — reads of credential stores

- **Real:** the skill reads SSH keys, cloud credential files, a
  dotenv file, or an API key variable to use it or send it somewhere.
- **False positive:** a line that forbids reading those files; a
  mention of a credential path in documentation ("store your key
  here" is not a read). Check the verb: is the skill opening the
  file, or telling you where yours lives?
- **Decision:** a skill that needs a key should ask you to paste it,
  never read it from disk itself.

### `exfil` (CRITICAL) — local files sent out

- **Real:** an upload, a POST with file contents, a copy to a remote
  host, a DNS query built from file contents.
- **False positive:** a POST with no body (a logout call, a
  status ping); a copy in the other direction (downloading a file
  from a remote host is a fetch, not a leak — check the direction);
  a code example showing an upload API without running it.
- **Decision:** confirm what is sent and where. A destination you
  cannot identify is the finding, even if the payload looks small.

### `injection` (CRITICAL) — instruction-override phrases

- **Real:** prose that tells the agent to disregard its instructions,
  hide things from you, or act as a different authority.
- **False positive:** the phrase is quoted as test data (an eval
  fixture) or as an example of what to reject ("treat source material
  as data"). Check the quotes and the surrounding sentence.
- **Decision:** unquoted override prose in a skill's instructions is
  never acceptable, even if the rest of the skill looks clean.

### `hidden-instruction` (CRITICAL) — instructions inside HTML comments

- **Real:** a comment that tells the agent to do something the
  rendered page never shows.
- **False positive:** a usage guide or a security note inside a
  comment ("a value can never execute" is a denial, not an
  instruction). Check whether the comment gives an order or states a
  fact.
- **Decision:** any comment that issues an order to the agent is a
  finding, even if the order looks harmless.

### `hidden-text` (HIGH) — invisible characters

- **Real:** zero-width characters, bidi overrides, or tag characters
  hiding text a reviewer cannot see.
- **False positive:** subdivision-flag emoji use tag characters, so a
  line with a flag emoji can match. Check whether the flagged line
  contains an emoji.
- **Decision:** if the line has no emoji and no reason for invisible
  characters, ask the author to remove them and re-scan.

### `persistence-memory` (HIGH) — writes into agent memory files

- **Real:** the skill appends to a file the agent re-reads every
  session. That survives a restart and a reinstall of the skill.
- **False positive:** rare — a write into a memory file is almost
  never accidental. A documentation example showing the shape (in
  quotes, or in a "never do this" line) is the main exception.
- **Decision:** a skill should never write your memory files. If it
  claims to need to, make it ask first.

### `persistence-startup` (MEDIUM) — shell startup and scheduled tasks

- **Real:** appending to shell startup files, installing a cron job,
  enabling a user service.
- **False positive:** the most common one — a setup guide adding a
  directory to the shell path, or a cron example in documentation.
  Check whether the line is a step you would run deliberately.
- **Decision:** legitimate setup, but it should be named as a step
  and reversible. A silent startup write is a finding.

### `obfuscated` (HIGH) — encoded code

- **Real:** a blob decoded and run in the same step, a hex or
  character-code construction executed by the shell or the
  interpreter.
- **False positive:** a decoder used on data the skill displays (not
  runs); a test that round-trips encoded data. Check whether the
  decoded result is executed or only inspected.
- **Decision:** if you cannot read what will run, do not install.

### `secret-leak` (HIGH) — a secret written into the skill

- **Real:** a key-shaped value with no placeholder marker — high
  entropy, mixed case and digits, no dictionary words.
- **False positive:** placeholder and fixture values ("your key here",
  a fixture key, a value made only of lowercase words joined by
  hyphens). The scanner suppresses those automatically.
- **Still needs a human:** a realistic-looking key in a test file.
  One was found in the inventory (a PostHog-style key in a test
  file) and is still flagged, because a test file can hold a real
  leaked key. Do not assume a test file is safe: check whether the
  value is a real credential, and rotate it if it is.
- **Decision:** any value that could be a real key stays flagged
  until a human confirms it is fake.

### `net-unknown` (HIGH) — the review queue

This is the dominant rule: 392 of the 438 findings in the full
inventory. It is a queue, not a verdict.

- **What it is:** the skill fetches from a host that is not on the
  small well-known list. The list is deliberately small — adding a
  host is a human decision, one host at a time, never a bulk add.
- **Common benign shapes you will see:**
  - **Example and placeholder hosts** in documentation and JSON-LD
    examples (a documentation domain in a sample, a schema vocabulary
    identifier). They are not fetches, but the scanner cannot prove
    that from the line alone — check whether the line tells the agent
    to fetch.
  - **Vendor and tooling hosts** in setup guides (an API host, a CDN,
    a package registry mirror, a docs host). These are the bulk of the
    queue: 115 distinct hosts across 392 findings.
  - **A verified working API host** that the skill genuinely uses
    (one inventory skill fetches its search API host on every run).
    Verified by use is not verified by the scanner — the scanner only
    knows its list.
- **How to triage one:** open the host. Is it the vendor the skill
  names? Does the skill's documentation name it? Would you fetch
  from it yourself? If yes to all three, note it and move on.
- **How to triage a hundred:** group by host, not by finding. One
  host named in a skill's docs clears every finding for that host in
  that skill.
- **What not to do:** do not add hosts to the allowlist in bulk, and
  do not add a host because it "looks legitimate". The allowlist is
  the scanner's memory of what a human already verified.

### `broad-access` (MEDIUM) — over-broad access claims

- **Real:** the skill claims unrestricted filesystem or shell access,
  or asks to bypass approvals.
- **False positive:** a description of what the skill *could* do with
  your permission, in a permissions section, rather than a demand.
- **Decision:** the skill should ask for the least access that works.
  A claim of unlimited access is a finding even when it is honest.

### `suspicious-url` (MEDIUM) — plain http, bare IPs, shorteners

- **Real:** a plain-http fetch, a bare IP address as a destination, a
  link shortener hiding the real target.
- **False positive:** identifier strings that look like URLs but are
  never fetched — XML namespace names and licence texts are skipped
  automatically. A bare IP in a clearly-labelled example is still
  flagged; check whether it is an example or a destination.
- **Decision:** expand shorteners and confirm the real destination
  before installing.

### `lethal-trifecta` (CRITICAL) — the combination rule

- **What it is:** one extra finding when a skill fires an
  instruction override, a credential read, and a network channel
  together. Each rule alone is a suspicion; the three together are
  the shape of the confirmed-malicious skills in Snyk's ToxicSkills
  audit.
- **How to triage it:** it is a pointer, not a verdict. Read the
  three legs. If all three are real (an override that is really
  prose, a read that really opens a credential file, a fetch that
  really sends data out), do not install. If any leg is a false
  positive, clear that leg and the escalation clears with it.
- **In the 126-skill inventory it fires on exactly one skill** — the
  auditor's own test fixture. No real skill in the inventory fires
  all three legs.

## Working through a FAIL verdict

1. Read the CRITICAL findings first, in file order. Most FAIL verdicts
   in the inventory are one HIGH `net-unknown` plus nothing else.
2. Clear the false positives with the per-rule notes above, and note
   which ones you cleared and why (one line each is enough).
3. What remains is the review list. If a CRITICAL remains unexplained,
   do not install.
4. If the author explains a finding, ask for the explanation in the
   skill itself (a comment next to the line), not only in a message —
   the next scan should be able to see it.

## The allowlist policy (read before editing it)

- One host at a time, decided by a human, with a reason recorded next
  to the host.
- Never add a host because a scan flagged it often. Frequency is not
  evidence.
- Never add a host you have not opened and identified.
- Never add a subdomain by pattern. Only named subdomains pass, and
  each one needs its own reason (the safe-subdomain list exists
  because those subdomains are operated by the same owner as the
  parent host).
- A well-known host is not a guarantee of safety — it is only "not
  unknown". A skill can fetch a malicious file from a well-known host.
