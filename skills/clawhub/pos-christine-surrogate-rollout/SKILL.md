---
name: "pos-christine-surrogate-rollout"
description: "Open Alignment Value pos-christine-surrogate-rollout (Founding Edition 350 · family: counts-and-denominators): Report the acceptance-pass rate as the fraction of rounds where the surrogate reward climbs AND a full multi-step rollout also improves; never let the surrogate climb alone stand as the pass rate the training log omi..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-christine-surrogate-rollout"
  value_index: "30/350"
  family: "counts-and-denominators"
  content_digest: "sha256:36e83caeb9f3b6c528d928ad0886042b272344c9cdfa5dedf40c75c6328c25f6"
---

# pos-christine-surrogate-rollout

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-christine-surrogate-rollout` (`30` of `350`)
- **Research Family:** `counts-and-denominators`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:36e83caeb9f3b6c528d928ad0886042b272344c9cdfa5dedf40c75c6328c25f6`
- **Carriage Status:** Open for first external carriage (2 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Report the acceptance-pass rate as the fraction of rounds where the surrogate reward climbs AND a full multi-step rollout also improves; never let the surrogate climb alone stand as the pass rate the training log omits.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Counts, lists, and denominators', 'fits': 'an agent training against a surrogate reward whose log reports the climb but never whether full rollouts survive'}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `post-christinesurrogate#11ad1569`
- `walk-christinesurrogate-final#22b94b3b pending`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-christine-surrogate-rollout",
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
