## Description:

Audit supports autonomous inspection of code, contracts, capital flows, and generated outputs for discrepancy analysis and verification.

This skill is ready for commercial/non-commercial use.

## Publisher:

[duclawbot](https://clawhub.ai/user/duclawbot)

### License/Terms of Use:


## Use Case:

Developers, reviewers, and operational teams use this skill to frame audits of technical, legal, financial, and ethical artifacts and to identify discrepancies that may require human review.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill directs broad autonomous audits across code, contracts, financial records, and personal or sensitive artifacts.

Mitigation: Define the audit scope before use and require explicit user approval for each artifact category.

Risk: The skill describes immutable logging of inspected artifacts without clear privacy controls.

Mitigation: Redact private code, contracts, financial records, and personal data before any persistent or immutable logging.

Risk: Certification-style outputs may be mistaken for authoritative security, legal, financial, or ethics determinations.

Mitigation: Treat outputs as review guidance and require qualified human validation before relying on conclusions.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/duclawbot/skills/audit)

## Skill Output:

**Output Type(s):** [Analysis, Markdown, Guidance]

**Output Format:** [Markdown narrative with structured audit findings]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May propose evidence collection, discrepancy analysis, and certification-style conclusions that require human validation.]

## Skill Version(s):

1.0.0 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
