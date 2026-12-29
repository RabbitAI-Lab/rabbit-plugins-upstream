## Description:

Competitor Watch helps an agent monitor public competitor websites, product pages, pricing, content, and social presence, then summarize meaningful changes for competitive intelligence workflows.

This skill is ready for commercial/non-commercial use.

## Publisher:

[audsmith28](https://clawhub.ai/user/audsmith28)

### License/Terms of Use:


## Use Case:

Founders, product leaders, GTM teams, marketers, developers, and operators use this skill to configure competitor monitoring, run website checks, compare snapshots, and generate alerts or digests about public market moves.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Scheduled shell execution can repeatedly write local monitoring snapshots, logs, alert history, and reports.

Mitigation: Review and trust the config.json contents, run checks with --dry-run first, and harden the scripts before unattended production scheduling.

Risk: Running from shared or attacker-writable directories can expose shell-script workflows to local tampering risk.

Mitigation: Install and run the skill from a trusted directory with appropriate file permissions.

Risk: Competitive monitoring can overreach if configured for non-public, paywalled, authenticated, or disallowed sources.

Mitigation: Configure only public URLs, respect robots.txt and rate limits, and avoid impersonation or deceptive collection.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/audsmith28/skills/competitor-watch)
- [Publisher profile](https://clawhub.ai/user/audsmith28)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance]

**Output Format:** [Markdown guidance with shell commands and JSON configuration; scripts produce JSON change logs and text or Markdown-style reports.]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Uses local files under ~/.config/competitor-watch for configuration, snapshots, change logs, alert history, and reports.]

## Skill Version(s):

1.1.0 (source: server release metadata, released 2026-02-11)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
