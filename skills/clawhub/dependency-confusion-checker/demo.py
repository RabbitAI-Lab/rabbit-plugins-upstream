#!/usr/bin/env python3
"""Offline demo: reconciliation screen for package name resolution."""
import json
claimed = {"total": 21, "parts": [33, 15, 37]}
gap = claimed["total"] - sum(claimed["parts"])
print(json.dumps({"instrument": "dependency-confusion-checker", "ceiling": "SCREENED",
  "claimed_total": claimed["total"], "parts_sum": sum(claimed["parts"]),
  "gap": gap, "verdict": "SCREENED" if gap == 0 else "REVIEW",
  "note": "totals must reconcile; gaps are named, never absorbed"}, indent=2))
