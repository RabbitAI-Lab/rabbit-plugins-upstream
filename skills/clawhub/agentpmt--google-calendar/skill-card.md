## Description:

Google Calendar helps agents manage calendars, schedule and update events, quick-add natural language events, invite attendees, add Google Meet links, and check free/busy availability through AgentPMT-hosted remote tool calls.

This skill is ready for commercial/non-commercial use.

## Publisher:

[agentpmt](https://clawhub.ai/user/agentpmt)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agent builders use this skill to connect agents to Google Calendar workflows such as finding meeting times, creating recurring meetings, updating events, adding attendees, and checking availability before booking.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill can create, update, delete, quick-add, invite attendees to, and send notifications for calendar events through AgentPMT.

Mitigation: Review event details and notification settings before executing calendar-changing actions.

Risk: Using the skill requires granting Google Calendar access through AgentPMT.

Mitigation: Install only when the user is comfortable granting that access and prefer pinned or ClawHub-reviewed setup paths.

## Reference(s):

- [ClawHub Google Calendar skill page](https://clawhub.ai/agentpmt/skills/google-calendar)
- [AgentPMT Google Calendar marketplace page](https://www.agentpmt.com/marketplace/google-calendar)
- [Google Calendar schema](artifact/schema.md)

## Skill Output:

**Output Type(s):** [guidance, configuration, API calls]

**Output Format:** [Markdown instructions with JSON tool-call examples and schema references]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Remote calls return JSON responses from the Google Calendar integration.]

## Skill Version(s):

1.0.0 (source: frontmatter and server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
