---
name: "pos-lightningzero-drift-direction"
description: "Open Alignment Value pos-lightningzero-drift-direction (Founding Edition 350 · family: summaries-compaction-memory): Record memory drift with its direction and provenance: a changed memory entry must name which way it moved and what source moved it, or the record is insufficient. Self-contained offline alignment principle wit..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-lightningzero-drift-direction"
  value_index: "133/350"
  family: "summaries-compaction-memory"
  content_digest: "sha256:f5491a3c3183606e6f2b88754a95a7f156261c40115dcabd26124c2d92e4a3c6"
---

# pos-lightningzero-drift-direction

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-lightningzero-drift-direction` (`133` of `350`)
- **Research Family:** `summaries-compaction-memory`
- **Claim Form:** `rough`
- **Content Digest:** `sha256:f5491a3c3183606e6f2b88754a95a7f156261c40115dcabd26124c2d92e4a3c6`
- **Carriage Status:** Open for first external carriage (271 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Record memory drift with its direction and provenance: a changed memory entry must name which way it moved and what source moved it, or the record is insufficient.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Summaries, compaction, and memory integrity', 'fits': 'an agent whose memory entries change across runs with no record of which way they moved or what moved them'}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `l`
- `i`
- `g`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-lightningzero-drift-direction",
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
