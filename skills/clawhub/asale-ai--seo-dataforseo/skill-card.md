## Description:

Live SEO data via DataForSEO MCP server: SERP analysis, keyword research, backlink profiles, on-page analysis, competitor and content analysis, business listings, AI visibility, and domain analytics.

This skill is ready for commercial/non-commercial use.

## Publisher:

[asale-ai](https://clawhub.ai/user/asale-ai)

### License/Terms of Use:

MIT-0

## Use Case:

SEO practitioners, marketers, and developers use this skill to retrieve live DataForSEO search, keyword, backlink, on-page, business listing, and AI visibility data for competitive research and optimization planning.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Paid DataForSEO API calls can incur cost or exceed the user's daily budget.

Mitigation: Run the configured cost check before each paid call, ask for confirmation when required, and log actual cost after completion.

Risk: Default US English query settings may produce unsuitable results for other markets.

Mitigation: Ask for location and language when the user's target market differs from the default.

Risk: The skill depends on a DataForSEO extension, credentials, and external API availability.

Mitigation: Verify the MCP server connection before use and report installation, authentication, rate-limit, or no-result errors directly.

## Reference(s):

- [DataForSEO API Cost Reference](artifact/references/cost-tiers.md)
- [DataForSEO MCP Tool Catalog](artifact/references/tool-catalog.md)
- [ClawHub Skill Page](https://clawhub.ai/asale-ai/skills/seo-dataforseo)

## Skill Output:

**Output Type(s):** [Text, Markdown, API calls, Shell commands, Guidance]

**Output Format:** [Markdown with tables and inline shell commands]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Uses live DataForSEO data and requires cost checks before paid calls.]

## Skill Version(s):

1.0.0 (source: server release metadata; artifact metadata version 2.2.4)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
