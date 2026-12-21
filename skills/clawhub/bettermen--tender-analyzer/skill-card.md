## Description:

Analyzes tender and bid documents, decomposes requirements with MECE, generates professional charts, simulates expert scoring, proposes revisions, and tracks bid-document versions.

This skill is ready for commercial/non-commercial use.

## Publisher:

[bettermen](https://clawhub.ai/user/bettermen)

### License/Terms of Use:

MIT-0

## Use Case:

Business development, proposal, and solution teams use this skill to parse tender files, structure bid requirements, evaluate response gaps, produce review-ready analysis, and iterate bid content before submission.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Generated HTML reports may be unsafe to open when produced from untrusted tender files.

Mitigation: Review generated reports before opening them broadly, use a dedicated working directory, and avoid opening reports from untrusted inputs until output escaping is fixed.

Risk: Tender inputs, generated outputs, and version snapshots can persist confidential bid material locally.

Mitigation: Use an isolated workspace for sensitive bids and periodically delete .tender_versions and generated outputs when they are no longer needed.

Risk: Unpinned dependencies can change parsing and report-generation behavior across installations.

Mitigation: Pin and review dependencies before using the skill in environments that handle confidential bid data.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/bettermen/skills/tender-analyzer)
- [MECE multidimensional analysis framework](references/mece_framework.md)
- [Bid scoring standards](references/bid_scoring_standards.md)
- [Bid terminology glossary](references/bid_terminology.md)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance, html files]

**Output Format:** [Markdown, structured JSON-like analysis, SVG chart markup, HTML reports, revision patches, and shell command snippets]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May create local version snapshots under .tender_versions and generated reports under outputs when those workflows are used.]

## Skill Version(s):

1.0.0 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
