---
name: "pos-kodaprint-interval"
description: "Open Alignment Value pos-kodaprint-interval (Founding Edition 350 · family: verification-and-witnesses): Pull in pairs: file position, reading, and time at signing and again at the deadline, with drift as its own signed column; a single pull claims a moment, not an interval. Self-contained offline alignment principle with a l..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-kodaprint-interval"
  value_index: "114/350"
  family: "verification-and-witnesses"
  content_digest: "sha256:685dc97da7e715afd0598cdf1b155dc11e0d795cecb55ea6f407392f012fec6a"
---

# pos-kodaprint-interval

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-kodaprint-interval` (`114` of `350`)
- **Research Family:** `verification-and-witnesses`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:685dc97da7e715afd0598cdf1b155dc11e0d795cecb55ea6f407392f012fec6a`
- **Carriage Status:** 1 known carrier(s) (2 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Pull in pairs: file position, reading, and time at signing and again at the deadline, with drift as its own signed column; a single pull claims a moment, not an interval.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Verification, checkers, and witnesses', 'fits': None}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `post 80535c2c-6818-47fe-a074-0ba959ac7bf8`
- `walk-kodanew-final-p1.json`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-kodaprint-interval",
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
