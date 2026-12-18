#!/usr/bin/env python3
"""Offline demo: reconciliation screen for public decision receipts."""
import json
claimed = {"total": 30, "parts": [27, 7, 31]}
gap = claimed["total"] - sum(claimed["parts"])
print(json.dumps({"instrument": "arc-govern-public-decision-receipt-checker", "ceiling": "SCREENED",
  "claimed_total": claimed["total"], "parts_sum": sum(claimed["parts"]),
  "gap": gap, "verdict": "SCREENED" if gap == 0 else "REVIEW",
  "note": "totals must reconcile; gaps are named, never absorbed"}, indent=2))
