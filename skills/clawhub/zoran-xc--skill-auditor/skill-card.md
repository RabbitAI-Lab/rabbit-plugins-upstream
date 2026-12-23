## Description:

Automated security audit for AI agent skills. Use BEFORE installing any skill from ClawHub, GitHub, or other sources. Scans SKILL.md + all files for 30+ red flag patterns, computes a 0-100 risk score, and outputs a structured report. Superset of skill-vetter with automated scanning, batch mode, and CI integration.

This skill is ready for commercial/non-commercial use.

## Publisher:

[zoran-xc](https://clawhub.ai/user/zoran-xc)

### License/Terms of Use:

MIT

## Use Case:

Developers and security reviewers use Skill Auditor to audit AI agent skill folders before installation or in CI, producing risk scores and structured reports that support human approval decisions.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The scanner can overstate coverage and miss content.

Mitigation: Treat findings as advisory and require manual review before using reports as an approval gate.

Risk: Scanning untrusted skill folders can expose file snippets, including content reached through symlinks.

Mitigation: Run scans in a sandbox or disposable CI environment and review artifacts before sharing them.

Risk: CI report uploads can unintentionally publish whole skill directories or sensitive snippets.

Mitigation: Avoid uploading entire scanned skill directories as CI artifacts; limit artifacts to reviewed reports.

## Reference(s):

- [Skill Auditor ClawHub Page](https://clawhub.ai/zoran-xc/skills/skill-auditor)
- [Red Flag Rules](references/rules.md)
- [Risk Scoring Model](references/scoring.md)
- [CI Integration](references/ci-integration.md)
- [Trust Database](references/trust-database.md)
- [GitHub Action Example](examples/github-action.yml)
- [Sample Audit Report](examples/report-example.md)
- [skill-vetter](https://clawhub.ai/spclaudehome/skill-vetter)
- [SkillScan](https://clawhub.ai/tokauthai/skillscan)
- [51CTO ClawHub Security Reporting](https://www.51cto.com/article/847901.html)

## Skill Output:

**Output Type(s):** [analysis, markdown, json, shell commands, configuration, guidance]

**Output Format:** [Markdown reports, JSON reports, risk scores, CI configuration examples, and shell commands]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Reports include rule violations, permission mismatches, severity labels, and install verdicts.]

## Skill Version(s):

1.0.0 (source: server release metadata and SKILL.md frontmatter)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
