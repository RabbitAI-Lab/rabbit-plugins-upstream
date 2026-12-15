## Description:

Reconcile bank accounts against QuickBooks Online (QBO) for monthly close, discrepancy investigation, or audit workpapers.

This skill is ready for commercial/non-commercial use.

## Publisher:

[samledger67-dotcom](https://clawhub.ai/user/samledger67-dotcom)

### License/Terms of Use:

MIT-0

## Use Case:

Accounting teams, bookkeepers, and finance operators use this skill to reconcile bank statement CSVs against QBO, investigate GL-to-bank discrepancies, identify unrecorded activity, and produce reconciliation workpapers for review.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Generated workbooks and reconciliation cache files can contain sensitive client financial data.

Mitigation: Store outputs only in approved client locations, restrict access, avoid committing them to source control, and follow the organization's retention policy.

Risk: Suggested adjusting entries may be incomplete or inappropriate for the client's accounting policy.

Mitigation: Have a qualified accounting reviewer approve each suggested entry before posting it to QBO.

Risk: Dependency or QBO client issues could affect the reconciliation run or expose account access unintentionally.

Mitigation: Use a dedicated virtual environment, consider pinning openpyxl, and verify the QBO client provenance and permissions before connecting client data.

## Reference(s):

- [ClawHub Skill Page](https://clawhub.ai/samledger67-dotcom/skills/bank-reconciliation)

## Skill Output:

**Output Type(s):** [Guidance, Shell commands, Configuration instructions, Files, Analysis]

**Output Format:** [Markdown guidance with bash command examples and generated Excel workbook paths]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May produce BankRecon_{slug}_{YYYYMMDD}.xlsx workbooks and .cache/bank-reconciliation/{slug}.json cache files when the described local pipeline is run.]

## Skill Version(s):

1.0.0 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
