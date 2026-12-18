#!/usr/bin/env python3
"""Offline demo: reconciliation screen for payment authorization records."""
import json
claimed = {"total": 45, "parts": [15, 40, 20]}
gap = claimed["total"] - sum(claimed["parts"])
print(json.dumps({"instrument": "arc-transact-payment-authorization-checker", "ceiling": "SCREENED",
  "claimed_total": claimed["total"], "parts_sum": sum(claimed["parts"]),
  "gap": gap, "verdict": "SCREENED" if gap == 0 else "REVIEW",
  "note": "totals must reconcile; gaps are named, never absorbed"}, indent=2))
