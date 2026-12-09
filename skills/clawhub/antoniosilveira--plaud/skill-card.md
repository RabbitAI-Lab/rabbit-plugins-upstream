## Description:

Helps agents work with Plaud recordings by listing and finding recordings, reading transcripts and summaries, extracting action items, drafting follow-ups, exporting content, and diagnosing Plaud MCP or CLI authentication.

This skill is ready for commercial/non-commercial use.

## Publisher:

[antoniosilveira](https://clawhub.ai/user/antoniosilveira)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and OpenClaw users use this skill to help agents retrieve, summarize, search, export, and act on Plaud recording notes and transcripts through Plaud MCP, the Plaud CLI, or the /plaud Telegram workflow.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Setup may run mutable npm packages that can execute code with access to Plaud account data and local token files.

Mitigation: Install only trusted Plaud packages, prefer pinned and reviewed package versions instead of @latest, and review MCP or CLI authentication before use.

Risk: Exported Plaud summaries and transcripts may contain private conversations or sensitive meeting details.

Mitigation: Treat exported files as sensitive local data, store them in controlled locations, and share or retain them only when appropriate.

## Reference(s):

- [Plaud MCP Reference](references/mcp.md)
- [Plaud CLI Reference](references/cli.md)
- [Plaud Workflow Patterns](references/workflows.md)
- [ClawHub Skill Page](https://clawhub.ai/antoniosilveira/skills/plaud)
- [Plaud Website](https://www.plaud.ai/)
- [Plaud MCP Documentation](https://docs.plaud.ai/documentation/plaud_app/mcp)
- [Plaud CLI Documentation](https://docs.plaud.ai/documentation/plaud_app/cli)
- [Plaud Documentation Index](https://docs.plaud.ai/llms.txt)

## Skill Output:

**Output Type(s):** [text, markdown, shell commands, configuration, guidance, files]

**Output Format:** [Markdown guidance with inline commands and optional exported text, Markdown, and metadata files]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May include local export packages containing metadata, summaries, and transcripts for a selected recording.]

## Skill Version(s):

0.1.4 (source: ClawHub release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
