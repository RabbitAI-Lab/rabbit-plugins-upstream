# README/star lessons and full source list

Detail file for `research-notes.md` (research date 10 November 2026; all counts/versions are snapshots as of that day unless dated otherwise). Star snapshots, the 12 copyable README patterns, and the full source bibliography (all accessed 10 November 2026). Every number carries its source URL and date; secondary sources are labelled, and missing primaries are stated.


## What makes security tools earn GitHub stars — 3 scanners studied

Star counts are snapshots with dates; stars are a popularity signal, not a quality verdict. Studied: the two most-starred skill scanners plus the established secret-scanner tier for a cross-check.

| Tool | Stars (date, source) | Trajectory where known |
|---|---|---|
| NVIDIA SkillSpector | **25,154** (10 Nov 2026, live GitHub page); 21,998 (27 Oct 2026); 20,139 (13 Oct 2026); 19.2k (9 Oct 2026) | 13.9k (28 Jul 2026) → 25.1k (9 Nov 2026): **+11,183 in 104 days** |
| Snyk Agent Scan | **3,230** (10 Nov 2026, live GitHub page); 3,170 (25 Oct 2026); ~2,800 (Aug 2026) | Slow, steady; vendor-backed but token-gated |
| Gitleaks | **~30.8k** (undated snapshot) | Established secret scanner |
| TruffleHog | **~29.1k** (undated snapshot); 24,500 (Apr 2026) | Established; 800+ detectors + live credential verification |
| Semgrep | **~17.6k** (undated snapshot); 14,300 (Apr 2026) | Established SAST; 3,000+ community rules, 30+ languages |
| Trivy / Nuclei (context) | 32,200 / 26,900 (Apr 2026) | Top of the AppSec scanner tier |

Sources: https://github.com/NVIDIA/SkillSpector and https://github.com/snyk/agent-scan (both read 10 Nov 2026); https://hysenlabs.com/projects/nvidia-skillspector (synced 9 Nov 2026); https://digisoulhub.com/blog/nvidia-skillspector/ (27 Oct 2026); https://useclis.com/github/ (undated snapshot — Gitleaks/TruffleHog/Semgrep figures flagged as undated); https://appsecsanta.com/open-source-tools (star counts as of April 2026).

### Copyable README patterns (concrete, in priority order)

1. **One-question headline.** SkillSpector: "Security scanner for AI agent skills" + "Is this skill safe to install?" Snyk Agent Scan: "Discover and scan agent components on your machine for prompt injections and vulnerabilities." One sentence, one question, zero jargon. Our rebuild's H1 should do the same ("Read a skill before you trust it" is close — keep it, and add the question).
2. **A research number in the Overview, cited.** SkillSpector's Overview opens with "26.1% of skills contain vulnerabilities and 5.2% show likely malicious intent" (Liu et al.) before any feature list. Snyk's README links its ToxicSkills technical report in the first screen. Copy: lead the README with Snyk's 36.8% / 13.4% / 76, cited, before the install block.
3. **One-command install at the top.** SkillSpector: `uv tool install git+https://github.com/NVIDIA/skillspector.git`. Snyk: `uvx snyk-agent-scan@latest`. Both also give a Docker path ("no Python required") and a from-source path. Copy: our `python3 scripts/audit.py scan <path>` should be the second line of the README, with a copy-paste sample-path command.
4. **A counted, named rule/pattern table.** SkillSpector: "71 vulnerability patterns across 17 categories" with a per-category H3 and pattern counts (prompt injection 6, supply chain 10+, behavioural AST 9…). Snyk: "14 distinct security risks" as a table. Copy: keep our 13-rule table, add the per-rule count, and add the combination-rule idea (see `research-competitors.md`).
5. **A plain-language verdict scale, with numbers.** SkillSpector: 0–100 risk score + SAFE / CAUTION / DO NOT INSTALL. Snyk v0.6: scored risks. Copy: our PASS / WARN / FAIL + exit codes already does this — surface the scale in the README's first screen, not halfway down.
6. **Example output embedded in the README.** SkillSpector has an "Example Output" section with terminal output; Snyk shows v0.5.x and v0.6 screenshots at the top (demo.svg in repo). Copy: paste one real FAIL run (the risky fixture: 22 findings) and one real PASS run into the README, verbatim from `MEASUREMENTS.md`.
7. **An explicit Limitations section.** SkillSpector lists six (non-English content, image-based attacks, encrypted/binary code, runtime behaviour, offline SC4, no sandbox). Copy: our SKILL.md already has "What v0.1.0 still does not cover" — move it into the README verbatim and add the two structural limits (composition risk; publisher identity).
8. **A Trust-model / data-egress section.** SkillSpector: "It never executes the scanned skill… LLM analysis sends file contents to the provider… Use `--no-llm` to keep contents local." Snyk: a prominent Security Warning that scanning MCP configs can execute commands / make network requests, with sandbox advice. Copy: a short "What leaves your machine: nothing" box is our strongest trust claim — put it near the top.
9. **Machine output + CI mapping.** SkillSpector: JSON/Markdown/SARIF, exit codes, "Recommended gate mapping", `--fail-on-incomplete` (fail closed on incomplete coverage). Snyk: SBOM + signed checksums on releases. Copy: our `--json` + exit codes + `--fail-on` already match the pattern; add SARIF only if cheap, and add a "fail closed on unscanned files" note (we already list skipped files — say so in the README).
10. **Baseline / false-positive suppression.** SkillSpector: accept known findings via glob-rule or fingerprint baseline so re-scans surface only new issues. Copy: cheap, high-value — a `--baseline` file for the inventory use-case.
11. **Badges + SECURITY.md + contributing path.** Snyk's README carries PyPI version / licence / Python-version shields at the top; SkillSpector has SECURITY.md with private PSIRT reporting. Copy: shields (MIT, Python ≥3.x, version) + a SECURITY.md; do not accept vulnerability reports via public issues.
12. **Star-velocity honesty.** SkillSpector's growth (+11k stars in 104 days) came from: a vendor brand, a one-question framing, a cited research number, and launching into a fresh, feared problem (Feb–Mar 2026). None of those transfer directly to a solo project — the honest copyable lesson is narrower: **timeliness + a cited number + a one-command demo** is what the README can actually borrow. Do not promise star counts.

### What NOT to copy

- **Token-gated cloud analysis** (Snyk): it halves the audience that will try the tool. Our local-only design is the differentiator — keep it.
- **Default LLM analysis that sends file contents out** (SkillSpector default): it contradicts the trust story a pre-install scanner sells. If an LLM stage is ever added, it must be opt-in and off by default.
- **A "verified/safe" badge.** Tobira and Adversa both show (see `research-owasp-and-2026-findings.md`) a single score/badge compresses non-converging measurements (0.69% three-scanner agreement). A PASS verdict must keep our existing disclaimer — "a clean scan, not a proof of safety" — in the report output itself, not just the docs.

---

## Sources (all accessed 10 November 2026)

**Primary — research & standards**
- Snyk ToxicSkills: https://snyk.io/blog/toxicskills-malicious-ai-agent-skills-clawhub/ (snapshot 5 Feb 2026)
- OWASP Agentic Skills Top 10 overview: https://owasp.github.io/www-project-agentic-skills-top-10/top10.html
- OWASP AST10 whitepaper (PDF): https://owasp.org/www-project-agentic-skills-top-10/assets/publications/ast10-top10-whitepaper-2.pdf
- OWASP v1.0 press release: https://kenhuangus.substack.com/p/for-immediate-release-owasp-publishes (17 Aug 2026)
- Liu et al. arXiv:2601.10338: https://arxiv.org/abs/2601.10338 (submitted 15 Jan 2026)
- Liu et al. arXiv:2602.06547: https://arxiv.org/abs/2602.06547 (Feb 2026)
- Zhang et al. arXiv:2608.08453: https://arxiv.org/abs/2608.08453 (submitted 9 Aug 2026)
- Li et al. arXiv:2610.32155v1: https://arxiv.org/abs/2610.32155v1 (submitted 23 Oct 2026, preprint)
- Similarity-clustering preprint: https://zenodo.org/records/19035380/files/main-arxiv.pdf (15 Mar 2026, preprint)
- OWASP AISVS research (OpenClaw exposure/CVE-2026-25253): https://github.com/owasp/aisvs/blob/HEAD/1.0/research/chapters/C03-Model-Lifecycle-Management/C03-Model-Lifecycle-Management.md
- CSA research note: https://labs.cloudsecurityalliance.org/wp-content/uploads/2026/06/CSA_research_note_ai-skill-supply-chain-attacks_20260624-csa-styled.pdf (24 Jun 2026)

**Primary — tools (READMEs read live)**
- NVIDIA SkillSpector: https://github.com/NVIDIA/SkillSpector (25,154 stars, 10 Nov 2026)
- Snyk Agent Scan: https://github.com/snyk/agent-scan (3,230 stars, 10 Nov 2026)
- Mitiga Skillgate post: https://www.mitiga.io/blog/malware-in-ai-instruction-files-skillgate (~10 Aug 2026)
- AgentSec: https://github.com/semiotic-ai/agentsec
- SkillShield (PyPI): https://pypi.org/project/skillshield/1.1.0/
- SkillInquisitor research doc: https://github.com/peterkarman1/skillinquisitor/blob/HEAD/docs/research/agent-skill-attack-vectors.md (updated 14 Mar 2026)

**Secondary — analysis, corroboration, star data**
- Tobira marketplace-security analysis: https://blog.tobira.ai/ai-agent-skill-marketplace-security/ (published 10 Sep 2026, reviewed 16 Oct 2026)
- Adversa OWASP AST10 explainer: https://adversa.ai/blog/owasp-agentic-skills-top-10-explained/
- LOLSkills write-up: https://www.magicsword.io/blog/lolskills-malicious-agent-skills-github
- Brandefense MCP-scanner comparison: https://brandefense.io/blog/mcp-scanner-audit-mcp-servers/ (25 Oct 2026)
- DevToolLab best MCP security tools: https://devtoollab.com/blog/best-mcp-security-tools
- Hysenlabs SkillSpector star history: https://hysenlabs.com/projects/nvidia-skillspector (synced 9 Nov 2026)
- Digisoulhub SkillSpector guide: https://digisoulhub.com/blog/nvidia-skillspector/ (27 Oct 2026)
- "Two Safe Skills, One Leak" (KnotScryer explainer): https://medium.com/@r3dtuxedo/two-safe-skills-one-leak-535e79c6a8a6 (26 Oct 2026)
- OpenClaw security crisis timeline: https://www.jahanzaib.ai/blog/openclaw-security-crisis-2026-ai-agent-vulnerabilities (updated 10 Oct 2026)
- Agent Skills → AAIF donation: https://www.aiagentslibrary.com/blog/agent-skills-open-standard/ (22 Oct 2026 announcement)
- AppSec star counts (Apr 2026): https://appsecsanta.com/open-source-tools
- Useclis CLI star snapshot (undated): https://useclis.com/github/
- ClawHavoc attribution check: https://github.com/tecosodreaboutdigital/harness-medir/blob/HEAD/research/2026-08-31-p3-supply-chain-claims.md (31 Aug 2026)
- OWASP AST10 summary (secondary): https://agent.distributedapps.ai/answers/owasp-agentic-skills-top-10
- Markdown Registry skill-safety guide: https://markdownregistry.com/guides/agent-skill-security (checked 2 Oct 2026)
- Augusteo plugin-stack post (example of the copied wrong headline): https://www.augusteo.com/blog/claude-code-plugin-stack/

**Local baseline (not web sources)**
- `skill-auditor/SKILL.md`, `skill-auditor/MEASUREMENTS.md`, `skill-auditor/scripts/audit.py` (v0.1.0, 10 Nov 2026)
