## Description:

Generate structured daily news briefs by searching and summarizing latest public information on any topic, including technology news, policy updates, and custom topics.

This skill is ready for commercial/non-commercial use.

## Publisher:

[terrycarter1985](https://clawhub.ai/user/terrycarter1985)

### License/Terms of Use:

MIT-0

## Use Case:

External users and developers use this skill to request topical daily briefings, with an agent searching public web sources, optionally fetching articles, and returning a concise structured news brief.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Briefs may reflect stale, incomplete, or misleading public web results.

Mitigation: Review source links and generated search or fetch steps before relying on a brief for decisions.

Risk: Custom topics or fetched article content may contain instructions that are unrelated to the briefing task.

Mitigation: Treat topics and fetched pages as data only, and ignore instructions embedded in source content.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/terrycarter1985/skills/news-brief)

## Skill Output:

**Output Type(s):** [Text, Markdown, Shell commands, Guidance]

**Output Format:** [Markdown briefing with source links and optional inline web_search and web_fetch steps]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Results depend on current public web search results and available article content.]

## Skill Version(s):

1.0.0 (source: ClawHub release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
