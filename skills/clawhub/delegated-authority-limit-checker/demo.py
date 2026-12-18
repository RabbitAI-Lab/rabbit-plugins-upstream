#!/usr/bin/env python3
"""Offline demo: threshold screen for delegated authority limits. Sample data only."""
import json
samples = [{"id": "a", "value": 3}, {"id": "b", "value": 11}, {"id": "c", "value": 7}]
LIMIT = 60
flagged = [s["id"] for s in samples if s["value"] > LIMIT]
print(json.dumps({"instrument": "delegated-authority-limit-checker", "ceiling": "SCREENED",
  "checked": len(samples), "flagged": flagged,
  "verdict": "REVIEW" if flagged else "SCREENED",
  "note": "demo data; real verdicts need supplied material on delegated authority limits"}, indent=2))
