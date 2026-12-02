## Description:

Fetches Google Trends data including daily trending topics, real-time trends, interest by region, related topics, related queries, and autocomplete suggestions.

This skill is ready for commercial/non-commercial use.

## Publisher:

[terryds](https://clawhub.ai/user/terryds)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agents use this skill to retrieve Google Trends signals for trending searches, keyword popularity, regional interest, related topics, related queries, and autocomplete suggestions without an API key.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Mutable npx-based install commands can resolve changing package contents over time.

Mitigation: Install from a trusted, pinned source when possible, or use the manual copy path after reviewing the artifact files.

Risk: Trend queries send search terms and selected geography, date range, and locale to Google Trends over HTTPS.

Mitigation: Avoid using confidential or sensitive search terms, regions, or time windows in queries.

Risk: Google Trends can rate-limit requests or return unavailable data for a selected query.

Mitigation: Use the documented retry behavior, wait before retrying after rate limits, and communicate failures clearly to the user.

## Reference(s):

- [Google Trends Skill Command Reference](reference.md)
- [ClawHub Skill Page](https://clawhub.ai/terryds/skills/google-trends-api)
- [trends-js project credited by README](https://github.com/Shaivpidadi/trends-js)

## Skill Output:

**Output Type(s):** [Shell commands, JSON, Text, Markdown, Guidance]

**Output Format:** [JSON from the CLI, typically summarized for users as text or Markdown]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Commands accept keyword, geography, locale, date range, category, property, and resolution options depending on the query type.]

## Skill Version(s):

1.0.0 (source: ClawHub release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
