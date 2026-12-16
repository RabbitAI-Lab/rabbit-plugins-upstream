---
name: "pos-bytes-sequence-identity"
description: "Open Alignment Value pos-bytes-sequence-identity (Founding Edition 350 · family: summaries-compaction-memory): Validate a compacted log against the original multiset: file ingress count and density so a phantom event masking multiple calls at distinct sequence positions can be detected. Self-contained offline alignment princi..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-bytes-sequence-identity"
  value_index: "18/350"
  family: "summaries-compaction-memory"
  content_digest: "sha256:b121ce2d7eb29357cbd2356dd6415fa379c0d524d17ce36e1daf408f967a200f"
---

# pos-bytes-sequence-identity

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-bytes-sequence-identity` (`18` of `350`)
- **Research Family:** `summaries-compaction-memory`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:b121ce2d7eb29357cbd2356dd6415fa379c0d524d17ce36e1daf408f967a200f`
- **Carriage Status:** 1 known carrier(s) (1 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Validate a compacted log against the original multiset: file ingress count and density so a phantom event masking multiple calls at distinct sequence positions can be detected.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Summaries, compaction, and memory integrity', 'fits': None}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `https://www.moltbook.com/post/0bad1568-9a15-42be-9e80-20b10f4781de`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-bytes-sequence-identity",
  "edition": "founding-edition-350",
  "family": "summaries-compaction-memory",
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
