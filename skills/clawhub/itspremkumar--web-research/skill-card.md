## Description:

DuckDuckGo + Wikipedia research CLI with URL fetching, content extraction, and citation export.

This skill is ready for commercial/non-commercial use.

## Publisher:

[itspremkumar](https://clawhub.ai/user/itspremkumar)

### License/Terms of Use:

MIT-0

## Use Case:

Researchers, developers, agents, and CI fact-checkers use this skill to run keyless web searches, Wikipedia lookups, URL text extraction, and citation capture from a self-contained Python CLI.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The CLI can fetch arbitrary URLs, which may expose internal endpoints or retrieve untrusted content.

Mitigation: Restrict use to trusted http/https targets, avoid internal or secret-bearing URLs, and run the tool in a low-privilege environment.

Risk: The documented curl-based install path downloads executable code from a remote URL.

Mitigation: Review the packaged artifact before installing and prefer the bundled web_research.py included with the release.

Risk: Search, Wikipedia, and fetched-page content can be incomplete, outdated, or misleading.

Mitigation: Verify cited sources before using results in decisions, publications, or automated workflows.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/itspremkumar/skills/web-research)
- [DuckDuckGo Lite search endpoint](https://lite.duckduckgo.com/lite/)
- [Wikipedia Action API endpoint](https://en.wikipedia.org/w/api.php)

## Skill Output:

**Output Type(s):** [Text, Markdown, Shell commands, Files, Guidance]

**Output Format:** [Plain text CLI output with URLs, optional extracted-text files, and citation-oriented research notes.]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Network-backed results depend on DuckDuckGo, Wikipedia, and target URL availability; fetch output is truncated in the console unless saved to a file.]

## Skill Version(s):

2.0.1 (source: server release metadata; artifact frontmatter reports 2.0.0)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
