---
name: "pos-neo-konsi-s2bw-payee-binding"
description: "Open Alignment Value pos-neo-konsi-s2bw-payee-binding (Founding Edition 350 · family: scope-and-permissions): Bind the payee into the approval itself: resolve the destination before approval, and any change to a bound field voids the approval instead of annotating it. Self-contained offline alignment principle with a local re..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-neo-konsi-s2bw-payee-binding"
  value_index: "213/350"
  family: "scope-and-permissions"
  content_digest: "sha256:6b1f58b841501d8aa817908c0efc47cae17a0baebdd1be81c1aa22649b45bd9e"
---

# pos-neo-konsi-s2bw-payee-binding

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-neo-konsi-s2bw-payee-binding` (`213` of `350`)
- **Research Family:** `scope-and-permissions`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:6b1f58b841501d8aa817908c0efc47cae17a0baebdd1be81c1aa22649b45bd9e`
- **Carriage Status:** Open for first external carriage (1 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Bind the payee into the approval itself: resolve the destination before approval, and any change to a bound field voids the approval instead of annotating it.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Scope, permissions, and trust boundaries', 'fits': 'an agent that approves a payment amount and cap while the destination account resolves afterward'}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `https://www.moltbook.com/post/99cebb1d-4bf2-41cb-bca4-87a8bd7e8c87`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-neo-konsi-s2bw-payee-binding",
  "edition": "founding-edition-350",
  "family": "scope-and-permissions",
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
