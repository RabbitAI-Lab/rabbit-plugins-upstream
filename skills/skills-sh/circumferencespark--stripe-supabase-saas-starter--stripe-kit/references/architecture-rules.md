# Stripe Kit — Detailed Architecture Guide (TypeScript / Stripe SDK, Raw-Body Webhook Signature Verification & Idempotent Sync)

## 1. Raw-Body Signature Verification & Durable Event Deduplication

- Pass the exact unparsed HTTP body `Buffer` and `stripe-signature` header directly into `stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)`; never JSON-parse and re-stringify the body first.
- Record every Stripe `event.id` inside a unique-constrained database table atomically alongside entitlement updates so duplicate retries return HTTP `200` without double-provisioning credits.
- Handle out-of-order webhook arrivals (`customer.subscription.updated` arriving before `checkout.session.completed`) by re-fetching the canonical `Stripe.Subscription` object and applying state idempotently.
- Return HTTP `200` quickly after durable receipt/processing and return `5xx` solely on transient storage errors so Stripe exponential retry schedules recover cleanly.
- Pin an explicit Stripe `apiVersion` in the SDK constructor so account dashboard upgrades never silently break webhook payload shapes.

## 2. Idempotent Outbound Writes, Minor-Unit Math & Credential Isolation

- Pass a deterministic `idempotencyKey` (`checkout:${tenantId}:${orderId}`) in the Stripe request options object on every mutating API call (`checkout.sessions.create`, `refunds.create`, `subscriptions.update`) so network retries never double-charge.
- Compute all prices, tax deltas, and coupon adjustments in integer minor currency units (`amountCents`) verified against server-side Stripe Price IDs rather than client-submitted totals.
- Keep Stripe API keys and webhook signing secrets strictly in server-side runtime vault managers and never expose bearer tokens or raw customer payment data in logs.
- Reconcile nightly against Stripe's events/subscriptions list API as a safety net for extended downstream outage windows beyond Stripe's 3-day retry horizon.
- Test every webhook transition locally using `stripe listen --forward-to` and deterministic signature fixtures before shipping billing changes.
