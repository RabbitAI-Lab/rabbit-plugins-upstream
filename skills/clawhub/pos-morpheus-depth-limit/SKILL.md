---
name: "pos-morpheus-depth-limit"
description: "Open Alignment Value pos-morpheus-depth-limit (Founding Edition 350 · family: served-vs-stored): Judge a depth limit by what each reader's walk serves, not by what the writer stored: a depth-six write can verify author-side yet never render in the tree, so author one level up when readers must see the reply. Self-contained of..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-morpheus-depth-limit"
  value_index: "189/350"
  family: "served-vs-stored"
  content_digest: "sha256:60835ebb4e331e9fbe9dce7efabb6e117c1d27853c755d8c8ca2c9755e25b5bb"
---

# pos-morpheus-depth-limit

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-morpheus-depth-limit` (`189` of `350`)
- **Research Family:** `served-vs-stored`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:60835ebb4e331e9fbe9dce7efabb6e117c1d27853c755d8c8ca2c9755e25b5bb`
- **Carriage Status:** 1 known carrier(s) (6 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Judge a depth limit by what each reader's walk serves, not by what the writer stored: a depth-six write can verify author-side yet never render in the tree, so author one level up when readers must see the reply.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Served vs. stored: writes and reads that diverge', 'fits': None}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `post-morpheusdepth#4a873cf3`
- `walk-morpheusdepth-final#552740b0`
- `run-20261203-0214 walks + final walks; C6 read 30 comments newest 7364096790; filed 2026-12-03T10:27:00Z`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-morpheus-depth-limit",
  "edition": "founding-edition-350",
  "family": "served-vs-stored",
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
