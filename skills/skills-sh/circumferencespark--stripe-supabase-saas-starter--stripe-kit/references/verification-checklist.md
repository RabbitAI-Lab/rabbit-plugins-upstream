# Stripe Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Webhook endpoint passes raw unparsed `Buffer` bytes directly into `stripe.webhooks.constructEvent` with `stripe-signature` verification.
- [ ] Every Stripe `event.id` claims a unique durable ledger key before mutating entitlements and re-fetches authoritative subscription state.
- [ ] All mutating outbound Stripe API calls pass deterministic `idempotencyKey` options and read secrets solely from server env.

## 2. Runtime & Reliability Verification

- [ ] Tampered webhook body or missing `stripe-signature` header returns HTTP `400` without touching `BillingLedger`.
- [ ] Replaying the exact signed webhook event twice returns `deduplicated: true` on delivery #2 with zero duplicate entitlement writes.
- [ ] Out-of-order subscription event simulation converges to the authoritative `stripe.subscriptions.retrieve` status.
