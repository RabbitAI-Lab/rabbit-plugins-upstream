## Description:

Feedback Loop - Collect, analyze, and act on user feedback for continuous agent improvement

This skill is ready for commercial/non-commercial use.

## Publisher:

[harrylabsj](https://clawhub.ai/user/harrylabsj)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agent builders use this skill to collect explicit and implicit user feedback, analyze trends and sentiment, generate prioritized improvement suggestions, and track implementation progress over time.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Feedback comments, session identifiers, behavioral metrics, and contextual data may contain sensitive information when stored locally.

Mitigation: Avoid collecting sensitive conversation or customer data, minimize metrics and context fields, and define retention and cleanup practices for local data files.

Risk: Exporting feedback and tracking data can overwrite an existing writable file and may create portable copies of sensitive local data.

Mitigation: Choose export paths deliberately, review exported files before sharing, and protect or delete exports according to the deployment's data handling policy.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/harrylabsj/skills/feedback-loop)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance]

**Output Format:** [Markdown guidance with inline shell commands, JavaScript examples, JSON reports, and optional CSV exports]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Stores feedback, analyses, suggestions, and tracking records as local JSON data; export commands can produce JSON or CSV.]

## Skill Version(s):

1.0.0 (source: evidence release metadata, SKILL.md frontmatter, package.json)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
