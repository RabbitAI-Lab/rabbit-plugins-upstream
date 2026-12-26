## Description:

Provides fallback workflows for fetching GitHub repositories and individual files when direct GitHub connectivity is unreliable.

This skill is ready for commercial/non-commercial use.

## Publisher:

[d9g](https://clawhub.ai/user/d9g)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and engineers use this skill to clone GitHub repositories or fetch individual files through SSH, GitHub HTTPS, and mirror or CDN fallbacks when network access is unstable.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill may contact GitHub and third-party mirror or CDN services while fetching repositories and files.

Mitigation: Use it only with repositories, paths, branches, refs, and target locations that the user trusts.

Risk: Fetched code or files may be unsafe to build or run without review.

Mitigation: Verify downloaded content before executing, building, or integrating it.

Risk: SSH cloning and mirror fallback behavior depends on local SSH configuration and external service behavior.

Mitigation: Prefer direct GitHub or SSH with verified host keys where possible, and review clone commands before execution.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/d9g/skills/github-fetch)

## Skill Output:

**Output Type(s):** [text, markdown, shell commands, configuration, guidance]

**Output Format:** [Markdown guidance with shell command examples]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May instruct the agent to run bundled shell scripts that contact GitHub, mirror services, or CDN endpoints.]

## Skill Version(s):

2.1.0 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
