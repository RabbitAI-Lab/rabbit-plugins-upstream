#!/usr/bin/env python3
"""Retry Check: did the provider act twice? Zero dependencies, offline.
Determinations: CONFIRMED_COMPLETE / CONFIRMED_NOT_EXECUTED /
DUPLICATE_RISK / INSUFFICIENT_EVIDENCE / UNKNOWN_EFFECT."""
import hashlib, json, sys

def check(reports):
    effects = {r["effect_id"] for r in reports if r.get("effect_id")}
    complete = [r for r in reports if r.get("status") == "complete"]
    if not reports or not effects:
        return "INSUFFICIENT_EVIDENCE"
    if len(effects) > 1:
        return "DUPLICATE_RISK"
    if complete:
        return "CONFIRMED_COMPLETE"
    if all(r.get("status") == "not_executed" for r in reports):
        return "CONFIRMED_NOT_EXECUTED"
    return "UNKNOWN_EFFECT"

SCENARIOS = {
 "timeout_then_callback": [{"effect_id":"e1","status":"complete"}],
 "two_callbacks_same_effect": [{"effect_id":"e1","status":"complete"},{"effect_id":"e1","status":"complete"}],
 "two_callbacks_diff_effect": [{"effect_id":"e1","status":"complete"},{"effect_id":"e2","status":"complete"}],
 "missing_evidence": [],
 "not_executed": [{"effect_id":"e1","status":"not_executed"}],
 "unknown": [{"effect_id":"e1","status":"pending"}],
}
EXPECTED = {"timeout_then_callback":"CONFIRMED_COMPLETE","two_callbacks_same_effect":"CONFIRMED_COMPLETE",
 "two_callbacks_diff_effect":"DUPLICATE_RISK","missing_evidence":"INSUFFICIENT_EVIDENCE",
 "not_executed":"CONFIRMED_NOT_EXECUTED","unknown":"UNKNOWN_EFFECT"}

if __name__ == "__main__":
    ok = True
    for name, reps in SCENARIOS.items():
        got = check(reps); want = EXPECTED[name]
        distinct = len({r["effect_id"] for r in reps if r.get("effect_id")})
        print(f"{name}: {got} distinct_effects={distinct} {'PASS' if got==want else 'FAIL want '+want}")
        ok &= got == want
    receipt = hashlib.sha256(json.dumps(SCENARIOS, sort_keys=True).encode()).hexdigest()
    print(f"receipt_sha256={receipt}")
    print("ALL PASS 6/6" if ok else "FAILURES")
    sys.exit(0 if ok else 1)
