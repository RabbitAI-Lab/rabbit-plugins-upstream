---
name: swift
description: "Production Swift 6 engineering featuring compile-time data-race safety, actor state isolation, structured `TaskGroup` cancellation, and value-type `Sendable` domain models."
license: MIT
metadata:
  category: "Apple Native Languages"
  version: "2.4.0"
---

# Swift

Production Swift 6 engineering featuring compile-time data-race safety, actor state isolation, structured `TaskGroup` cancellation, and value-type `Sendable` domain models.

## When to Use

Apply this skill when working on tasks involving:

- Migrating Swift packages and app modules to Swift 6 strict concurrency without `@unchecked Sendable` hacks
- Designing isolated `actor` stores with reentrancy-safe async mutations and in-flight request deduplication
- Coordinating bounded parallel network or disk work using `withThrowingTaskGroup` and cooperative cancellation
- Bridging callback delegates into `AsyncStream` sequences with deterministic `onTermination` cleanup

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-swift.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/swift/scripts/check-swift.mjs --json || node .claude/skills/swift/scripts/check-swift.mjs --json || node .cursor/skills/swift/scripts/check-swift.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/swift/scripts/check-swift.mjs`, `.claude/skills/swift/scripts/check-swift.mjs`, or `.cursor/skills/swift/scripts/check-swift.mjs`.)*

## Architecture & Implementation Rules

### 1. Strict Sendable Boundaries & Actor Reentrancy Guards
- Model cross-isolation payloads as immutable `struct` or `enum` values conforming to `Sendable` rather than sharing mutable reference classes across actors.
- Treat every `await` suspension point inside an `actor` as a reentrancy boundary: re-validate invariants after resuming and deduplicate concurrent loads by storing in-flight `Task` handles.
- Reserve `@MainActor` strictly for UI state presentation and push JSON decoding, cryptography, and disk I/O onto non-isolated async functions or dedicated actors.

### 2. Structured TaskGroup Concurrency & Stream Teardown
- Prefer structured `withThrowingTaskGroup` over unstructured `Task.detached` so child tasks inherit priority, task-local values, and automatic cancellation on parent exit.
- Cap fan-out concurrency inside `TaskGroup` by seeding at most `maxConcurrent` child tasks and adding the next work item only as each running task finishes.
- Always register `continuation.onTermination` inside `AsyncStream` builders to cancel timers, release observers, and close sockets when consumers stop iterating.

### 3. Reference Pattern (`Sources/AppCore/OrderSyncActor.swift`)

```swift
import Foundation

public struct OrderSnapshot: Sendable, Equatable, Codable {
    public let id: String
    public let revision: Int
    public let totalCents: Int
}

public protocol OrderTransport: Sendable {
    func fetchOrder(id: String) async throws -> OrderSnapshot
}

public actor OrderSyncStore {
    private let transport: any OrderTransport
    private var cache: [String: OrderSnapshot] = [:]
    private var inFlight: [String: Task<OrderSnapshot, Error>] = [:]

    public init(transport: any OrderTransport) {
        self.transport = transport
    }

    public func loadOrder(id: String) async throws -> OrderSnapshot {
        if let cached = cache[id] { return cached }
        if let existing = inFlight[id] { return try await existing.value }

        let task = Task { [transport] in
            try Task.checkCancellation()
            return try await transport.fetchOrder(id: id)
        }
        inFlight[id] = task
        defer { inFlight[id] = nil }

        let snapshot = try await task.value
        cache[id] = snapshot
        return snapshot
    }

    public func prefetchBatch(ids: [String], maxConcurrent: Int = 4) async throws -> [OrderSnapshot] {
        let limit = max(1, maxConcurrent)
        return try await withThrowingTaskGroup(of: OrderSnapshot.self) { group in
            var iterator = ids.makeIterator()
            for _ in 0..<limit {
                guard let nextId = iterator.next() else { break }
                group.addTask { try await self.loadOrder(id: nextId) }
            }
            var results: [OrderSnapshot] = []
            while let snapshot = try await group.next() {
                results.append(snapshot)
                if let nextId = iterator.next() {
                    group.addTask { try await self.loadOrder(id: nextId) }
                }
            }
            return results
        }
    }
}
```

## Swift Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Swift modules, use the bundled read-only workspace inspector to inspect `Package.swift`, `Package.resolved`, target `*.swift` files, and Swift architectural gates (`sendableStructAndProtocol`, `actorInFlightTaskDeduplicationWithDefer`, `boundedThrowingTaskGroupAndCheckCancellation`, `noUncheckedSendableOrDispatchQueueSyncInSwift6Hygiene`) before modifying files:

```console
node .agents/skills/swift/scripts/check-swift.mjs --json
```

*(If loaded from `.cursor/skills/swift` or `.claude/skills/swift`, run the corresponding `scripts/check-swift.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`swift6PackageManifestReady`, `targetFilesFound`, `sendableStructAndProtocol`, `actorInFlightTaskDeduplicationWithDefer`, `boundedThrowingTaskGroupAndCheckCancellation`, `noUncheckedSendableOrDispatchQueueSyncInSwift6Hygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `swift6PackageManifestReady`, `targetFilesFound`, `sendableStructAndProtocol`, `actorInFlightTaskDeduplicationWithDefer`, `boundedThrowingTaskGroupAndCheckCancellation`, or `noUncheckedSendableOrDispatchQueueSyncInSwift6Hygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Swift manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Check `Package.swift` Swift language mode, actor isolation boundaries, and existing `@MainActor` annotations before altering async code. Run `node .agents/skills/swift/scripts/check-swift.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/swift/scripts/check-swift.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
