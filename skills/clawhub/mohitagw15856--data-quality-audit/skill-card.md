## Description:

Audits a dataset for quality problems that can distort analysis, including missingness, duplicates, outliers, type and range errors, consistency issues, and freshness gaps, then produces a prioritized fix list.

This skill is ready for commercial/non-commercial use.

## Publisher:

[mohitagw15856](https://clawhub.ai/user/mohitagw15856)

### License/Terms of Use:

MIT-0

## Use Case:

Developers, analysts, and data practitioners use this skill to assess dataset readiness before analysis or decisions. It produces a structured quality audit with concrete checks, severity, prioritized fixes, and guardrails.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Findings may be inferred when the user provides only a brief dataset description rather than actual data.

Mitigation: Treat the output as an audit checklist until the proposed checks are run against the real dataset and reviewed against the intended use.

Risk: Broad data-quality guidance can miss domain-specific constraints or unusual definitions of correctness.

Mitigation: Provide schema, source, freshness, known issues, and decision context so severity and fixes are grounded in the dataset's real use.

## Reference(s):

- [ClawHub Skill Page](https://clawhub.ai/mohitagw15856/skills/data-quality-audit)
- [Skill Homepage](https://mohitagw15856.github.io/pm-claude-skills/skill/data-quality-audit.html)

## Skill Output:

**Output Type(s):** [text, markdown, code, guidance]

**Output Format:** [Markdown report with tables and SQL or pandas-style check snippets]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Includes a summary, quality scorecard, specific issues, prioritized fix plan, and guardrail recommendations.]

## Skill Version(s):

1.0.0 (source: server release evidence, created 2026-07-16)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
