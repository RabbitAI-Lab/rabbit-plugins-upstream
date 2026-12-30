## Description:

Real-time search engine supporting web search, vertical domain search, parallel batch search, and URL content extraction.

This skill is ready for commercial/non-commercial use.

## Publisher:

[shifengwang333-ai](https://clawhub.ai/user/shifengwang333-ai)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agent users use Anysearch to retrieve current information, fact-check claims, search vertical domains, run small batches of searches, and extract web page content as Markdown.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Search terms, structured identifiers, and requested URLs are sent to AnySearch.

Mitigation: Do not use the skill with secrets, private internal URLs, or sensitive regulated data without explicit approval.

Risk: API keys can be supplied through environment files, environment variables, or a command-line flag.

Mitigation: Prefer anonymous mode or an environment variable, avoid the --api_key flag, and keep any skill .env file restricted to ANYSEARCH_API_KEY only.

Risk: Broad activation rules can cause external web search or extraction in more situations than intended.

Mitigation: Review whether external retrieval is appropriate before installation and use the skill deliberately for retrieval, fact-checking, vertical search, batch search, or URL extraction.

## Reference(s):

- [ClawHub Anysearch release page](https://clawhub.ai/shifengwang333-ai/skills/anysearch)
- [AnySearch JSON-RPC endpoint](https://api.anysearch.com/mcp)
- [AnySearch API key console](https://anysearch.com/console/api-keys)
- [AnySearch interface specification](scripts/shared/doc_spec.md)

## Skill Output:

**Output Type(s):** [Text, Markdown, Shell commands, Configuration, Guidance]

**Output Format:** [Markdown search results, extracted page content, and shell command invocations]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Optional ANYSEARCH_API_KEY supports higher rate limits; extracted HTML page content is truncated at 50,000 characters.]

## Skill Version(s):

2.1.1 (source: server release metadata; artifact frontmatter states 2.0.0)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
