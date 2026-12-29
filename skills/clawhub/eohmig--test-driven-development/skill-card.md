## Description:

Use when implementing any feature or bugfix, before writing implementation code.

This skill is ready for commercial/non-commercial use.

## Publisher:

[eohmig](https://clawhub.ai/user/eohmig)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and coding agents use this skill to apply a strict test-driven development workflow for new features, bug fixes, refactoring, and behavior changes.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill can cause an agent to discard implementation code that was written before a failing test.

Mitigation: Use it when strict TDD is desired, and explicitly override the skill when retaining existing exploratory or generated code is required.

## Reference(s):

- [Writing Good Tests](writing-good-tests.md)
- [ClawHub skill page](https://clawhub.ai/eohmig/skills/test-driven-development)

## Skill Output:

**Output Type(s):** [Guidance, Markdown, Shell commands, Code]

**Output Format:** [Markdown guidance with inline code and shell command examples]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [The skill directs agents to write failing tests first, implement minimal passing code, refactor only after green tests, and verify test output.]

## Skill Version(s):

1.0.0 (source: release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
