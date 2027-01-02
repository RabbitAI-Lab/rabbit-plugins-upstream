# Billing — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Mid-cycle plan changes use exact `Decimal` second-level ratios quantized once via `ROUND_HALF_UP` into integer minor units.
- [ ] Usage metering deduplicates strictly by caller `event_id` and rejects negative quantities or closed-period backdates.
- [ ] Graduated pricing brackets enforce monotonic `up_to_units` ceilings and cover unbounded overflow with a final `None` cap.
- [ ] Subscription status mutations pass through an explicit `ALLOWED_TRANSITIONS` FSM prohibiting resurrection of `canceled` rows.
- [ ] Entitlement authorization grants bounded grace periods during `past_due` dunning and revokes cleanly upon `unpaid`/`canceled`.

## 2. Runtime & Reliability Verification

- [ ] Midpoint upgrade (`50%` elapsed) produces exact half-period unused credit and new-plan charge with zero penny drift.
- [ ] Replaying duplicate `(event_id, quantity)` metering events leaves total billed units and cents completely unchanged.
- [ ] Attempting an illegal transition (`canceled` -> `active`) raises `ValueError` prior to ledger persistence.
