## Description:

Independent cross-source audit of a completed CN banker deliverable that re-fetches hard numbers from independent sources, applies sanity checks, and emits an audit report with PASS, FLAG, or FAIL classifications.

This skill is ready for commercial/non-commercial use.

## Publisher:

[jackdark425](https://clawhub.ai/user/jackdark425)

### License/Terms of Use:

MIT-0

## Use Case:

External users, analysts, and agent operators use this skill after a CN banker deliverable is complete to independently cross-check cited hard numbers, compare alternate data sources, and identify material data-quality issues before delivery.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Rule matching and source comparisons can produce false positives or miss context-specific accounting issues.

Mitigation: Review the generated audit report manually, especially FLAG and FAIL decisions, before acting on the verdict.

Risk: The workflow is specialized for China-market financial deliverable QA and may be inappropriate for unrelated domains.

Mitigation: Install and use it only for China-market financial deliverable audit workflows.

Risk: Second-source data may be unavailable, inconsistent, or based on a different reporting basis.

Mitigation: Treat single-source or materially variant findings as review triggers and verify critical values against authoritative filings where possible.

## Reference(s):

- [Common Sense Rules](references/common-sense-rules.yaml)
- [ClawHub Skill Page](https://clawhub.ai/jackdark425/skills/data-quality-audit)

## Skill Output:

**Output Type(s):** [Markdown, JSON, Shell commands, Guidance]

**Output Format:** [Markdown audit report with supporting JSON output and action items]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Produces audit-report.md and audit-raw.json for the target deliverable when run as documented.]

## Skill Version(s):

0.8.2 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
