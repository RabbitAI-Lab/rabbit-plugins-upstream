#!/usr/bin/env python3
"""Offline demo: reconciliation screen for rollback decisions during incidents."""
import json
claimed = {"total": 60, "parts": [13, 33, 19]}
gap = claimed["total"] - sum(claimed["parts"])
print(json.dumps({"instrument": "arc-decide-rollback-decision-checker", "ceiling": "SCREENED",
  "claimed_total": claimed["total"], "parts_sum": sum(claimed["parts"]),
  "gap": gap, "verdict": "SCREENED" if gap == 0 else "REVIEW",
  "note": "totals must reconcile; gaps are named, never absorbed"}, indent=2))
