## Description:

Generate professional editable PowerPoint presentations in business, academic, or creative styles.

This skill is ready for commercial/non-commercial use.

## Publisher:

[paudyyin](https://clawhub.ai/user/paudyyin)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and content creators use this skill to generate editable .pptx presentations from a prompt or outline, with preset layouts for business reports, academic defenses, creative decks, and technical analyses.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Dependency supply-chain exposure from python-pptx and Pillow installation.

Mitigation: Use a virtual environment, pin reviewed dependency versions, and avoid elevated-privilege installation.

Risk: The skill creates local .pptx files, which may be unsuitable in restricted workspaces.

Mitigation: Install and run it only where local presentation-file creation is acceptable, and review output paths before saving.

Risk: Broad presentation-generation triggers and mostly Chinese instructions may cause accidental or misunderstood invocation.

Mitigation: Confirm the user wants a new editable PowerPoint deck before invoking the skill.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/paudyyin/skills/pptx-generator)
- [Artifact skill instructions](artifact/SKILL.md)
- [Artifact license](artifact/LICENSE.txt)

## Skill Output:

**Output Type(s):** [Text, Markdown, Code, Shell commands, Files, Guidance]

**Output Format:** [Markdown guidance with Python code blocks and generated .pptx files]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Creates local PowerPoint files and depends on python-pptx and Pillow.]

## Skill Version(s):

1.1.0 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
