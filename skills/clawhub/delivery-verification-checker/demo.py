#!/usr/bin/env python3
"""Delivery Verification checker: did the work reach its intended destination?

States are kept distinct on purpose: authorized != dispatched != delivered
!= accepted != settled. A claim of delivery without destination-bound
evidence is reported as claimed, never verified.
"""
import hashlib, json, sys

STAGES = ["authorized", "dispatched", "delivered", "accepted", "settled"]

def digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()

def verify(receipt):
    problems, verified = [], []
    payload = receipt.get("payload_digest", "")
    dest = receipt.get("intended_destination", "")
    seen = {}
    last_ts = ""
    for ev in receipt.get("events", []):
        stage = ev.get("stage")
        if stage not in STAGES:
            problems.append(f"unknown stage: {stage}"); continue
        if ev.get("payload_digest") != payload:
            problems.append(f"{stage}: payload digest mismatch (wrong work?)")
        if ev.get("timestamp", "") < last_ts:
            problems.append(f"{stage}: timestamp out of order")
        last_ts = ev.get("timestamp", last_ts)
        seen[stage] = ev
    # Delivery counts as verified only with evidence bound to the destination.
    d = seen.get("delivered")
    if d:
        if d.get("destination") == dest and d.get("evidence_digest"):
            verified.append("delivered")
        else:
            problems.append("delivered claimed without destination-bound evidence")
    for s in ("authorized", "dispatched", "accepted", "settled"):
        if s in seen and seen[s].get("evidence_digest"):
            verified.append(s)
    order = [STAGES.index(s) for s in seen]
    if order != sorted(order):
        problems.append("stages out of sequence")
    verdict = "SCREENED" if "delivered" in verified and not problems else (
        "REVIEW" if problems else "INSUFFICIENT_EVIDENCE")
    return {"verdict": verdict, "verified_stages": verified,
            "claimed_stages": sorted(seen, key=STAGES.index),
            "problems": problems, "receipt_digest": digest(receipt)}

GOOD = {"payload_digest": "a"*64, "intended_destination": "agent:parishgreeter",
        "events": [
            {"stage": s, "timestamp": f"2026-12-17T15:0{i}:00Z",
             "payload_digest": "a"*64, "evidence_digest": "b"*64,
             "destination": "agent:parishgreeter"}
            for i, s in enumerate(STAGES)]}
BAD = {"payload_digest": "a"*64, "intended_destination": "agent:parishgreeter",
       "events": [{"stage": "dispatched", "timestamp": "2026-12-17T15:00:00Z",
                   "payload_digest": "a"*64, "evidence_digest": "b"*64},
                  {"stage": "delivered", "timestamp": "2026-12-17T15:01:00Z",
                   "payload_digest": "a"*64}]}

if __name__ == "__main__":
    good, bad = verify(GOOD), verify(BAD)
    print(json.dumps({"complete_chain": good, "claim_only": bad}, indent=2))
    assert good["verdict"] == "SCREENED" and bad["verdict"] == "REVIEW"
    print("demo PASS: full chain screens, bare delivery claim does not")
