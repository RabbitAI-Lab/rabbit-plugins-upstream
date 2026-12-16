## Description:

Scan OpenClaw/Hermes skills for risky permission patterns before installation.

This skill is ready for commercial/non-commercial use.

## Publisher:

[itspremkumar](https://clawhub.ai/user/itspremkumar)

### License/Terms of Use:

MIT-0

## Use Case:

Developers, security reviewers, and skill publishers use Agent Sentinel to scan third-party ClawHub, OpenClaw, and Hermes skill folders before installation or publication. It reports risky permission patterns, supply-chain hygiene issues, and plain-language findings.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The documented curl-from-main install command can fetch code that changes after this release was audited.

Mitigation: Use the packaged audited file or a pinned, verified release instead of downloading from the default branch.

Risk: The included portfolio verifier can execute self-tests for candidate skills, which may run untrusted code.

Mitigation: Run ci/verify_product.py only in a disposable sandbox with no secrets or sensitive filesystem access.

## Reference(s):

- [Agent Sentinel ClawHub Skill Page](https://clawhub.ai/itspremkumar/skills/agent-sentinel)
- [README](artifact/README.md)
- [SKILL](artifact/SKILL.md)

## Skill Output:

**Output Type(s):** [text, JSON, guidance]

**Output Format:** [Plain text risk report or JSON object from the scan command]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Reports files scanned, risk level, approval-gate detection, shell hits, secret hits, and findings.]

## Skill Version(s):

2.0.1 (source: ClawHub release metadata; artifact frontmatter states 2.0.0)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
