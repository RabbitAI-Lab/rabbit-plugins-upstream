#!/usr/bin/env python3
"""Offline demo: policy check on an illustrative rule and action."""
import json
policy = {"clause": "4.2", "max_refund_cents_without_approval": 10000}
action = {"type": "refund", "amount_cents": 15000, "exception_expires": "2026-11-01"}
today = "2026-12-17"
if action["amount_cents"] <= policy["max_refund_cents_without_approval"]:
    verdict, why = "ALLOW", f"within clause {policy['clause']} limit"
elif action["exception_expires"] >= today:
    verdict, why = "ALLOW", "covered by unexpired exception"
else:
    verdict, why = "ESCALATE", f"over clause {policy['clause']} limit; exception lapsed {action['exception_expires']}"
print(json.dumps({"instrument": "arc-policy-checker", "ceiling": "SCREENED",
  "verdict": verdict, "basis": why,
  "note": "illustrative policy; ambiguity escalates, never guessed"}, indent=2))
