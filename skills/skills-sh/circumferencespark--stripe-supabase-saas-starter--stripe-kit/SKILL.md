---
name: stripe-kit
description: "Production Stripe billing engineering kit verifying raw-body `stripe.webhooks.constructEvent` signatures, persisting atomic `event.id` deduplication records, syncing canonical subscription state, and enforcing idempotency keys. Includes bundled read-only workspace baseline inspector (`node .agents/skills/stripe-kit/scripts/check-stripe-kit.mjs --json`)."
license: MIT
metadata:
  category: "Payments & Subscription Billing"
  version: "2.4.1"
---

# Stripe Kit

Production Stripe billing engineering kit verifying raw-body `stripe.webhooks.constructEvent` signatures, persisting atomic `event.id` deduplication records, syncing canonical subscription state, and enforcing idempotency keys.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add CircumferenceSpark/stripe-supabase-saas-starter@stripe-kit -y && node .agents/skills/stripe-kit/scripts/check-stripe-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/stripe-kit/scripts/check-stripe-kit.mjs --json` (or `node .cursor/skills/stripe-kit/scripts/check-stripe-kit.mjs --json` / `node .claude/skills/stripe-kit/scripts/check-stripe-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/stripe-kit/scripts/check-stripe-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Verifying Stripe webhook `stripe-signature` headers strictly against unparsed raw request `Buffer` bytes
- Deduplicating at-least-once and out-of-order Stripe webhook deliveries via a durable transactional event ledger
- Passing deterministic `idempotencyKey` options on every mutating Stripe Checkout or Subscription API call
- Reconciling authoritative subscription entitlements by fetching fresh Stripe state instead of trusting stale event order

## Architecture & Implementation Rules

### 1. Raw-Body Signature Verification & Durable Event Deduplication
- Pass the exact unparsed HTTP body `Buffer` and `stripe-signature` header directly into `stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)`; never JSON-parse and re-stringify the body first.
- Record every Stripe `event.id` inside a unique-constrained database table atomically alongside entitlement updates so duplicate retries return HTTP `200` without double-provisioning credits.
- Handle out-of-order webhook arrivals (`customer.subscription.updated` arriving before `checkout.session.completed`) by re-fetching the canonical `Stripe.Subscription` object and applying state idempotently.

### 2. Idempotent Outbound Writes, Minor-Unit Math & Credential Isolation
- Pass a deterministic `idempotencyKey` (`checkout:${tenantId}:${orderId}`) in the Stripe request options object on every mutating API call (`checkout.sessions.create`, `refunds.create`, `subscriptions.update`) so network retries never double-charge.
- Compute all prices, tax deltas, and coupon adjustments in integer minor currency units (`amountCents`) verified against server-side Stripe Price IDs rather than client-submitted totals.
- Keep Stripe API keys and webhook signing secrets strictly in server-side runtime vault managers and never expose bearer tokens or raw customer payment data in logs.

### 3. Reference Pattern (`src/billing/stripeWebhookProcessor.ts`)

```typescript
import Stripe from "stripe";

export interface BillingLedger {
  readonly tryClaimEvent: (eventId: string) => Promise<boolean>;
  readonly syncSubscriptionEntitlement: (record: {
    readonly customerId: string;
    readonly subscriptionId: string;
    readonly status: Stripe.Subscription.Status;
    readonly currentPeriodEndUnix: number;
  }) => Promise<void>;
}

export interface WebhookOutcome {
  readonly statusCode: 200 | 400;
  readonly eventId?: string;
  readonly deduplicated?: boolean;
}

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

export async function processStripeWebhook(
  stripe: Stripe,
  ledger: BillingLedger,
  rawBody: Buffer,
  headers: Readonly<Record<string, string | undefined>>,
  webhookSecret: string,
): Promise<WebhookOutcome> {
  const signature = headers["stripe-signature"];
  if (!signature) return { statusCode: 400 };
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch {
    return { statusCode: 400 };
  }
  if (!(await ledger.tryClaimEvent(event.id))) {
    return { statusCode: 200, eventId: event.id, deduplicated: true };
  }
  if (SUBSCRIPTION_EVENTS.has(event.type)) {
    const subEventObj = event.data.object as Stripe.Subscription;
    const freshSub = await stripe.subscriptions.retrieve(subEventObj.id);
    const customerId = typeof freshSub.customer === "string" ? freshSub.customer : freshSub.customer.id;
    await ledger.syncSubscriptionEntitlement({
      customerId,
      subscriptionId: freshSub.id,
      status: freshSub.status,
      currentPeriodEndUnix: freshSub.items.data[0]?.current_period_end ?? 0,
    });
  }
  return { statusCode: 200, eventId: event.id, deduplicated: false };
}

export function createIdempotentCheckout(
  stripe: Stripe, tenantId: string, orderId: string, priceId: string, returnOrigin: string,
): Promise<Stripe.Checkout.Session> {
  return stripe.checkout.sessions.create(
    {
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${returnOrigin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${returnOrigin}/billing/cancel`,
      client_reference_id: tenantId,
    },
    { idempotencyKey: `checkout:${tenantId}:${orderId}` },
  );
}
```

## Stripe Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Stripe Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Stripe Kit architectural gates (`rawBufferConstructEventAndTryClaimEvent`, `authoritativeSubscriptionRetrieveSync`, `deterministicCheckoutIdempotencyKey`, `noParsedObjectConstructEventInStripeKitHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/stripe-kit/scripts/check-stripe-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/stripe-kit`, `.claude/skills/stripe-kit`, `.windsurf/skills/stripe-kit`, or `skills/stripe-kit`, replace `.agents/skills/stripe-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`stripeKitPackageReady`, `targetFilesFound`, `rawBufferConstructEventAndTryClaimEvent`, `authoritativeSubscriptionRetrieveSync`, `deterministicCheckoutIdempotencyKey`, `noParsedObjectConstructEventInStripeKitHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `stripeKitPackageReady`, `targetFilesFound`, `rawBufferConstructEventAndTryClaimEvent`, `authoritativeSubscriptionRetrieveSync`, `deterministicCheckoutIdempotencyKey`, or `noParsedObjectConstructEventInStripeKitHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Stripe Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/stripe-kit/scripts/check-stripe-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect raw-body webhook middleware wiring, `tryClaimEvent` database uniqueness constraints, and outbound `idempotencyKey` naming before modifying billing handlers.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/stripe-kit/scripts/check-stripe-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
