# Redis — Detailed Architecture Guide (Lua 5.1 (Redis EVALSHA) / Atomic Token-Bucket Limiter, Hash-Tag Slot Safety & TTL Hygiene)

## 1. Atomic Lua Scripting, Cluster Slot Discipline & Non-Blocking Commands

- Execute multi-step check-and-mutate flows (rate limiting, distributed lock release, inventory decrement) inside preloaded `EVALSHA` Lua scripts or Redis Functions so read-compute-write executes atomically with one network RTT.
- Declare every touched key exclusively through `KEYS[1..N]` (never dynamically concatenating key names inside Lua) and colocate multi-key scripts with `{tenant_id}` hash tags for Redis Cluster compatibility.
- Ban `KEYS *`, `SMEMBERS` on unbounded sets, and `HGETALL` on large hashes in production; use cursor-based `SCAN`/`HSCAN` with bounded `COUNT` or dedicated sorted-set pagination.
- Validate all `ARGV[]` numeric arguments inside Lua (`tonumber`, positive bounds) and return structured arrays rather than mutating state on malformed caller parameters.
- Use `redis.call('TIME')` (enabled under Redis 7+ effects replication) or monotonic server-supplied millisecond timestamps consistently so multi-node clock skew cannot cause negative token refills.
- Release distributed locks only after verifying the caller's unique fencing token inside Lua (`if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end`) — never blind `DEL`.
- Keep Lua scripts strictly O(1) or tightly bounded O(k); a slow script blocks Redis's single-threaded command loop for every other client on the shard.

## 2. Memory Governance, TTL Jitter & Durable Stream Consumption

- Attach an explicit `PEXPIRE`/`EXPIRE` TTL to every cache, rate-limit, and session key inside the same atomic write or Lua script so idle keys never leak memory indefinitely.
- Separate ephemeral cache instances (`allkeys-lru` / `allkeys-lfu`) from durable queue or rate-limit instances (`noeviction`) so cache pressure cannot evict active locks or consumer offsets.
- Add 10-20% random jitter to cache TTLs and coalesce concurrent misses per key so synchronized expiration waves cannot stampede the backing relational database.
- Cap Redis Streams with `XADD key MAXLEN ~ <limit>` and run a background `XAUTOCLAIM` sweeper to reclaim pending messages abandoned by crashed `XREADGROUP` workers.
- Pipeline independent read/write commands over persistent multiplexed connections and enable TLS plus Redis ACL least-privilege user rules (`~app:* +@read +@write -@dangerous`).
- Prefer `UNLINK` over `DEL` when removing large collections so memory reclamation runs asynchronously on lazy-free threads without latency spikes.
- Monitor `used_memory_rss / used_memory` fragmentation ratio, `evicted_keys`, `keyspace_misses`, and `SLOWLOG GET` p99 latency in production dashboards.
