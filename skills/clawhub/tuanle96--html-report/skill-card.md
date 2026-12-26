## Description:

Produce a report, analysis, audit, RCA, review, or summary as a standalone HTML file with one consistent design.

This skill is ready for commercial/non-commercial use.

## Publisher:

[tuanle96](https://clawhub.ai/user/tuanle96)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and engineers use this skill to turn investigations, reviews, audits, RCA notes, summaries, and similar write-ups into consistent standalone HTML reports. It is especially suited to shareable findings pages where presentation should be standardized while the agent remains responsible for the actual analysis content.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Generated reports may include sensitive findings, customer information, or internal details in a self-contained HTML file that is easy to forward.

Mitigation: Review the final report before sharing and remove secrets, credentials, customer PII, and other content that should not travel with the HTML file.

Risk: The build helper opens the generated report in a browser by default, which can be undesirable in CI or unattended environments.

Mitigation: Run the helper with --no-open when automatic browser opening is not appropriate.

Risk: The shipped templates include fixed Odoo-AI footer branding and Vietnamese labels that may not match the intended audience.

Mitigation: Review report branding and visible labels before publishing or attaching generated reports.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/tuanle96/skills/html-report)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, guidance]

**Output Format:** [Standalone HTML file with inlined CSS, plus markdown guidance and shell command snippets when useful.]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Generated reports are self-contained HTML files intended to open offline and attach cleanly to reviews or pull requests.]

## Skill Version(s):

0.13.0 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
