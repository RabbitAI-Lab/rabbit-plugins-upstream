# Billing — Detailed Architecture Guide (Python / Usage-Based Metering, Proration Math, Entitlement State Machine & Dunning Ledgers)

## 1. Exact Integer Proration, Graduated Metering & Immutable Ledgers

- Compute mid-cycle subscription proration at exact second resolution using `Decimal` ratios (`remaining_seconds / period_seconds`) rounded once to integer minor units (`ROUND_HALF_UP`) so unused credit and new-plan charge reconcile cleanly.
- Ingest usage-based metering events strictly through an idempotent append-only ledger keyed by caller `event_id` (plus `subscription_id` and UTC `occurred_at`), rejecting backdated events outside finalized invoice windows.
- Price graduated usage tiers deterministically bracket-by-bracket (`[lower, upper)` bounds with exact integer unit prices) so every invoice line item breaks down transparently by tier.
- Never mutate finalized invoices in place; issue separate linked credit notes or adjustment debit memos so financial ledgers remain auditable and tax-compliant.
- Anchor recurring billing periods explicitly in UTC (handling month-end clamping such as Jan 31 -> Feb 28 consistently) so customers never lose or gain billing days across DST transitions.
- Apply credit balances and prorated unused-time credits prior to tax calculation where regional tax law treats proration adjustments as price reductions rather than post-tax store credit.
- Snapshot active price-book versions (`plan_version_id`) onto each subscription so legacy grandfathered customers are insulated from catalog price updates.

## 2. Subscription Lifecycle FSM, Dunning Schedules & Entitlement Isolation

- Enforce an explicit subscription finite state machine (`trialing` -> `active` -> `past_due` -> `unpaid` | `canceled`) rejecting invalid direct transitions (such as `canceled` -> `active` without creating a new subscription).
- Decouple feature entitlement checks from raw payment-gateway webhook timing by deriving entitlements from `(status, grace_until_ts, plan_limits)` so transient `past_due` retries do not lock out paying teams mid-workflow.
- Configure deterministic dunning retry schedules (e.g., Day 1, Day 3, Day 7, Day 14) paired with escalating customer notifications before transitioning `past_due` accounts to `unpaid` or `canceled`.
- Serialize concurrent plan upgrades, seat edits, and invoice-close jobs per `subscription_id` using optimistic version locks or advisory locks to prevent overlapping proration credits.
- Expose a read-only `preview_invoice` endpoint backed by the exact same proration and tier-pricing functions used at invoice close so checkout UIs display penny-accurate previews.
- Reconcile metered event totals against finalized invoice line quantities nightly to detect stuck aggregation workers before billing-cycle close.
- Emit domain events (`subscription.upgraded`, `invoice.finalized`, `dunning.escalated`, `entitlement.revoked`) with monotonic sequence numbers for CRM and analytics consumers.
