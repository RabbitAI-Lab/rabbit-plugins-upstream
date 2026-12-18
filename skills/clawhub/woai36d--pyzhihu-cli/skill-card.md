## Description:

Pyzhihu Cli guides an agent in using the local zhihu command-line tool to search Zhihu, inspect hot topics, read questions, answers, comments, feeds and profiles, and perform authenticated account actions such as posting, deleting owned content, voting, following, collecting and checking notifications.

This skill is ready for commercial/non-commercial use.

## Publisher:

[woai36d](https://clawhub.ai/user/woai36d)

### License/Terms of Use:

MIT-0

## Use Case:

External users and developers use this skill when they want an agent to operate the installed pyzhihu-cli tool for Zhihu search, reading, account status, login, posting, deletion, voting, following, collection and notification workflows.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill can guide account-level Zhihu actions including posting, deleting owned content, voting, following and collecting.

Mitigation: Require explicit user confirmation of the target account, action and content before executing post, delete, vote, follow or collection commands.

Risk: Credential handling flows include QR login files and optional cookie-based login.

Mitigation: Prefer QR login, do not paste cookies into chats or logs, and remove stale login_qrcode.png files from the Zhihu CLI and OpenClaw media directories after login.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/woai36d/skills/pyzhihu-cli)
- [ClawHub publisher profile](https://clawhub.ai/user/woai36d)

## Skill Output:

**Output Type(s):** [text, markdown, shell commands, configuration, guidance]

**Output Format:** [Markdown with inline shell commands and summarized JSON-derived results]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [The skill instructs the agent to prefer JSON output for data-query commands when the zhihu CLI supports it.]

## Skill Version(s):

1.0.0 (source: server release evidence; artifact frontmatter reports 0.2.6)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
