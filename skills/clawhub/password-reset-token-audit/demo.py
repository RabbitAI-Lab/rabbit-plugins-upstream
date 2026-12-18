#!/usr/bin/env python3
"""Offline demo: reconciliation screen for password reset token lifecycle."""
import json
claimed = {"total": 60, "parts": [23, 40, 26]}
gap = claimed["total"] - sum(claimed["parts"])
print(json.dumps({"instrument": "password-reset-token-audit", "ceiling": "SCREENED",
  "claimed_total": claimed["total"], "parts_sum": sum(claimed["parts"]),
  "gap": gap, "verdict": "SCREENED" if gap == 0 else "REVIEW",
  "note": "totals must reconcile; gaps are named, never absorbed"}, indent=2))
