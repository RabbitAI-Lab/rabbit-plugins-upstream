#!/usr/bin/env python3
"""Offline demo: completeness screen for consequential decision receipts."""
import json
required = ["owner", "timestamp", "evidence", "decision"]
present = {"owner": True, "timestamp": True, "evidence": False, "decision": True}
missing = [f for f in required if not present.get(f)]
print(json.dumps({"instrument": "arc-decide-decision-receipt-checker", "ceiling": "SCREENED",
  "missing": missing,
  "verdict": "INSUFFICIENT_EVIDENCE" if missing else "SCREENED",
  "note": "missing evidence is a finding, not a pass"}, indent=2))
