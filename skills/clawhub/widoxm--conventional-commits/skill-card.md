## Description:

Write git commit messages that follow the Conventional Commits spec when the user asks to write, draft, or improve a commit message.

This skill is ready for commercial/non-commercial use.

## Publisher:

[widoxm](https://clawhub.ai/user/widoxm)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and engineers use this skill to draft concise Conventional Commits messages from a repository diff when they ask for a commit message.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The standalone trigger word "commit" can activate the skill when the user's intent is ambiguous.

Mitigation: Confirm the user wants a commit message before using local diff content when the surrounding request is unclear.

Risk: Drafting a commit message from a local diff may summarize sensitive changes in chat.

Mitigation: Avoid invoking the skill on repositories or diffs that contain material the user does not want summarized outside the local workspace.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/widoxm/skills/conventional-commits)

## Skill Output:

**Output Type(s):** [text, markdown, guidance]

**Output Format:** [Markdown fenced code block containing a Conventional Commits message]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Subject under 72 characters; optional body and footer when useful.]

## Skill Version(s):

1.0.0 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
