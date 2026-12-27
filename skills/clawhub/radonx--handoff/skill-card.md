## Description:

Create temporary handoff docs and propose/apply permanent knowledge updates in a shared Obsidian vault.

This skill is ready for commercial/non-commercial use.

## Publisher:

[radonx](https://clawhub.ai/user/radonx)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and project teams use this skill to create temporary handoff notes, locate existing handoffs, and propose or apply updates to permanent Obsidian-vault knowledge for a project.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Under-scoped path handling could allow reads or writes outside the intended shared vault directories.

Mitigation: Restrict project names and permanent target paths to the intended vault directories before any read, search, write, or edit occurs.

Risk: Permanent knowledge updates could introduce incorrect or unwanted long-term documentation.

Mitigation: Use the skill's propose-first flow and require explicit confirmation before applying permanent document changes.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/radonx/skills/handoff)
- [Publisher profile](https://clawhub.ai/user/radonx)

## Skill Output:

**Output Type(s):** [text, markdown, guidance]

**Output Format:** [Markdown guidance and proposed file content or patches]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May include handoff document paths, summaries, proposed patches, and confirmation prompts before writes.]

## Skill Version(s):

1.0.0 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
