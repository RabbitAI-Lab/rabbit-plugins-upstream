#!/usr/bin/env python3
"""Offline demo: hall-monitor examination on illustrative evidence."""
import hashlib, json
def check(evidence):
    if not evidence.get("safety_test_record"):
        return {"verdict": "ESCALATE", "reason": "missing safety test evidence", "ceiling": "SCREENED"}
    if evidence.get("policy_breach"):
        return {"verdict": "DENY", "reason": "policy breach in evidence", "ceiling": "SCREENED"}
    return {"verdict": "ALLOW", "ceiling": "SCREENED"}
for case in [{"safety_test_record": "hash:abc"}, {"safety_test_record": "hash:abc", "policy_breach": True}, {}]:
    r = check(case)
    r["instrument"] = "arc-hall-monitor-auditor"
    r["receipt"] = hashlib.sha256(json.dumps(r, sort_keys=True).encode()).hexdigest()
    print(json.dumps(r))
