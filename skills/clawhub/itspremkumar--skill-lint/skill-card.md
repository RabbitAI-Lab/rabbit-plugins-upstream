## Description:

Lint ClawHub SKILL.md files: frontmatter, structure, command docs, thin-content detection.

This skill is ready for commercial/non-commercial use.

## Publisher:

[itspremkumar](https://clawhub.ai/user/itspremkumar)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and skill authors use Skill Lint to validate ClawHub or OpenClaw skill folders before publishing, including frontmatter, folder structure, command documentation, thin content, and JSON-friendly CI output.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The documentation tells users to download and run mutable remote Python code.

Mitigation: Use the bundled audited skill_lint.py from the release artifact, or download only from an immutable commit and verify the checksum before execution.

Risk: The bundled verifier can execute Python files from supplied folders without isolation.

Mitigation: Run ci/verify_product.py only on trusted folders, or use a disposable sandbox with no secrets or network access for untrusted inputs.

## Reference(s):

- [Skill Lint on ClawHub](https://clawhub.ai/itspremkumar/skills/skill-lint)
- [Skill Lint source repository](https://github.com/itsPremkumar/skill-lint)
- [Publisher profile](https://clawhub.ai/user/itspremkumar)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance]

**Output Format:** [Markdown guidance with CLI commands and optional JSON lint results.]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Stdlib Python command-line output; the check command can emit JSON for CI workflows.]

## Skill Version(s):

2.0.1 (source: server release metadata; artifact frontmatter says 2.0.0)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
