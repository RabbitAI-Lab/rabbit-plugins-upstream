## Description:

Skill Curator helps OpenClaw turn Discord messages containing a keyword and URL into new or updated Skill Markdown files in a GitHub skill repository.

This skill is ready for commercial/non-commercial use.

## Publisher:

[eeyan2025-art](https://clawhub.ai/user/eeyan2025-art)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and knowledge-base maintainers use this skill to collect URL-sourced content from Discord messages, summarize or extract it, and create or append private Skill knowledge files.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill may fetch arbitrary user-submitted URLs and preserve extracted content in Skill files.

Mitigation: Restrict allowed URL targets and keyword names, and avoid private or sensitive URLs unless external processing is acceptable.

Risk: The skill may send content to external analysis services for audio, video, or web extraction.

Mitigation: Confirm that source content may be processed by those services before enabling the relevant extraction path.

Risk: The skill may automatically push generated or appended Skill content to a GitHub repository.

Mitigation: Require manual review of diffs before push and keep the GitHub token narrowly scoped.

## Reference(s):

- [ClawHub Skill Page](https://clawhub.ai/eeyan2025-art/skills/skill-curator)

## Skill Output:

**Output Type(s):** [Text, Markdown, Code, Shell commands, Configuration, Guidance]

**Output Format:** [Markdown Skill files with status text, extracted summaries, configuration values, and git operation guidance]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Requires URL input, a keyword, GitHub credentials, and MiniMax credentials for audio or video analysis paths.]

## Skill Version(s):

1.0.0 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
