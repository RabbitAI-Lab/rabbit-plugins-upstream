#!/usr/bin/env python3
"""Offline demo: payment-verification reconciliation on illustrative records."""
import json
authorized = 5000  # cents
captures = [{"id": "ch_1", "amount": 5000}, {"id": "ch_2", "amount": 5000}]
settled = 5000
captured = sum(c["amount"] for c in captures)
findings = []
if captured != authorized:
    findings.append(f"captured {captured} != authorized {authorized} (cents)")
if settled != captured:
    findings.append(f"settled {settled} != captured {captured} (cents)")
print(json.dumps({"instrument": "arc-payment-verification-checker", "ceiling": "SCREENED",
  "authorized_cents": authorized, "captured_cents": captured, "settled_cents": settled,
  "findings": findings, "verdict": "REVIEW" if findings else "SCREENED",
  "note": "illustrative records; gaps named, never absorbed"}, indent=2))
