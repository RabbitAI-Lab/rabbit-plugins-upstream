## Description:

AI合同智能审查助手，帮助审查合同文本，进行9维风险评分、风险热力图可视化、条款修改建议、法律依据引用、谈判策略生成、关键信息提取、合同摘要、时间线可视化和条款结构化解析，并输出交互式HTML审查报告。

This skill is ready for commercial/non-commercial use.

## Publisher:

[bettermen](https://clawhub.ai/user/bettermen)

### License/Terms of Use:

MIT-0

## Use Case:

External users, legal and operations teams, and developers use this skill to review Chinese/PRC-law contract drafts, extract key contract information, score risks across common review dimensions, and generate practical revision and negotiation guidance. It supports sales, labor, lease, service, NDA, investment, construction, and technology development contracts.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill handles sensitive contract text and has broad tool access.

Mitigation: Run it in a constrained workspace, narrow tool permissions before broad installation, and use only contracts you trust.

Risk: Generated HTML reports can run injected or remote JavaScript.

Mitigation: Sanitize report fields, vendor or integrity-pin Chart.js, and avoid opening reports generated from adversarial or third-party contracts until the template is fixed.

Risk: The skill provides AI-assisted Chinese/PRC-law contract review and may be incomplete or wrong.

Mitigation: Treat outputs as review assistance, not legal advice, and have important contracts checked by a qualified legal professional.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/bettermen/skills/contract-review)
- [Project homepage](https://github.com/bettermen/contract-review)
- [General contract review checklist](references/checklist_general.md)
- [Risk scoring methodology](references/risk_scoring.md)
- [Law reference](references/law_reference.md)
- [Contract-type review checklists](references/)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance, files]

**Output Format:** [Markdown guidance with JSON data and an interactive HTML report file]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May create key_info.json and contract-review-report.html; review outputs are AI-assisted and should be checked by a qualified legal professional for important contracts.]

## Skill Version(s):

2.0.0 (source: frontmatter and server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
