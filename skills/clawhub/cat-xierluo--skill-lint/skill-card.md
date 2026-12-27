## Description:

Skill Lint helps agents preflight, review, and validate Skill quality by checking structure, metadata, publish readiness, harness evidence, instruction stability, business-flow depth, and security risk.

This skill is ready for commercial/non-commercial use.

## Publisher:

[cat-xierluo](https://clawhub.ai/user/cat-xierluo)

### License/Terms of Use:

MIT

## Use Case:

Developers and skill maintainers use this skill when creating, refactoring, publishing, or reviewing agent skills to identify quality, evidence, and security gaps before release.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Formal verification can execute checker scripts from a candidate skill.

Mitigation: Run dynamic verification only for owned or already trusted candidates, or use an isolated environment for third-party code.

Risk: Archived review reports can contain customer, case, credential, or private repository details.

Mitigation: Sanitize reports before archiving or sharing them.

## Reference(s):

- [ClawHub Skill Page](https://clawhub.ai/cat-xierluo/skills/skill-lint)
- [Project Homepage](https://github.com/cat-xierluo/legal-skills)
- [Skill Instructions](artifact/SKILL.md)
- [Skill Standards](artifact/references/skill-standards.md)
- [Security Assessment Standards](artifact/references/security-assessment-standards.md)
- [Harness Reliability Standards](artifact/references/harness-reliability-standards.md)
- [Instruction Stability Standards](artifact/references/instruction-stability-standards.md)

## Skill Output:

**Output Type(s):** [Text, Markdown, Code, Shell commands, Configuration, Guidance]

**Output Format:** [Markdown guidance with optional JSON, code, and shell command blocks]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May produce review findings, quality reports, verification guidance, scanner commands, and configuration examples.]

## Skill Version(s):

2.8.0 (source: frontmatter and server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
