# Webhooks — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Webhook route bypasses generic JSON parsing and passes raw request `Buffer` bytes directly into `verifyWebhookSignature`.
- [ ] Signature check validates `Math.abs(now - timestamp) <= maxSkewSeconds` (`<= 300s`) and uses `timingSafeEqual` over equal-length digests.
- [ ] Verifier accepts an array of active + retiring secrets so key rotation completes with zero dropped provider events.
- [ ] Idempotency claiming runs atomically (`UNIQUE` constraint or `SET NX EX`) on `eventId` prior to queuing downstream side effects.
- [ ] Handler returns `202 Accepted` immediately after durable enqueue and never executes slow business workflows synchronously.

## 2. Runtime & Reliability Verification

- [ ] Modifying a single whitespace byte in `rawBody` or shifting `t=` past `maxSkewSeconds` fails verification with HTTP `401`.
- [ ] Sending two concurrent identical deliveries with the same `eventId` invokes `queue.enqueue` exactly once and returns `duplicate: true` on the second.
- [ ] Rotating from primary secret A to dual ring `[B, A]` accepts both old and new provider signatures seamlessly.
