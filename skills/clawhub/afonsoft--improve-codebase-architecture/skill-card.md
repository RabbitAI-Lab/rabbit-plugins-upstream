## Description:

Use when the user wants to improve architecture, consolidate tightly-coupled modules, or make a codebase more testable.

This skill is ready for commercial/non-commercial use.

## Publisher:

[afonsoft](https://clawhub.ai/user/afonsoft)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and engineering teams use this skill to review a codebase for architectural friction, identify deepening opportunities that improve testability and locality, and explore interface designs for a selected refactor.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill asks the agent to read cross-session project memory and domain context before reviewing architecture.

Mitigation: Review or modify the skill to limit .claude/MEMORY.md access, and require user approval before reading sensitive project memory.

Risk: The generated HTML report is opened in a browser and fetches Tailwind and Mermaid from public CDNs.

Mitigation: Use local or static report assets where possible, set Mermaid to strict mode, sanitize repository-derived content, and review the report before opening it.

Risk: During follow-up design work, the skill may change .claude/CONTEXT.md or create .specs/ files.

Mitigation: Ask before modifying project context or spec files, and review those changes before committing or sharing them.

## Reference(s):

- [Language](references/LANGUAGE.md)
- [Deepening](references/DEEPENING.md)
- [HTML Report Format](references/HTML-REPORT.md)
- [Interface Design](references/INTERFACE-DESIGN.md)
- [Source Repository](https://github.com/afonsoft/skills)
- [ClawHub Skill Page](https://clawhub.ai/afonsoft/skills/improve-codebase-architecture)

## Skill Output:

**Output Type(s):** [Guidance, Markdown, Code, Shell commands, Configuration]

**Output Format:** [Markdown responses plus a generated HTML architecture report and optional project context or spec files]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May write an HTML report to the OS temp directory, open it in a browser, and later update .claude/CONTEXT.md or .specs/ as design decisions crystallize.]

## Skill Version(s):

1.0.10 (source: ClawHub release metadata); artifact metadata reports 1.1.1

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
