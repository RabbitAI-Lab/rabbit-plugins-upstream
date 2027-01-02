# Redis — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every Lua script receives all accessed keys via `KEYS[]` and uses `{hash_tag}` formatting for multi-key Cluster slot affinity.
- [ ] Every created cache, session, and rate-limiter key sets an explicit bounded `PEXPIRE`/`EXPIRE` TTL atomically.
- [ ] Production code contains zero `KEYS *` or unbounded `SMEMBERS`/`HGETALL`/`LRANGE 0 -1` calls.
- [ ] Durable workloads (rate limiters, locks, Streams) run on a `noeviction` Redis instance separate from `allkeys-lru` caches.
- [ ] Redis ACLs restrict application credentials to explicit key prefixes and disallow `@dangerous` admin commands.

## 2. Runtime & Reliability Verification

- [ ] Concurrent burst test against `token_bucket_limiter.lua` allows exactly `capacity` requests, denies excess with accurate `retry_after_ms`, and refills deterministically.
- [ ] `PTTL` inspection confirms idle rate-limiter keys expire cleanly after `2 * full_refill_ms` with zero orphaned hash keys.
- [ ] `SLOWLOG GET` under peak load shows zero commands exceeding the latency budget and zero script errors.
