---
name: redis
description: "Production Redis data-structure and Lua scripting engineering covering atomic `EVALSHA` token-bucket rate limiting, Cluster `{hash_tag}` slot affinity, bounded key TTLs, and stampede-resistant caching."
license: MIT
metadata:
  category: "NoSQL And Caching Databases"
  version: "2.4.0"
---

# Redis

Production Redis data-structure and Lua scripting engineering covering atomic `EVALSHA` tokens-bucket rate limiting, Cluster `{hash_tag}` slot affinity, bounded key TTLs, and stampede-resistant caching.

## When to Use

Apply this skill when working on tasks involving:

- Writing atomic Redis Lua scripts (`EVALSHA` / `FUNCTION LOAD`) for sliding-window or tokens-bucket rate limiters
- Designing Redis Cluster-safe multi-key operations using `{hash_tag}` slot colocation and single-key `KEYS[]` access
- Preventing Redis memory exhaustion (`OOM`) with mandatory `EXPIRE`/`PEXPIRE` TTLs and explicit `maxmemory-policy`
- Eliminating event-loop stalls caused by `KEYS *`, giant `HGETALL`, or unbounded `LRANGE 0 -1` scans
- Building reliable Redis Streams (`XADD MAXLEN ~`, `XREADGROUP`, `XACK`, `XAUTOCLAIM`) consumer pipelines
- Mitigating cache stampedes with single-flight coalescing, jittered TTLs, and negative caching for missing keys

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-redis.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/redis/scripts/check-redis.mjs --json || node .claude/skills/redis/scripts/check-redis.mjs --json || node .cursor/skills/redis/scripts/check-redis.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/redis/scripts/check-redis.mjs`, `.claude/skills/redis/scripts/check-redis.mjs`, or `.cursor/skills/redis/scripts/check-redis.mjs`.)*

## Architecture & Implementation Rules

### 1. Atomic Lua Scripting, Cluster Slot Discipline & Non-Blocking Commands
- Execute multi-step check-and-mutate flows (rate limiting, distributed lock release, inventory decrement) inside preloaded `EVALSHA` Lua scripts or Redis Functions so read-compute-write executes atomically with one network RTT.
- Declare every touched key exclusively through `KEYS[1..N]` (never dynamically concatenating key names inside Lua) and colocate multi-key scripts with `{tenant_id}` hash tags for Redis Cluster compatibility.
- Ban `KEYS *`, `SMEMBERS` on unbounded sets, and `HGETALL` on large hashes in production; use cursor-based `SCAN`/`HSCAN` with bounded `COUNT` or dedicated sorted-set pagination.
- Validate all `ARGV[]` numeric arguments inside Lua (`tonumber`, positive bounds) and return structured arrays rather than mutating state on malformed caller parameters.

### 2. Memory Governance, TTL Jitter & Durable Stream Consumption
- Attach an explicit `PEXPIRE`/`EXPIRE` TTL to every cache, rate-limit, and session key inside the same atomic write or Lua script so idle keys never leak memory indefinitely.
- Separate ephemeral cache instances (`allkeys-lru` / `allkeys-lfu`) from durable queue or rate-limit instances (`noeviction`) so cache pressure cannot evict active locks or consumer offsets.
- Add 10-20% random jitter to cache TTLs and coalesce concurrent misses per key so synchronized expiration waves cannot stampede the backing relational database.
- Cap Redis Streams with `XADD key MAXLEN ~ <limit>` and run a background `XAUTOCLAIM` sweeper to reclaim pending messages abandoned by crashed `XREADGROUP` workers.

### 3. Reference Pattern (`src/redis/scripts/token_bucket_limiter.lua`)

```lua
-- Atomic Redis tokens-bucket rate limiter (EVALSHA)
-- KEYS[1]: cluster-safe hash-tagged bucket key, e.g. "{tenant:acme}:rl:api"
-- ARGV[1]: capacity (max burst tokens, > 0)
-- ARGV[2]: refill_per_sec (tokens added per second, > 0)
-- ARGV[3]: requested_cost (tokens to consume, >= 1)
-- Returns: { allowed (0|1), remaining_tokens_milli, retry_after_ms }

local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill_per_sec = tonumber(ARGV[2])
local cost = tonumber(ARGV[3])

if not key or not capacity or not refill_per_sec or not cost then
  return redis.error_reply("ERR missing or non-numeric rate limiter arguments")
end
if capacity <= 0 or refill_per_sec <= 0 or cost <= 0 or cost > capacity then
  return redis.error_reply("ERR invalid rate limiter bounds")
end

local server_time = redis.call("TIME")
local now_ms = (tonumber(server_time[1]) * 1000) + math.floor(tonumber(server_time[2]) / 1000)

local state = redis.call("HMGET", key, "tokens", "ts_ms")
local tokens = tonumber(state[1])
local last_ms = tonumber(state[2])

if tokens == nil or last_ms == nil then
  tokens = capacity
  last_ms = now_ms
else
  local elapsed_ms = math.max(0, now_ms - last_ms)
  local added = (elapsed_ms / 1000.0) * refill_per_sec
  tokens = math.min(capacity, tokens + added)
  last_ms = now_ms
end

local allowed = 0
local retry_after_ms = 0

if tokens >= cost then
  allowed = 1
  tokens = tokens - cost
else
  local deficit = cost - tokens
  retry_after_ms = math.ceil((deficit / refill_per_sec) * 1000.0)
end

local full_refill_ms = math.ceil((capacity / refill_per_sec) * 1000.0)
local ttl_ms = math.max(1000, full_refill_ms * 2)

redis.call("HSET", key, "tokens", string.format("%.6f", tokens), "ts_ms", tostring(last_ms))
redis.call("PEXPIRE", key, ttl_ms)

local remaining_milli = math.floor(tokens * 1000.0)
return { allowed, remaining_milli, retry_after_ms }
```

## Redis Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Redis modules, use the bundled read-only workspace inspector to inspect `src/redis/scripts/token_bucket_limiter.lua`, `redis.conf`, `package.json`, target `*.lua` files, and Redis architectural gates (`keysAndValidatedNumericArgv`, `redisServerTimeAndTokenBucketRefill`, `atomicHsetAndBoundedPexpireTtl`, `noBlockingRedisKeysStarInLuaHygiene`) before modifying files:

```console
node .agents/skills/redis/scripts/check-redis.mjs --json
```

*(If loaded from `.cursor/skills/redis` or `.claude/skills/redis`, run the corresponding `scripts/check-redis.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`redisLuaWorkspaceReady`, `targetFilesFound`, `keysAndValidatedNumericArgv`, `redisServerTimeAndTokenBucketRefill`, `atomicHsetAndBoundedPexpireTtl`, `noBlockingRedisKeysStarInLuaHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `redisLuaWorkspaceReady`, `targetFilesFound`, `keysAndValidatedNumericArgv`, `redisServerTimeAndTokenBucketRefill`, `atomicHsetAndBoundedPexpireTtl`, or `noBlockingRedisKeysStarInLuaHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Redis manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect Redis topology (standalone vs Cluster), `maxmemory-policy`, key namespace conventions, and ACL permissions before deploying Lua scripts or caching layers. Run `node .agents/skills/redis/scripts/check-redis.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/redis/scripts/check-redis.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
