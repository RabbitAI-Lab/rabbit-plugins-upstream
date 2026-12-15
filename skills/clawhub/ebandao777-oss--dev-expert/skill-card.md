## Description:

dev-expert is a comprehensive programming skill suite that routes software engineering requests across 17 specialized development templates.

This skill is ready for commercial/non-commercial use.

## Publisher:

[ebandao777-oss](https://clawhub.ai/user/ebandao777-oss)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and engineering teams use this skill to route programming requests to focused templates for project planning, API design, bug diagnosis, code generation, code review, refactoring, testing, documentation, CMS/PHP/MySQL work, frontend design, and delivery operations.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill can persist or export project, code, review, and debugging information without clear opt-in controls.

Mitigation: Require confirmation before project-memory writes, local report files, or Notion export; redact secrets, customer data, raw logs, and proprietary code before persistence.

Risk: Broad auto-routing can select an unsuitable development template for ambiguous or multi-domain requests.

Mitigation: Confirm the selected sub-skill and scope before generating code, commands, configuration, reports, or persistent summaries.

## Reference(s):

- [ClawHub Skill Page](https://clawhub.ai/ebandao777-oss/skills/dev-expert)
- [Server-Resolved GitHub Source](https://github.com/ebandao777-oss/dev-expert)
- [README](artifact/README.md)
- [Skill Definition](artifact/SKILL.md)
- [API Design](artifact/references/api-design.md)
- [Bug Diagnosis](artifact/references/bug-diagnosis.md)
- [CMS Development](artifact/references/cms-development.md)
- [Code Generation](artifact/references/code-generation.md)
- [Code Review](artifact/references/code-review.md)
- [Documentation Generation](artifact/references/doc-generation.md)
- [Frontend Design](artifact/references/frontend-design.md)
- [Karpathy Coding Guidelines](artifact/references/karpathy-coding-guidelines.md)
- [MySQL Database](artifact/references/mysql-database.md)
- [Project Memory Management](artifact/references/project-memory-management.md)
- [Refactoring](artifact/references/refactoring.md)
- [Software Project](artifact/references/software-project.md)
- [Spec-Driven Development](artifact/references/spec-driven-development.md)
- [Task Decomposition and Execution](artifact/references/task-decomposition-and-execution.md)
- [Technology Selection](artifact/references/tech-selection.md)
- [Test Generation](artifact/references/test-generation.md)
- [Website Project](artifact/references/website-project.md)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance]

**Output Format:** [Markdown, code blocks, shell commands, structured checklists, and configuration guidance]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May include generated files or persisted project-memory summaries when the selected sub-skill calls for them.]

## Skill Version(s):

0.1.0 (source: ClawHub release metadata); 1.5.1 (source: artifact frontmatter and README changelog)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
