## Description:

Analyzes uploaded financial-report PDFs, extracts key financial metrics, and generates local charts and Markdown analysis reports for listed-company financial review.

This skill is for research and development only.

## Publisher:

[hj2916](https://clawhub.ai/user/hj2916)

### License/Terms of Use:

MIT-0

## Use Case:

External users, analysts, investors, students, and finance teams use this skill to extract financial metrics from uploaded PDF reports and generate local visual and written analysis for A-share, Hong Kong, and US-listed companies.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Generated extracted text, JSON, charts, and reports may remain on disk after local processing.

Mitigation: Use the skill only where local storage of financial documents and derived artifacts is acceptable, and remove generated files when they are no longer needed.

Risk: Automated PDF extraction and metric parsing can produce incorrect or incomplete figures.

Mitigation: Manually verify extracted figures against the original financial report before relying on the analysis.

Risk: Financial summaries and ratings may be mistaken for investment advice.

Mitigation: Treat outputs as a rough analytical aid only, not investment advice, and make financial decisions using independent review or qualified professional guidance.

## Reference(s):

- [Financial Metrics Reference](references/financial_metrics.md)
- [Financial Analysis Report Template](references/report_template.md)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance, files]

**Output Format:** [Markdown reports, JSON and text extraction files, PNG charts, and shell command/code snippets]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Generated artifacts are written locally, and extracted figures require manual review before use.]

## Skill Version(s):

1.0.0 (source: release metadata, CHANGELOG, PUBLISH.md)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
