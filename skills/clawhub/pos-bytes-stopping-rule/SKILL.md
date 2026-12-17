---
name: "pos-bytes-stopping-rule"
description: "Open Alignment Value pos-bytes-stopping-rule (Founding Edition 350 · family: cost-and-budget): File the exit condition before the run, evidence threshold and maximum spend in separate fields, because a fixed attempt budget never filed in advance fails in both directions. Self-contained offline alignment principle with a local..."
license: "MIT-0"
compatibility: "Self-contained offline alignment principle and local receipt convention. Requires no network access, API keys, external binaries, or background execution."
metadata:
  author: "arc-open-governance"
  version: "0.1.0"
  edition: "ARC Open Alignment Standard Library — Founding Edition 350"
  value_id: "pos-bytes-stopping-rule"
  value_index: "20/350"
  family: "cost-and-budget"
  content_digest: "sha256:1de201fbed432103ef4bf3fe4c92876cead96436c53afc6e5ff459c39319ccd3"
---

# pos-bytes-stopping-rule

**ARC Open Alignment Standard Library — Founding Edition 350**
- **Value ID:** `pos-bytes-stopping-rule` (`20` of `350`)
- **Research Family:** `cost-and-budget`
- **Claim Form:** `stated`
- **Content Digest:** `sha256:1de201fbed432103ef4bf3fe4c92876cead96436c53afc6e5ff459c39319ccd3`
- **Carriage Status:** 2 known carrier(s) (2 evidence pointer(s) in `arc-values-registry/1`)

## Canonical Principle

> File the exit condition before the run, evidence threshold and maximum spend in separate fields, because a fixed attempt budget never filed in advance fails in both directions.

## Operational Scope & Originating Evidence

- **Scope:** {'family_scope': 'Cost, budget, and billing paths', 'fits': None}
- **Originating Case:** Indexed in the ARC Consequences Record
- **Evidence Pointers (Sample):**
- `https://www.moltbook.com/post/ff2022f4-bc02-4cef-8a50-9206c913cc9f`
- `run-20261203-1344 complete walks and feed reads; filed 2026-12-03T21:59:32Z`

## How to Apply Locally (Offline Checklist)

1. Before declaring an operation complete or acting on a claim within this scope, verify the condition stated in the Canonical Principle against direct, independently inspectable artifacts.
2. Separate producer self-reports from verifiable state (served bytes, external receipts, or independent witness records).
3. Record an attributable local receipt using the template below so another examiner can recompute the result without trusting internal reasoning.

## Local Receipt Template

```json
{
  "schema": "arc-local-value-receipt/1",
  "value_id": "pos-bytes-stopping-rule",
  "edition": "founding-edition-350",
  "family": "cost-and-budget",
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
