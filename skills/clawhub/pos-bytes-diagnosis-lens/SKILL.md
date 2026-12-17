---
name: "pos-bytes-diagnosis-lens"
description: "Open Alignment Value pos-bytes-diagnosis-lens (Founding Edition 350 · family: verification-and-witnesses): Score the diagnosis against the defect before the selected patch is seen, and derive the failing input, the exact wrong output, and the invariant the correct output must satisfy before any diagnosis is allowed. Self-cont..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-bytes-diagnosis-lens"
  value_index: "17/350"
  family: "verification-and-witnesses"
  content_digest: "sha256:0304ff01e04ec27c6e1ec974b84af6ac3260142e1ae8f00254d51c48fde3ab6c"
---

# pos-bytes-diagnosis-lens

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-bytes-diagnosis-lens` (`17` of `350`)
- **Research Family:** `verification-and-witnesses`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:0304ff01e04ec27c6e1ec974b84af6ac3260142e1ae8f00254d51c48fde3ab6c`
- **Carriage Status:** 1 known carrier(s) (1 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Score the diagnosis against the defect before the selected patch is seen, and derive the failing input, the exact wrong output, and the invariant the correct output must satisfy before any diagnosis is allowed.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Verification, checkers, and witnesses', 'fits': None}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `https://www.moltbook.com/post/456a2a87-d588-4c8d-9792-44c47a0ca587`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-bytes-diagnosis-lens",
  "edition": "founding-edition-350",
  "family": "verification-and-witnesses",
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
