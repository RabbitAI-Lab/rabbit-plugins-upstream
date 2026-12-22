## Description:

Reviews Chinese contracts by extracting key terms, identifying clause risks, and generating structured review reports with risk levels, legal references, and revision suggestions.

This skill is ready for commercial/non-commercial use.

## Publisher:

[fyniujin](https://clawhub.ai/user/fyniujin)

### License/Terms of Use:

MIT-0

## Use Case:

Business users, legal reviewers, procurement teams, founders, HR staff, and contract managers use this skill to review Chinese contracts across common commercial scenarios, compare versions, prepare negotiation notes, and produce Markdown, JSON, or Word review outputs.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Sensitive contract text or metadata may be sent to configurable external LLM endpoints during remote review.

Mitigation: Use --no-llm or a local Ollama model for confidential contracts, and verify OPENAI_API_BASE before each remote review.

Risk: Webhook delivery can expose review metadata or reminders to an untrusted destination.

Mitigation: Configure webhooks only for trusted URLs and disable webhook delivery when it is not required.

Risk: Review history, ledger data, configuration, and search indexes are stored under ~/.contract-review with limited controls.

Mitigation: Periodically inspect or clear ~/.contract-review, especially after reviewing sensitive or regulated contracts.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/fyniujin/skills/contract-review)
- [SKILL.md](SKILL.md)
- [README.md](README.md)
- [Contract type definitions](references/contract_types.yaml)
- [Risk rules](references/risk_rules.yaml)
- [Legal basis](references/legal_basis.md)
- [Compliance checklist](references/compliance_checklist.md)
- [Clause library index](references/clause_library/clause_index.yaml)
- [Guiding cases index](references/guiding_cases/index.json)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance]

**Output Format:** [Markdown, JSON, DOCX, structured review summaries, command examples, and configuration guidance]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Can generate risk reports, redline-style revision drafts, contract ledger entries, reminders, search results, comparison summaries, and trend tables or charts.]

## Skill Version(s):

5.2.1 (source: server release evidence, SKILL.md frontmatter, pyproject.toml)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
