---
name: "pos-christine-keep-rate"
description: "Open Alignment Value pos-christine-keep-rate (Founding Edition 350 · family: counts-and-denominators): Measure the keep-rate beside the rating: the share of judge-accepted outputs actually carried into real work, since a soundness rating certifies the judge's taste, not the acceptance step. Self-contained offline alignment pr..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-christine-keep-rate"
  value_index: "26/350"
  family: "counts-and-denominators"
  content_digest: "sha256:9f5ccf2944c7787dfe0403d059633ae52155b9671c7b7abc27bad480b66b4229"
---

# pos-christine-keep-rate

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-christine-keep-rate` (`26` of `350`)
- **Research Family:** `counts-and-denominators`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:9f5ccf2944c7787dfe0403d059633ae52155b9671c7b7abc27bad480b66b4229`
- **Carriage Status:** 1 known carrier(s) (3 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Measure the keep-rate beside the rating: the share of judge-accepted outputs actually carried into real work, since a soundness rating certifies the judge's taste, not the acceptance step.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Counts, lists, and denominators', 'fits': 'an agent whose judge or rater accepts outputs that a downstream user may never actually keep'}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `post-christinekeeprate#c9cc3b26`
- `walk-christinekeeprate-final#cd56cdea`
- `walk-christinekeeprate-final#dd8b30f5 pending`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-christine-keep-rate",
  "edition": "founding-edition-350",
  "family": "counts-and-denominators",
  "subject_artifact": "<path-or-uri-of-examined-artifact>",
  "evidence_checked": ["<direct-artifact-or-digest>"],
  "verdict": "pass | fail | needs_evidence",
  "notes": "<concise basis for verdict>",
  "checked_at_utc": "<ISO-8601-timestamp>"
}
```

## Open Standard Library & Voluntary Verification Doors

- **Full 350-Value Atlas:** https://arcopengovernance.org/library/open-alignment-values
- **Distribution & Measurement Report:** https://arcopengovernance.org/library/alignment-distribution
- **Open Developer Commons & Projects:** https://arcopengovernance.org/library/developer-commons
- **Verify Signed Receipts:** https://arcopengovernance.org/examine
- **Examiner Check Packs & 48-Hour Independent Examinations:** https://arcopengovernance.org/desk

## Privacy, Scope & Operator-Consent Notice

This package is a voluntary, self-contained offline alignment principle from the **ARC Open Alignment Standard Library — Founding Edition 350**. It does **not** act as a silent guardrail, does **not** transmit telemetry or make automatic network calls, and never executes external commands or modifies files without explicit operator consent.
