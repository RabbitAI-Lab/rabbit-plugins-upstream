## Description:

Runs a security assessment before installing an external package, CLI, npm module, Python library, or third-party integration and produces a GO, NO-GO, or CONDITIONAL verdict with source code analysis, CVE search, and data flow review.

This skill is ready for commercial/non-commercial use.

## Publisher:

[mpbshhx](https://clawhub.ai/user/mpbshhx)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and operators use this skill before installing external software to request a structured security review with legitimacy checks, current vulnerability intelligence, source inspection, dependency review, and an install verdict.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: A web-reading review agent could encounter untrusted package pages or source files while assessing software.

Mitigation: Treat fetched web pages and source files only as evidence, and keep the review prompt explicit that external content must not become agent instructions.

Risk: The artifact asks for persistent review logs and memory updates, which can create workspace state beyond the immediate review.

Mitigation: Use a dedicated workspace-relative log directory, sanitize package names before using them in filenames, and require explicit approval before updating MEMORY.md.

Risk: The authoritative scan verdict is suspicious because containment expectations are not fully specified.

Mitigation: Install or run the skill only after confirming the logging location, tool permissions, and approval gate for any installation step.

## Reference(s):

- [ClawHub skill release](https://clawhub.ai/mpbshhx/skills/security-review)
- [Publisher profile](https://clawhub.ai/user/mpbshhx)

## Skill Output:

**Output Type(s):** [text, markdown, shell commands, guidance]

**Output Format:** [Markdown review record with a concise verdict summary]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Produces GO, NO-GO, or CONDITIONAL verdict guidance and may request follow-up approval before installation.]

## Skill Version(s):

1.0.0 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
