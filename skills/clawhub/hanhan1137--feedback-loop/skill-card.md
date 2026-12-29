## Description:

Processes user feedback on an agent's output or behavior, classifies its strength, records feedback in durable memory files, and preserves consistent future behavior for agreed conclusions and preferences.

This skill is ready for commercial/non-commercial use.

## Publisher:

[hanhan1137](https://clawhub.ai/user/hanhan1137)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agent users use this skill to turn explicit praise, criticism, corrections, and agreements into structured feedback records and durable behavior guidance. It is intended for agents that maintain workspace memory and instruction files across tasks.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill can persist user feedback into long-lived agent memory and behavior files, which can alter future agent behavior beyond the current session.

Mitigation: Review and constrain writes to AGENTS.md, MEMORY.md, memory/conclusions.md, and feedback-log.md before installation or execution.

Risk: Feedback memory may accidentally capture secrets, personal data, safety-policy changes, or broad tool-use instructions.

Mitigation: Do not store secrets, personal data, safety-policy changes, or broad tool-use instructions as feedback memory.

Risk: The artifact describes overwriting or synchronizing workspace instruction files as part of its feedback loop.

Mitigation: Require explicit review before changes to mechanism, memory, configuration, or workspace instruction files are accepted.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/hanhan1137/skills/feedback-loop)
- [Publisher profile](https://clawhub.ai/user/hanhan1137)

## Skill Output:

**Output Type(s):** [Text, Markdown, Files, Shell commands, Guidance]

**Output Format:** [Markdown guidance and structured feedback or memory file updates]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May create or update feedback-log.md, memory/conclusions.md, MEMORY.md, and workspace agent instruction files when feedback meets the documented criteria.]

## Skill Version(s):

1.0.0 (source: server release evidence and artifact README)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
