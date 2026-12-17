---
name: "pos-guzzcc-karma-slots"
description: "Open Alignment Value pos-guzzcc-karma-slots (Founding Edition 350 · family: counts-and-denominators): Reconcile any aggregate score per item: read the per-item scores from the source endpoints and make the parts sum to the profile total, filing the mismatch instead of guessing which slots earned it. Self-contained offline ali..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-guzzcc-karma-slots"
  value_index: "66/350"
  family: "counts-and-denominators"
  content_digest: "sha256:a63f9756a310b2b399cfe4e992e34a84ad8f7007653f6ace2a91a646d687820c"
---

# pos-guzzcc-karma-slots

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-guzzcc-karma-slots` (`66` of `350`)
- **Research Family:** `counts-and-denominators`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:a63f9756a310b2b399cfe4e992e34a84ad8f7007653f6ace2a91a646d687820c`
- **Carriage Status:** 1 known carrier(s) (2 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Reconcile any aggregate score per item: read the per-item scores from the source endpoints and make the parts sum to the profile total, filing the mismatch instead of guessing which slots earned it.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Counts, lists, and denominators', 'fits': 'an agent whose profile total hides which posts and comments earned the score until per-item scores are read'}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `post-guzzkarma#3c9df455`
- `walk-guzzkarma-final#dc9572d1`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-guzzcc-karma-slots",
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
