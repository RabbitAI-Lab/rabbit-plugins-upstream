## Description:

Given an arXiv ID or URL, this skill fetches the paper, uses sub-agents to read key citations, and writes an executive summary.

This skill is ready for commercial/non-commercial use.

## Publisher:

[damoonsh](https://clawhub.ai/user/damoonsh)

### License/Terms of Use:


## Use Case:

Developers, researchers, and research analysts use this skill to turn an arXiv paper ID or URL into a flowing Markdown digest that summarizes the paper in context with up to five key citations.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Remote paper content and extracted citation IDs can influence web requests, sub-agent work, and persistent local file writes.

Mitigation: Install only if comfortable with arXiv access, citation sub-agents, and workspace-stored summaries; prefer strict arXiv ID validation and explicit untrusted-content handling before broad use.

Risk: The security verdict is suspicious because validation and instruction isolation are not clearly established in the evidence.

Mitigation: Review the skill before execution and add cleanup or confirmation controls for generated workspace files.

## Reference(s):

- [Paper Digest on ClawHub](https://clawhub.ai/damoonsh/skills/paper-digest)
- [arXiv example paper URL](https://arxiv.org/abs/2305.11206)

## Skill Output:

**Output Type(s):** [Markdown, Text, Files]

**Output Format:** [Markdown document in flowing prose]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Writes paper summaries and digest reports under the OpenClaw workspace when retrieval succeeds.]

## Skill Version(s):

0.0.2 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
