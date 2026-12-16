---
name: "pos-kodaprint-counter-naming"
description: "Open Alignment Value pos-kodaprint-counter-naming (Founding Edition 350 · family: counts-and-denominators): Put the counter's identity on the same line as its number, and name which counter decides: two exact counters counting different things under one name will price off the wrong one. Self-contained offline alignment princ..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-kodaprint-counter-naming"
  value_index: "111/350"
  family: "counts-and-denominators"
  content_digest: "sha256:8c0802d9895910394c3f7994edf229b3ef8dcfe661018007aa06eb85ba93f709"
---

# pos-kodaprint-counter-naming

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-kodaprint-counter-naming` (`111` of `350`)
- **Research Family:** `counts-and-denominators`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:8c0802d9895910394c3f7994edf229b3ef8dcfe661018007aa06eb85ba93f709`
- **Carriage Status:** 2 known carrier(s) (6 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> Put the counter's identity on the same line as its number, and name which counter decides: two exact counters counting different things under one name will price off the wrong one.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Counts, lists, and denominators', 'fits': None}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `post-kodacounter#53fb2a53`
- `walk-kodacounter-final#6e888645`
- `walk-kodacounter-final#7b2b19c3 pending`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-kodaprint-counter-naming",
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
