#!/usr/bin/env python3
"""Offline demo: threshold screen for periodic access reviews. Sample data only."""
import json
samples = [{"id": "a", "value": 3}, {"id": "b", "value": 11}, {"id": "c", "value": 7}]
LIMIT = 30
flagged = [s["id"] for s in samples if s["value"] > LIMIT]
print(json.dumps({"instrument": "access-review-evidence-checker", "ceiling": "SCREENED",
  "checked": len(samples), "flagged": flagged,
  "verdict": "REVIEW" if flagged else "SCREENED",
  "note": "demo data; real verdicts need supplied material on periodic access reviews"}, indent=2))
