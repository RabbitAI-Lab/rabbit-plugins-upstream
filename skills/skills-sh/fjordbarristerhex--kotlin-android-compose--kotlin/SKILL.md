---
name: kotlin
description: "Production Kotlin 2 engineering covering structured concurrency, cooperative cancellation preservation, sealed typed error hierarchies, and backpressured `Flow` streaming pipelines."
license: MIT
metadata:
  category: "Multiplatform & JVM Languages"
  version: "2.4.0"
---

# Kotlin

Production Kotlin 2 engineering covering structured concurrency, cooperative cancellation preservation, sealed typed error hierarchies, and backpressured `Flow` streaming pipelines.

## When to Use

Apply this skill when working on tasks involving:

- Building concurrent Kotlin coroutine pipelines with bounded fan-out, timeouts, and cancellation safety
- Eliminating swallowed `CancellationException` bugs in `runCatching` or generic `catch (Throwable)` blocks
- Designing Kotlin Multiplatform or JVM domain layers with exhaustive `sealed interface` results and value classes
- Managing producer-consumer backpressure across Kotlin `Flow` using `buffer`, `conflate`, and `flatMapMerge`

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-kotlin.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/kotlin/scripts/check-kotlin.mjs --json || node .claude/skills/kotlin/scripts/check-kotlin.mjs --json || node .cursor/skills/kotlin/scripts/check-kotlin.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/kotlin/scripts/check-kotlin.mjs`, `.claude/skills/kotlin/scripts/check-kotlin.mjs`, or `.cursor/skills/kotlin/scripts/check-kotlin.mjs`.)*

## Architecture & Implementation Rules

### 1. Structured Concurrency & CancellationException Integrity
- Never launch work on `GlobalScope`; inject an explicit `CoroutineDispatcher` and bind lifecycles to structured `coroutineScope` or `supervisorScope` blocks so failures propagate predictably.
- Always rethrow `CancellationException` inside `catch` blocks (or avoid swallowing it with bare `runCatching`) so parent coroutine cancellation terminates sibling jobs immediately.
- Enforce bounded parallelism using `kotlinx.coroutines.sync.Semaphore(permits)` or `flatMapMerge(concurrency = n)` paired with `withTimeout` per upstream call.

### 2. Sealed Algebraic Outcomes & Explicit Backpressure
- Represent recoverable domain outcomes with `sealed interface` hierarchies (`Success`, `RateLimited`, `Failed`) instead of throwing control-flow exceptions across suspend boundaries.
- Use `@JvmInline value class` wrappers for IDs, currencies, and opaque tokens to prevent positional argument swaps at zero runtime allocation cost.
- Choose explicit `Flow` backpressure operators (`buffer(capacity)`, `conflate()`, `collectLatest`) matched to consumer speed so fast telemetry producers never OOM slow sinks.

### 3. Reference Pattern (`src/main/kotlin/dev/mobilekit/coroutines/RateLimitedPipeline.kt`)

```kotlin
package dev.mobilekit.coroutines

import kotlinx.coroutines.*
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit

@JvmInline
value class JobId(val raw: String)

sealed interface JobOutcome {
    data class Completed(val id: JobId, val bytes: Int) : JobOutcome
    data class TimedOut(val id: JobId, val timeoutMs: Long) : JobOutcome
    data class Failed(val id: JobId, val reason: String) : JobOutcome
}

class RateLimitedPipeline(
    maxConcurrent: Int,
    private val perItemTimeoutMs: Long,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
    private val execute: suspend (JobId) -> Int,
) {
    private val permits = Semaphore(maxConcurrent.coerceAtLeast(1))

    suspend fun runOne(id: JobId): JobOutcome = permits.withPermit {
        try {
            val size = withTimeout(perItemTimeoutMs) {
                withContext(ioDispatcher) { execute(id) }
            }
            JobOutcome.Completed(id, size)
        } catch (ce: CancellationException) {
            if (ce is TimeoutCancellationException) {
                JobOutcome.TimedOut(id, perItemTimeoutMs)
            } else {
                throw ce
            }
        } catch (err: Exception) {
            JobOutcome.Failed(id, err.message ?: err::class.simpleName.orEmpty())
        }
    }

    fun streamBatch(ids: Flow<JobId>): Flow<JobOutcome> = channelFlow {
        supervisorScope {
            ids.buffer(Channel.BUFFERED).collect { id ->
                launch { send(runOne(id)) }
            }
        }
    }
}
```

## Kotlin Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Kotlin modules, use the bundled read-only workspace inspector to inspect `build.gradle.kts`, `settings.gradle.kts`, `gradle/libs.versions.toml`, target `*.kt` files, and Kotlin architectural gates (`valueClassAndSealedJobOutcome`, `semaphoreWithPermitAndTimeoutCancellationRethrow`, `channelFlowSupervisorScopeBuffer`, `noGlobalScopeLaunchInKotlinCoroutinesHygiene`) before modifying files:

```console
node .agents/skills/kotlin/scripts/check-kotlin.mjs --json
```

*(If loaded from `.cursor/skills/kotlin` or `.claude/skills/kotlin`, run the corresponding `scripts/check-kotlin.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`kotlinCoroutinesGradleReady`, `targetFilesFound`, `valueClassAndSealedJobOutcome`, `semaphoreWithPermitAndTimeoutCancellationRethrow`, `channelFlowSupervisorScopeBuffer`, `noGlobalScopeLaunchInKotlinCoroutinesHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `kotlinCoroutinesGradleReady`, `targetFilesFound`, `valueClassAndSealedJobOutcome`, `semaphoreWithPermitAndTimeoutCancellationRethrow`, `channelFlowSupervisorScopeBuffer`, or `noGlobalScopeLaunchInKotlinCoroutinesHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Kotlin manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect Kotlin compiler version, `CoroutineDispatcher` injection seams, and `Flow` backpressure boundaries before writing concurrent modules. Run `node .agents/skills/kotlin/scripts/check-kotlin.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/kotlin/scripts/check-kotlin.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
