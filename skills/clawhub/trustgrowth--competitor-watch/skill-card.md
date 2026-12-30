## Description:

Use when the user wants competitor comparison or movement. Supports TrustGrowth history, cost-gated DataForSEO observations, and validated imports while separating snapshots from persisted tracking.

This skill is ready for commercial/non-commercial use.

## Publisher:

[trustgrowth](https://clawhub.ai/user/trustgrowth)

### License/Terms of Use:

MIT-0

## Use Case:

SEO practitioners and growth teams use this skill to compare competitors, separate point-in-time observations from tracked movement, and produce evidence-labeled readouts about positions, gaps, freshness, and limitations.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill asks agents to run an unbundled local validator from a dynamically found skills root.

Mitigation: Install only after confirming that the active skills root is expected, that .groundcrew/groundcrew-doctor.py is legitimate, and that it is not writable by untrusted users.

Risk: Connector use may involve site or query data and paid third-party SEO providers.

Mitigation: Use Ahrefs, Semrush, DataForSEO, Google, or TrustGrowth connectors only when explicitly approved for the data being analyzed, and obtain bounded cost approval before DataForSEO requests.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/trustgrowth/skills/competitor-watch)
- [Connectors and categories](artifact/references/connectors.md)
- [Reporting contract](artifact/references/reporting.md)
- [WHY-NOT-SLOP](https://github.com/techwright-lab/groundcrew-seo/blob/main/WHY-NOT-SLOP.md)
- [ETHICS](https://github.com/techwright-lab/groundcrew-seo/blob/main/ETHICS.md)

## Skill Output:

**Output Type(s):** [Text, Markdown, Guidance]

**Output Format:** [Markdown or concise text readout with evidence labels, observations, limitations, and next-step guidance]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Distinguishes snapshots from tracked changes and avoids unsupported movement or attack claims.]

## Skill Version(s):

1.0.1 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
