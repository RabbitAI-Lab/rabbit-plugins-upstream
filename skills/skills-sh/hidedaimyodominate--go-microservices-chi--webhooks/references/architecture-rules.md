# Webhooks — Detailed Architecture Guide (TypeScript / Raw-Body HMAC-SHA256 Signatures, Replay Windows & Idempotent Deduplication)

## 1. Raw-Body HMAC Verification, Replay Windows & Dual-Secret Rotation

- Compute HMAC-SHA256 strictly over the exact raw request body `Buffer` concatenated with the signed timestamp (`${t}.${rawBody}`); never verify against re-serialized `JSON.stringify(req.body)`.
- Compare computed and supplied hex digests using `crypto.timingSafeEqual` only after validating identical byte lengths so timing oracles and `RangeError` crashes cannot occur.
- Reject any delivery whose signed Unix timestamp deviates from server UTC time by more than a tight replay window (e.g., `300s`) to neutralize captured-request replay attacks.
- Accept an ordered list of active and retiring signing secrets (`secrets: readonly string[]`) so signing keys rotate cleanly without dropping legitimate in-flight webhooks.
- Parse signature headers strictly (`t=<digits>,v1=<64-hex>`) and support multiple `v1=` entries in one header for providers that dual-sign during key rollovers.
- Enforce a tight raw body size cap (e.g., 256 KB) at the webhook ingress route before buffering bytes into memory.
- Return `401 Unauthorized` on bad signatures/expired timestamps without echoing expected digests or which secret failed.

## 2. Atomic Idempotent Deduplication, Fast 2xx Ack & Safe Outbound Delivery

- Claim `event_id` atomically in a unique-indexed database table or Redis `SET NX EX` before enqueuing work so concurrent duplicate deliveries execute at most once.
- Acknowledge verified webhooks with `200`/`202` immediately after durable enqueue (< 250 ms) rather than executing slow downstream API calls or heavy SQL transactions inline.
- Treat out-of-order event delivery as normal: key state transitions by monotonic entity version or event timestamp rather than assuming FIFO arrival order.
- For outbound webhook dispatchers, block private/link-local DNS targets (SSRF defense), apply strict connect/read timeouts, and isolate failing tenant endpoints via per-endpoint circuit breakers.
- Persist raw verified event payloads alongside delivery headers and processing status in an inbox table so failed handlers can replay deterministically after bug fixes.
- Release or mark failed dedup keys appropriately when enqueue itself throws so upstream provider retries can recover from transient queue outages.
- Emit per-provider signature-failure, replay-rejection, duplicate-hit, and enqueue-latency metrics to detect broken secret rotations within seconds.
