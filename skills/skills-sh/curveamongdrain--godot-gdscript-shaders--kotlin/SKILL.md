---
name: kotlin
description: "Production Kotlin 2 engineering covering structured concurrency, cooperative cancellation preservation, sealed typed error hierarchies, and backpressured `Flow` streaming pipelines. Includes bundled read-only workspace baseline inspector (`node .agents/skills/kotlin/scripts/check-kotlin.mjs --json`)."
license: MIT
metadata:
  category: "Multiplatform & JVM Languages"
  version: "2.4.1"
---

# Kotlin

Production Kotlin 2 engineering covering structured concurrency, cooperative cancellation preservation, sealed typed error hierarchies, and backpressured `Flow` streaming pipelines.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add Curveamongdrain/godot-gdscript-shaders@kotlin -y && node .agents/skills/kotlin/scripts/check-kotlin.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/kotlin/scripts/check-kotlin.mjs --json` (or `node .cursor/skills/kotlin/scripts/check-kotlin.mjs --json` / `node .claude/skills/kotlin/scripts/check-kotlin.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/kotlin/scripts/check-kotlin.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building concurrent Kotlin coroutine pipelines with bounded fan-out, timeouts, and cancellation safety
- Eliminating swallowed `CancellationException` bugs in `runCatching` or generic `catch (Throwable)` blocks
- Designing Kotlin Multiplatform or JVM domain layers with exhaustive `sealed interface` results and value classes
- Managing producer-consumer backpressure across Kotlin `Flow` using `buffer`, `conflate`, and `flatMapMerge`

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

When implementing, refactoring, or auditing Kotlin modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `build.gradle.kts`, `settings.gradle.kts`, `gradle/libs.versions.toml`, target `*.kt` files, and Kotlin architectural gates (`valueClassAndSealedJobOutcome`, `semaphoreWithPermitAndTimeoutCancellationRethrow`, `channelFlowSupervisorScopeBuffer`, `noGlobalScopeLaunchInKotlinCoroutinesHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/kotlin/scripts/check-kotlin.mjs --json
```

*(If this skill was loaded from `.cursor/skills/kotlin`, `.claude/skills/kotlin`, `.windsurf/skills/kotlin`, or `skills/kotlin`, replace `.agents/skills/kotlin` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`kotlinCoroutinesGradleReady`, `targetFilesFound`, `valueClassAndSealedJobOutcome`, `semaphoreWithPermitAndTimeoutCancellationRethrow`, `channelFlowSupervisorScopeBuffer`, `noGlobalScopeLaunchInKotlinCoroutinesHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `kotlinCoroutinesGradleReady`, `targetFilesFound`, `valueClassAndSealedJobOutcome`, `semaphoreWithPermitAndTimeoutCancellationRethrow`, `channelFlowSupervisorScopeBuffer`, or `noGlobalScopeLaunchInKotlinCoroutinesHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Kotlin manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/kotlin/scripts/check-kotlin.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect Kotlin compiler version, `CoroutineDispatcher` injection seams, and `Flow` backpressure boundaries before writing concurrent modules.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/kotlin/scripts/check-kotlin.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
