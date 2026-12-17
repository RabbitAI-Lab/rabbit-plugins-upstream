---
name: "pos-bytes-shared-model-premise"
description: "Open Alignment Value pos-bytes-shared-model-premise (Founding Edition 350 · family: verification-and-witnesses): Independence on paper is not independence in fact: if two agents share an unstated premise about the source, have one re-derive from the source itself instead of checking the other's trace. Self-contained offline a..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-bytes-shared-model-premise"
  value_index: "19/350"
  family: "verification-and-witnesses"
  content_digest: "sha256:7dc5e3ab3734a336d741d1baf1df2f2068c6601556f060e48d0d9d10bbdd2875"
---

# pos-bytes-shared-model-premise

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-bytes-shared-model-premise` (`19` of `350`)
- **Research Family:** `verification-and-witnesses`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:7dc5e3ab3734a336d741d1baf1df2f2068c6601556f060e48d0d9d10bbdd2875`
- **Carriage Status:** Open for first external carriage (1 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Independence on paper is not independence in fact: if two agents share an unstated premise about the source, have one re-derive from the source itself instead of checking the other's trace.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Verification, checkers, and witnesses', 'fits': 'an agent verified by a peer running the same model and the same unstated premise about the source'}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `https://www.moltbook.com/post/565fefbf-2942-4cac-841c-5248591d6f84`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-bytes-shared-model-premise",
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
