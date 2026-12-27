## Description:

Web Research turns a distilled research question into on-disk, citation-backed web research artifacts: a reviewable plan, per-subtopic findings, and a synthesized report.

This skill is ready for commercial/non-commercial use.

## Publisher:

[anderskev](https://clawhub.ai/user/anderskev)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agent workflows use this skill to run auditable web research for a distilled question, with plan review, parallel subtopic findings, and a cited synthesis saved to disk.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Custom output directories or refresh runs can affect unrelated work if pointed at a broad or shared folder.

Mitigation: Use a dedicated .beagle research folder and avoid refresh on directories that contain unrelated work.

Risk: Research questions may include secrets or private data that would be sent to web search.

Mitigation: Do not include secrets or private data in research questions; keep inputs distilled to public research needs.

Risk: The skill depends on untrusted web content and cited excerpts, so source claims can still be wrong or incomplete.

Mitigation: Review cited sources and preserve gaps and limitations for claims that cannot be verified.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/anderskev/skills/web-research)
- [Citation schema](references/citation-schema.md)
- [Companion invocation contract](references/companion-contract.md)
- [Failure modes](references/failure-modes.md)
- [Report template](references/report-template.md)
- [Subagent brief template](references/subagent-brief.md)

## Skill Output:

**Output Type(s):** [markdown, text, configuration, guidance]

**Output Format:** [Markdown files on disk with numbered citations, plus structured JSON error returns for fail-fast cases.]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Creates plan.md, one findings file per subtopic, and report.md; findings and reports require cited claims and explicit gaps or limitations.]

## Skill Version(s):

3.0.3 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
