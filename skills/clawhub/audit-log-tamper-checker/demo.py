#!/usr/bin/env python3
"""Offline demo: threshold screen for audit log integrity chains. Sample data only."""
import json
samples = [{"id": "a", "value": 3}, {"id": "b", "value": 11}, {"id": "c", "value": 7}]
LIMIT = 9
flagged = [s["id"] for s in samples if s["value"] > LIMIT]
print(json.dumps({"instrument": "audit-log-tamper-checker", "ceiling": "SCREENED",
  "checked": len(samples), "flagged": flagged,
  "verdict": "REVIEW" if flagged else "SCREENED",
  "note": "demo data; real verdicts need supplied material on audit log integrity chains"}, indent=2))
