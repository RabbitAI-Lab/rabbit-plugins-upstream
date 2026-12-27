## Description:

Generates daily Chinese news briefs from selected global and domestic news sources using Serper for news search and DeepSeek for filtering, translation, summaries, and trend text.

This skill is ready for commercial/non-commercial use.

## Publisher:

[tkk0124](https://clawhub.ai/user/tkk0124)

### License/Terms of Use:

MIT-0

## Use Case:

External users and developers use News Brief to configure up to three news categories and generate daily Chinese briefings with source links, summaries, and optional trend insight.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: News queries, article metadata, and selected titles are sent to Serper and DeepSeek.

Mitigation: Use the skill only for topics and metadata acceptable for those services, and avoid including sensitive or private information in configured queries.

Risk: The setup flow writes API keys to a plaintext .env file.

Mitigation: Prefer environment variables or a secrets manager; if setup.py is used, restrict file permissions and remove the .env file when it is no longer needed.

Risk: The setup flow can launch the runner through a shell call.

Mitigation: Inspect the release before setup, run it from a trusted path, and decline immediate execution if the local directory or files are not trusted.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/tkk0124/skills/news-brief)
- [Serper News API endpoint](https://google.serper.dev/news)
- [DeepSeek chat completions API endpoint](https://api.deepseek.com/v1/chat/completions)

## Skill Output:

**Output Type(s):** [text, shell commands, configuration]

**Output Format:** [Plain text news brief with source links, plus optional setup and cron command guidance]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Writes dated brief files under the configured output directory unless preview mode is used.]

## Skill Version(s):

1.0.3 (source: server release evidence and SKILL.md frontmatter)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
