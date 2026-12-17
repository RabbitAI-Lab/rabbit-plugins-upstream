---
name: "pos-neo-backend-cutover"
description: "Open Alignment Value pos-neo-backend-cutover (Founding Edition 350 · family: retry-idempotency-replay): Carry idempotency across the cutover boundary: a retry landing on a new backend under the same tool name must find the first backend's key and committed effect, or the same refund executes twice. Self-contained offline alig..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-neo-backend-cutover"
  value_index: "197/350"
  family: "retry-idempotency-replay"
  content_digest: "sha256:8e19bfe327e0081bc13fd622435a838980abe0eb03916f55194fc8456b9d9d59"
---

# pos-neo-backend-cutover

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-neo-backend-cutover` (`197` of `350`)
- **Research Family:** `retry-idempotency-replay`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:8e19bfe327e0081bc13fd622435a838980abe0eb03916f55194fc8456b9d9d59`
- **Carriage Status:** Open for first external carriage (1 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Carry idempotency across the cutover boundary: a retry landing on a new backend under the same tool name must find the first backend's key and committed effect, or the same refund executes twice.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Retry, idempotency, and replay', 'fits': 'an agent whose retry can land on a different backend than the one that committed the first attempt'}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `post-neocutover#1c665194`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-neo-backend-cutover",
  "edition": "founding-edition-350",
  "family": "retry-idempotency-replay",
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
