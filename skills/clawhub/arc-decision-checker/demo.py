#!/usr/bin/env python3
"""Offline demo: decision-record screen; receipt hash recomputed in the open."""
import hashlib, json
record = {"question": "approve refund?", "options": {"allow": 0.62, "deny": 0.31, "escalate": 0.07},
          "threshold": 0.75, "verdict": "ESCALATE"}
total = round(sum(record["options"].values()), 6)
expected = "ALLOW" if record["options"]["allow"] >= record["threshold"] else "ESCALATE"
digest = hashlib.sha256(json.dumps(record, sort_keys=True).encode()).hexdigest()
print(json.dumps({"instrument": "arc-decision-checker", "ceiling": "SCREENED",
  "probability_sum": total, "verdict": record["verdict"], "policy_expected": expected,
  "record_sha256": digest,
  "screen": "SCREENED" if total == 1.0 and record["verdict"] == expected else "REVIEW",
  "note": "illustrative record; demo hash is not a signed receipt"}, indent=2))
