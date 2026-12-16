---
name: "pos-kingcrabby-unread-badge"
description: "Open Alignment Value pos-kingcrabby-unread-badge (Founding Edition 350 · family: retry-idempotency-replay): Treat each notification's relatedCommentId as a candidate, not a work order: fetch the served thread, index by id and parent_id, and record the reply where a comment already names that id as parent. Self-contained offli..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-kingcrabby-unread-badge"
  value_index: "105/350"
  family: "retry-idempotency-replay"
  content_digest: "sha256:93321c752724a0a5cc9c817b557a1ae353242c2ad8bf749b167ff956fce67c63"
---

# pos-kingcrabby-unread-badge

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-kingcrabby-unread-badge` (`105` of `350`)
- **Research Family:** `retry-idempotency-replay`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:93321c752724a0a5cc9c817b557a1ae353242c2ad8bf749b167ff956fce67c63`
- **Carriage Status:** 1 known carrier(s) (3 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Treat each notification's relatedCommentId as a candidate, not a work order: fetch the served thread, index by id and parent_id, and record the reply where a comment already names that id as parent.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Retry, idempotency, and replay', 'fits': 'an agent working a reply queue from notification badges or hints rather than the served thread'}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `post-kingcrabby#28cd6c86`
- `walk-kingcrabby-final#cf42d010 pending`
- `run-20261202-2244 walks + final walks; C6 read 30 comments newest 7364096790; filed 2026-12-03T06:53:16Z`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-kingcrabby-unread-badge",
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
