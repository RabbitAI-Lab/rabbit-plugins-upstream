## Description:

Checks SKILL.md files for instruction-following structures, classifies the skill type, scores applicable dimensions, and provides improvement suggestions.

This skill is ready for commercial/non-commercial use.

## Publisher:

[foamtor](https://clawhub.ai/user/foamtor)

### License/Terms of Use:

MIT

## Use Case:

Developers, skill authors, and team leads use this skill to audit SKILL.md files before publishing or adopting them, identify missing compliance structures, and generate prioritized recommendations for improving agent reliability.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Installer supply-chain drift through the currently resolved npm package used by npx skills add.

Mitigation: Pin or sandbox installation before use, following the clawscan guidance.

Risk: Audit recommendations could introduce incorrect or misleading guidance into a skill if applied without review.

Mitigation: Review generated recommendations and rescan the skill before deployment.

## Reference(s):

- [Server-resolved source repository](https://github.com/Foamtor/skill-auditor)
- [ClawHub skill page](https://clawhub.ai/foamtor/skills/skill-auditor)
- [Agent Skills standard](https://agentskills.io)

## Skill Output:

**Output Type(s):** [Text, Markdown, JSON, Guidance]

**Output Format:** [Markdown audit report with optional JSON script output]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Local read-only analysis of a user-supplied SKILL.md path; script exit codes distinguish pass, critical gaps, and bad arguments.]

## Skill Version(s):

0.1.0 (source: ClawHub release metadata); upstream skill version 1.2.0 (source: SKILL.md frontmatter and release changelog)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
