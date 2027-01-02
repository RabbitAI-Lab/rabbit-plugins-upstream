---
name: java
description: "Production Java 21 LTS backend engineering covering virtual-thread fanout with semaphore backpressure, ReentrantLock pinning avoidance, sealed algebraic outcomes, and strict interrupt hygiene. Includes bundled read-only workspace baseline inspector (`node .agents/skills/java/scripts/check-java.mjs --json`)."
license: MIT
metadata:
  category: "JVM Backend Languages"
  version: "2.4.4"
---

# Java

Production Java 21 LTS backend engineering covering virtual-thread fanout with semaphore backpressure, ReentrantLock pinning avoidance, sealed algebraic outcomes, and strict interrupt hygiene.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-java.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/java/scripts/check-java.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/java/scripts/check-java.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/java`, `~/.claude/skills/java`, `.cursor/skills/java/scripts/check-java.mjs`, or `.claude/skills/java/scripts/check-java.mjs`, execute `node "<skill-folder-path>/scripts/check-java.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/java/scripts/check-java.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing Java 21 virtual-thread I/O workers with bounded downstream concurrency limits
- Modeling exhaustive domain outcomes with `sealed interface`, immutable `record` DTOs, and pattern-matching `switch`
- Eliminating carrier-thread pinning caused by `synchronized` blocks wrapping blocking socket or JDBC calls
- Enforcing deterministic deadline cancellation and `InterruptedException` status restoration across JVM executors
- Hardening Java services against unbounded heap retention, mutable shared collections, and leaked `AutoCloseable` handles
- Migrating legacy `ThreadPoolExecutor` pipelines onto try-with-resources `ExecutorService` lifecycles on JDK 21

## Architecture & Implementation Rules

### 1. Virtual-Thread Discipline, Pinning Avoidance & Bounded Fanout
- Spawn blocking I/O fanout inside a try-with-resources `Executors.newVirtualThreadPerTaskExecutor()` block so every child task joins before the enclosing scope returns.
- Gate downstream pools (database connections, external HTTP gateways) with a bounded `Semaphore` rather than creating fixed thread pools around virtual threads.
- Replace `synchronized` guards around blocking I/O with `ReentrantLock` to prevent pinning virtual threads onto ForkJoinPool carrier threads on JDK 21.
- Always restore thread interrupt flags via `Thread.currentThread().interrupt()` inside `catch (InterruptedException)` blocks instead of swallowing interruption signals.

### 2. Sealed Algebraic Outcomes, Immutability & JVM Resource Safety
- Represent business and operational outcomes with `sealed interface` hierarchies and compact `record` variants so exhaustive `switch` expressions fail at compile time when a state is missed.
- Validate constructor invariants inside compact record constructors (non-blank IDs, positive monetary minor units, bounded batch sizes) so invalid domain values cannot exist in memory.
- Wrap every `InputStream`, JDBC `Connection`, and HTTP client in try-with-resources and copy caller-supplied lists via `List.copyOf()` to prevent aliasing races.
- Never pool virtual threads or swallow checked exceptions into raw `RuntimeException` without preserving the root cause and structured correlation metadata.

### 3. Reference Pattern (`src/main/java/com/acme/ledger/VirtualThreadBatchProcessor.java`)

```java
package com.acme.ledger;

import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.locks.ReentrantLock;

public final class VirtualThreadBatchProcessor {
    public sealed interface DispatchOutcome permits DispatchOutcome.Settled, DispatchOutcome.Failed {
        String entryId();
        record Settled(String entryId, long minorUnits) implements DispatchOutcome {}
        record Failed(String entryId, String reason) implements DispatchOutcome {}
    }

    public record LedgerItem(String entryId, long minorUnits) {
        public LedgerItem {
            if (entryId == null || entryId.isBlank()) throw new IllegalArgumentException("entryId required");
            if (minorUnits <= 0) throw new IllegalArgumentException("minorUnits must be positive");
        }
    }

    @FunctionalInterface
    public interface SettlementGateway { void settle(LedgerItem item) throws Exception; }

    private final Semaphore concurrencyGate;
    private final ReentrantLock auditLock = new ReentrantLock();
    private final Duration itemTimeout;

    public VirtualThreadBatchProcessor(int maxInFlight, Duration itemTimeout) {
        if (maxInFlight <= 0 || maxInFlight > 256) throw new IllegalArgumentException("maxInFlight out of range");
        this.concurrencyGate = new Semaphore(maxInFlight);
        this.itemTimeout = Objects.requireNonNull(itemTimeout, "itemTimeout");
    }

    public List<DispatchOutcome> processBatch(List<LedgerItem> items, SettlementGateway gateway) {
        List<LedgerItem> snapshot = List.copyOf(items);
        List<Future<DispatchOutcome>> futures = new ArrayList<>(snapshot.size());
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            for (LedgerItem item : snapshot) futures.add(executor.submit(() -> executeOne(item, gateway)));
            List<DispatchOutcome> results = new ArrayList<>(snapshot.size());
            for (int i = 0; i < futures.size(); i++) {
                String id = snapshot.get(i).entryId();
                try { results.add(futures.get(i).get(itemTimeout.toMillis(), TimeUnit.MILLISECONDS)); }
                catch (TimeoutException te) { futures.get(i).cancel(true); results.add(new DispatchOutcome.Failed(id, "timeout")); }
                catch (ExecutionException ee) { results.add(new DispatchOutcome.Failed(id, ee.getCause().getMessage())); }
                catch (InterruptedException ie) { Thread.currentThread().interrupt(); results.add(new DispatchOutcome.Failed(id, "interrupted")); }
            }
            return List.copyOf(results);
        }
    }

    private DispatchOutcome executeOne(LedgerItem item, SettlementGateway gateway) {
        try {
            concurrencyGate.acquire();
            try {
                gateway.settle(item);
                auditLock.lock();
                try { return new DispatchOutcome.Settled(item.entryId(), item.minorUnits()); }
                finally { auditLock.unlock(); }
            } finally { concurrencyGate.release(); }
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            return new DispatchOutcome.Failed(item.entryId(), "interrupted");
        } catch (Exception ex) {
            return new DispatchOutcome.Failed(item.entryId(), ex.getClass().getSimpleName());
        }
    }
}
```

## Java Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Java modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pom.xml`, `build.gradle.kts`, `build.gradle`, target `*.java` files, and Java architectural gates (`sealedOutcomeAndCompactRecordValidation`, `virtualThreadExecutorWithSemaphoreAndReentrantLock`, `boundedFutureGetTimeoutAndInterruptRestore`, `noSynchronizedPinningInVirtualThreadsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/java/scripts/check-java.mjs --json
```

*(If this skill was loaded from `.cursor/skills/java`, `.claude/skills/java`, `.windsurf/skills/java`, or `skills/java`, replace `.agents/skills/java` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`java21BuildConfigReady`, `targetFilesFound`, `sealedOutcomeAndCompactRecordValidation`, `virtualThreadExecutorWithSemaphoreAndReentrantLock`, `boundedFutureGetTimeoutAndInterruptRestore`, `noSynchronizedPinningInVirtualThreadsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `java21BuildConfigReady`, `targetFilesFound`, `sealedOutcomeAndCompactRecordValidation`, `virtualThreadExecutorWithSemaphoreAndReentrantLock`, `boundedFutureGetTimeoutAndInterruptRestore`, or `noSynchronizedPinningInVirtualThreadsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Java manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/java/scripts/check-java.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `pom.xml`/`build.gradle` JDK target version, executor thread-pool definitions, and blocking `synchronized` monitors before refactoring Java concurrency paths.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/java/scripts/check-java.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
