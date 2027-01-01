---
name: dart
description: "Production Dart 3 engineering covering `sealed class` exhaustive pattern matching, typed records, `Isolate.run` background compute offloading, and leak-free `Stream` subscription handling."
license: MIT
metadata:
  category: "Client & Cross-Platform Languages"
  version: "2.4.0"
---

# Dart

Production Dart 3 engineering covering `sealed class` exhaustive pattern matching, typed records, `Isolate.run` background compute offloading, and leak-free `Stream` subscription handling.

## When to Use

Apply this skill when working on tasks involving:

- Modeling exhaustive domain states and error handling in Dart 3 with `sealed class`, `final class`, and `switch` expressions
- Offloading heavy JSON decoding, compression, or cryptographic parsing off the main event loop via `Isolate.run`
- Designing sound null-safe Dart packages with strict lint rules and zero bang-operator (`!`) runtime traps
- Managing Dart `Stream` backpressure, timeout bounds, and deterministic `StreamSubscription.cancel()` teardown

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-dart.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/dart/scripts/check-dart.mjs --json || node .claude/skills/dart/scripts/check-dart.mjs --json || node .cursor/skills/dart/scripts/check-dart.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/dart/scripts/check-dart.mjs`, `.claude/skills/dart/scripts/check-dart.mjs`, or `.cursor/skills/dart/scripts/check-dart.mjs`.)*

## Architecture & Implementation Rules

### 1. Exhaustive Sealed Modeling & Sound Null-Safety Discipline
- Use `sealed class` with `final class` variants for parser and network outcomes so Dart 3 `switch` expressions enforce compile-time exhaustiveness without brittle `default` branches.
- Eliminate non-null assertion bangs (`!`) on untrusted JSON maps and external inputs; destructure with Dart 3 map/list patterns (`case {'id': final String id, ...}`) to validate types safely in one pass.
- Use immutable records `(int count, Duration elapsed)` for internal multi-value returns instead of allocating throwaway wrapper classes or untyped `List<dynamic>` tuples.

### 2. Isolate.run Offloading & Bounded Stream Lifecycles
- Move CPU-intensive payloads (multi-megabyte `jsonDecode`, CSV parsing, image transforms) into `Isolate.run(() => ...)` using only sendable primitives or top-level/static closures so UI or server event loops never stall.
- Keep closures passed into `Isolate.run` free of captured `BuildContext`, open sockets, or mutable singleton references that fail isolate message serialization.
- Attach explicit `.timeout(...)` boundaries and close every `StreamController` / cancel every `StreamSubscription` inside `try/finally` blocks.

### 3. Reference Pattern (`lib/core/isolates/json_batch_decoder.dart`)

```dart
import 'dart:convert';
import 'dart:isolate';

sealed class DecodeOutcome {
  const DecodeOutcome();
}

final class DecodeSuccess extends DecodeOutcome {
  const DecodeSuccess(this.records, this.skippedCount);
  final List<TelemetryRecord> records;
  final int skippedCount;
}

final class DecodeFailure extends DecodeOutcome {
  const DecodeFailure(this.message);
  final String message;
}

final class TelemetryRecord {
  const TelemetryRecord({required this.id, required this.metric, required this.value});
  final String id;
  final String metric;
  final double value;
}

Future<DecodeOutcome> decodeTelemetryBatch(String rawJson, {int maxItems = 5000}) {
  return Isolate.run(() => _parseInWorker(rawJson, maxItems));
}

DecodeOutcome _parseInWorker(String rawJson, int maxItems) {
  try {
    final Object? decoded = jsonDecode(rawJson);
    if (decoded is! List<Object?>) {
      return const DecodeFailure('Expected top-level JSON array');
    }
    if (decoded.length > maxItems) {
      return DecodeFailure('Payload exceeds maxItems cap ($maxItems)');
    }
    final valid = <TelemetryRecord>[];
    var skipped = 0;
    for (final item in decoded) {
      switch (item) {
        case {'id': final String id, 'metric': final String metric, 'value': final num value}
            when id.isNotEmpty && value.isFinite:
          valid.add(TelemetryRecord(id: id, metric: metric, value: double.parse(value.toString())));
        default:
          skipped += 1;
      }
    }
    return DecodeSuccess(List.unmodifiable(valid), skipped);
  } on FormatException catch (err) {
    return DecodeFailure('Malformed JSON: ${err.message}');
  }
}
```

## Dart Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Dart modules, use the bundled read-only workspace inspector to inspect `pubspec.yaml`, `analysis_options.yaml`, target `*.dart` files, and Dart architectural gates (`sealedOutcomeClassHierarchy`, `isolateRunTopLevelWorker`, `mapPatternMatchingFiniteAndUnmodifiable`, `noDynamicCastOrNullBangInDart3DecoderHygiene`) before modifying files:

```console
node .agents/skills/dart/scripts/check-dart.mjs --json
```

*(If loaded from `.cursor/skills/dart` or `.claude/skills/dart`, run the corresponding `scripts/check-dart.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`dart3PubspecAndAnalyzerReady`, `targetFilesFound`, `sealedOutcomeClassHierarchy`, `isolateRunTopLevelWorker`, `mapPatternMatchingFiniteAndUnmodifiable`, `noDynamicCastOrNullBangInDart3DecoderHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `dart3PubspecAndAnalyzerReady`, `targetFilesFound`, `sealedOutcomeClassHierarchy`, `isolateRunTopLevelWorker`, `mapPatternMatchingFiniteAndUnmodifiable`, or `noDynamicCastOrNullBangInDart3DecoderHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Dart manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Check `pubspec.yaml` Dart SDK constraints (`>=3.4.0`) and `analysis_options.yaml` strict analyzer modes before implementing core packages. Run `node .agents/skills/dart/scripts/check-dart.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/dart/scripts/check-dart.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
