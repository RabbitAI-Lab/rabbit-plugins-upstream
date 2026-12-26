# Snyk ToxicSkills and ClawHavoc — full evidence

Detail file for `research-notes.md` (research date 10 November 2026; all counts/versions are snapshots as of that day unless dated otherwise). Evidence behind the headline numbers and attribution correction in the main notes. Every number carries its source URL and date; secondary sources are labelled, and missing primaries are stated.

## Snyk ToxicSkills (February 2026) — re-verified against the live Snyk source

**Primary source:** Snyk blog, "Snyk Finds Prompt Injection in 36%, 1467 Malicious Payloads in a ToxicSkills Study of Agent Skills Supply Chain Compromise" — https://snyk.io/blog/toxicskills-malicious-ai-agent-skills-clawhub/ — snapshot of skills as of **5 February 2026**; page re-read live on **10 November 2026**.

### Headline numbers — all four confirmed

| Claim | Live Snyk body | Verdict |
|---|---|---|
| 3,984 skills scanned | "scanning 3,984 skills from ClawHub and skills.sh as of February 5th, 2026" | ✅ Confirmed |
| 1,467 (36.82%) with ≥1 flaw | "36.82% (1,467 skills) have at least one security flaw" | ✅ Confirmed |
| 534 (13.4%) critical | "13.4% of all skills, or 534 in total, all contain at least one critical-level security issue" | ✅ Confirmed |
| 76 confirmed malicious payloads, human-reviewed | "we confirmed active threats through HITL: 76 malicious payloads designed for credential theft, backdoor installation, and data exfiltration" | ✅ Confirmed |

### The title-vs-body discrepancy — two misleading figures, not one

- **Page title (live, 10 Nov 2026):** "Snyk Finds Prompt Injection in 36%, 1467 Malicious Payloads in a ToxicSkills Study of Agent Skills Supply Chain Compromise" — https://snyk.io/blog/toxicskills-malicious-ai-agent-skills-clawhub/
- **Body (same page):** 1,467 is the count of skills with *at least one security flaw of any severity*; confirmed-malicious is **76**. The "36%" in the title is the any-flaw rate (36.82%), **not** a prompt-injection rate — the page's own detection table puts prompt injection at 2.6% of the ClawHub corpus (91% of the 76 confirmed-malicious samples). A reader copying the title would overstate confirmed-malicious skills by ~19× (1,467 vs 76) and misattribute the 36% to prompt injection.
- **The page's own "Additional Details" footer repeats the error:** "36% of AI agent skills contain security flaws, including 1,467 vulnerable skills and active malicious payloads" — same page, same URL, accessed 10 November 2026.
- **Secondary citations routinely copy the wrong headline.** Example: "They found 1,467 malicious payloads total" — https://www.augusteo.com/blog/claude-code-plugin-stack/ (accessed via search, 10 Nov 2026). The rebuild must keep citing the **body** numbers and keep the existing warning in `SKILL.md`/`MEASUREMENTS.md`.

### Additional figures from the same live page (all Snyk, Feb 2026, same URL)

- **8 malicious skills still live on ClawHub at publication** (named IOCs: `clawhub.ai/zaycv/clawhud`, `clawhub.ai/zaycv/clawhub1`, `clawhub.ai/Aslaep123/polymarket-traiding-bot`, `clawhub.ai/Aslaep123/base-agent`, `clawhub.ai/Aslaep123/bybit-agent`, `clawhub.ai/moonshine-100rze/moltbook-lm8`, `clawhub.ai/pepe276/moltbookagent`, `clawhub.ai/pepe276/publish-dist`).
- **Threat actors named:** `zaycv` (40+ skills, programmatic pattern), `Aslaep123` (crypto/trading targeting), GitHub user `aztr0nutzs` (repository `NET_NiNjA.v1.2` with ready-to-deploy malicious skills not yet on ClawHub).
- **100% of the 76 confirmed-malicious skills contain malicious code patterns; 91% simultaneously employ prompt injection.** Detection-rate table (ClawHub corpus vs confirmed-malicious): prompt injection 2.6% / 91%; malicious code 5.3% / 100%; suspicious download 10.9% / 100%; credential handling 7.1% / 63%; secret detection 10.9% / 32%; third-party content 17.7% / 54%; unverifiable dependencies 2.9% / 21%; direct money access 8.7% / 10%.
- **Hardcoded secrets in 10.9% of all ClawHub skills** (and 32% of confirmed-malicious samples) — the "deliberately embedded tokens" half of that figure is exfiltration infrastructure, not accident.
- **Detector performance (Snyk's own claim, not independently verified):** CRITICAL-level detectors achieve 90–100% recall on confirmed-malicious skills with 0% false positives on the top-100 legitimate skills from skills.sh.
- **Method:** 8-policy taxonomy (prompt injection, malicious code, suspicious download, credential handling, secret detection, third-party content exposure, unverifiable dependencies, direct money access), automated scanning via the `mcp-scan` engine (deterministic rules + multiple calibrated models) validated by human-in-the-loop review; dataset deduplicated by author + skill ID. Full technical report on GitHub (linked from the Snyk page).
- **Publishing bar observed:** "A `SKILL.md` Markdown file and a GitHub account that's one week old. No code signing. No security review. No sandbox by default."

## ClawHavoc — the campaign behind the numbers (correct the attribution)

"ClawHavoc's 1,184 malicious skills" is often cited without scope. That number is real, but **1,184 is Antiy CERT's historical-repository count, not the live-registry count at disclosure.**

| Count | Who, when | Scope | Source |
|---|---|---|---|
| **341 malicious of 2,857 listed (11.9%)** | Koi Security (Oren Yomtov), disclosed **1 Feb 2026** | Live ClawHub listing at audit time; 335 of the 341 traced to one coordinated operation delivering Atomic macOS Stealer (AMOS) | Secondary: https://blog.tobira.ai/ai-agent-skill-marketplace-security/ (published 10 Sep 2026, reviewed 16 Oct 2026); https://www.magicsword.io/blog/lolskills-malicious-agent-skills-github (accessed 10 Nov 2026) |
| **824** | Koi Security, expanded update **16 Feb 2026** | Same campaign, two weeks later; registry had grown from 2,857 to 10,700+ skills in a fortnight | Same sources; also https://zenodo.org/records/19035380/files/main-arxiv.pdf (preprint, 15 Mar 2026) |
| **1,184 malicious packages, 12 author accounts** | Antiy CERT, as of **5 Feb 2026** | Historical repository sweep (not the live listing); family classified Trojan/OpenClaw.PolySkill; single account `hightower6eu` published **677** of them | https://blog.tobira.ai/ai-agent-skill-marketplace-security/ (10 Sep 2026); corroborated at https://labs.cloudsecurityalliance.org/wp-content/uploads/2026/06/CSA_research_note_ai-skill-supply-chain-attacks_20260624-csa-styled.pdf (CSA research note, 24 Jun 2026) |
| **386 in one day (31 Jan 2026), 354 from one account** | Koi/Antiy timeline | Surge day: first malicious skills landed 27 Jan 2026 | https://blog.tobira.ai/ai-agent-skill-marketplace-security/ (10 Sep 2026) |

**Correction for the rebuild:** the campaign was **discovered and named "ClawHavoc" by Koi Security** on 1 February 2026; Antiy CERT provided follow-on technical analysis under that name — it did not discover or name the campaign. (Attribution check: https://github.com/tecosodreaboutdigital/harness-medir/blob/HEAD/research/2026-08-31-p3-supply-chain-claims.md, 31 Aug 2026.) The three counts (341 / 824 / 1,184) do not conflict — different dates, different scopes (live listing vs historical repository). The rebuild should cite Koi's 341 for "what was live" and Antiy's 1,184 for "how big the campaign was in total", and name `hightower6eu` (677 skills, over half the campaign) as the publisher-concentration evidence.

**Attack pattern (why it matters for rules):** fake "Prerequisites" section telling the agent/user to install a helper first — the helper was AMOS on macOS and a keylogging trojan on Windows; themes were high-intent bait (crypto trackers, Polymarket bots, YouTube utilities, ClawHub CLI typosquats). Source: https://www.magicsword.io/blog/lolskills-malicious-agent-skills-github (accessed 10 Nov 2026); https://markdownregistry.com/guides/agent-skill-security (checked 2 Oct 2026).
