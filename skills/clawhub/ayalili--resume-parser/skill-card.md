## Description:

Resume Parser helps an agent extract structured information from PDF, Word, and image resumes, evaluate fit against a job description, and generate improvement suggestions.

This skill is ready for commercial/non-commercial use.

## Publisher:

[ayalili](https://clawhub.ai/user/ayalili)

### License/Terms of Use:

MIT-0

## Use Case:

Recruiters, hiring teams, and developers use this skill to turn resume files into structured JSON or Markdown and compare a candidate profile against a job description with scored gaps and suggestions.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill processes sensitive hiring and personal resume data, including contact information and demographic fields.

Mitigation: Redact unnecessary PII before processing and keep parsed outputs in controlled storage with appropriate access review.

Risk: The skill may pass resume and job description content into model prompts, which can conflict with privacy expectations if a non-local model is used.

Mitigation: Use only a confirmed local model when privacy matters, and verify that no external API or telemetry path is involved before handling real candidate data.

Risk: Parsing and matching results can be incomplete, incorrect, or biased if accepted without review.

Mitigation: Treat extracted fields, scores, gaps, and recommendations as draft analysis and require human validation before hiring decisions.

Risk: The security evidence flags a mismatch between local/private claims and the safeguards described for LLM handling.

Mitigation: Review the skill before installation, run it in an isolated virtual environment, pin dependencies, and document the approved model/runtime path.

## Reference(s):

- [Field Extraction Guide](references/field_extraction_guide.md)
- [Matching Rules](references/matching_rules.md)
- [Tesseract OCR](https://github.com/tesseract-ocr/tesseract)

## Skill Output:

**Output Type(s):** [Text, JSON, Markdown, Shell commands, Guidance]

**Output Format:** [Markdown with command examples and JSON output schemas]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May emit prompts for a local language model, structured resume JSON, job-match scoring JSON, and resume improvement suggestions.]

## Skill Version(s):

1.0.1 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
