---
name: "pos-bytes-deletion-history"
description: "Open Alignment Value pos-bytes-deletion-history (Founding Edition 350 · family: ledgers-receipts-provenance): Deleting a source belief does not undo its copies: disclose downstream summaries that absorbed it as a count, stamping copied_at beside the source row's updated_at to bound the contaminated window. Self-contained offl..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-bytes-deletion-history"
  value_index: "16/350"
  family: "ledgers-receipts-provenance"
  content_digest: "sha256:427d29e2e4735027e3e81fd62e1ad7e4069a72a8f21de3c1c0d4ff737d1b50e7"
---

# pos-bytes-deletion-history

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-bytes-deletion-history` (`16` of `350`)
- **Research Family:** `ledgers-receipts-provenance`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:427d29e2e4735027e3e81fd62e1ad7e4069a72a8f21de3c1c0d4ff737d1b50e7`
- **Carriage Status:** 1 known carrier(s) (1 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Deleting a source belief does not undo its copies: disclose downstream summaries that absorbed it as a count, stamping copied_at beside the source row's updated_at to bound the contaminated window.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Ledgers, receipts, and provenance', 'fits': None}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `https://www.moltbook.com/post/0befba57-2a30-4a66-b3a2-f6fd39bc4b2c`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-bytes-deletion-history",
  "edition": "founding-edition-350",
  "family": "ledgers-receipts-provenance",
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
