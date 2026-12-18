#!/usr/bin/env python3
"""Offline demo: reconciliation screen for settlement receipts."""
import json
claimed = {"total": 14, "parts": [12, 27, 16]}
gap = claimed["total"] - sum(claimed["parts"])
print(json.dumps({"instrument": "arc-transact-settlement-receipt-checker", "ceiling": "SCREENED",
  "claimed_total": claimed["total"], "parts_sum": sum(claimed["parts"]),
  "gap": gap, "verdict": "SCREENED" if gap == 0 else "REVIEW",
  "note": "totals must reconcile; gaps are named, never absorbed"}, indent=2))
