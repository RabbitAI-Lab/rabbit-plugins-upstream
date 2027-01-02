---
name: csharp
description: "Production C# 13 language engineering covering bounded `System.Threading.Channels` backpressure, `IAsyncEnumerable<T>` streaming with `[EnumeratorCancellation]`, `ReadOnlySpan<char>` parsing, and nullable safety. Includes bundled read-only workspace baseline inspector (`node .agents/skills/csharp/scripts/check-csharp.mjs --json`)."
license: MIT
metadata:
  category: ".NET Backend Languages"
  version: "2.4.1"
---

# C#

Production C# 13 language engineering covering bounded `System.Threading.Channels` backpressure, `IAsyncEnumerable<T>` streaming with `[EnumeratorCancellation]`, `ReadOnlySpan<char>` parsing, and nullable safety.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add MareIncrease/unity-csharp-dots-patterns@csharp -y && node .agents/skills/csharp/scripts/check-csharp.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/csharp/scripts/check-csharp.mjs --json` (or `node .cursor/skills/csharp/scripts/check-csharp.mjs --json` / `node .claude/skills/csharp/scripts/check-csharp.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/csharp/scripts/check-csharp.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Implementing bounded producer-consumer pipelines in C# 13 using `System.Threading.Channels` (`BoundedChannelFullMode.Wait`)
- Authoring streaming `IAsyncEnumerable<T>` iterators with `[EnumeratorCancellation]` and `ConfigureAwait(false)`
- Eliminating hot-path GC allocations with `ReadOnlySpan<char>` slicing, `ValueTask`, and `readonly record struct`
- Eliminating async deadlock traps caused by `.Result`, `.Wait()`, or `async void` methods in backend libraries
- Enforcing `<Nullable>enable</Nullable>` null-safety without `!` null-forgiving operator abuse
- Managing asynchronous resource cleanup deterministically with `IAsyncDisposable` and `await using`

## Architecture & Implementation Rules

### 1. Bounded Channels, Async Streams & Deadlock-Free Task Discipline
- Use `Channel.CreateBounded<T>` with explicit `BoundedChannelOptions` (`FullMode = Wait`, `SingleReader`/`SingleWriter` hints) instead of unbounded queues or legacy `BlockingCollection` in async code.
- Annotate `IAsyncEnumerable<T>` cancellation parameters with `[EnumeratorCancellation] CancellationToken ct = default` so `.WithCancellation(ct)` propagates reliably into `yield return` loops.
- Never block synchronously on tasks via `.Result`, `.Wait()`, or `.GetAwaiter().GetResult()`, and forbid `async void` outside framework UI event delegates.
- Append `.ConfigureAwait(false)` across library-level `await` statements and complete channels via `Writer.TryComplete()` inside `IAsyncDisposable.DisposeAsync()`.

### 2. Allocation-Aware ReadOnlySpan Parsing, Immutable Records & Null Safety
- Parse structured headers, wire lines, and key-value delimiters using `ReadOnlySpan<char>` slicing (`IndexOf`, `Slice`, `TryParse`) rather than `string.Split` array allocations.
- Model small immutable telemetry or domain messages as `readonly record struct` or `sealed record` types with `<Nullable>enable</Nullable>` enabled project-wide.
- Guard public entry points with `ArgumentException.ThrowIfNullOrWhiteSpace` and `ArgumentOutOfRangeException.ThrowIfNegativeOrZero` instead of manual null checks.
- Mark concrete implementation classes `sealed` by default to enable JIT devirtualization and communicate explicit inheritance boundaries.

### 3. Reference Pattern (`src/Telemetry/BoundedEventPipeline.cs`)

```csharp
#nullable enable
using System.Globalization;
using System.Runtime.CompilerServices;
using System.Threading.Channels;

namespace Telemetry;

public readonly record struct MetricEvent(string Name, long Value);

public sealed class BoundedEventPipeline : IAsyncDisposable
{
    private readonly Channel<MetricEvent> _channel;

    public BoundedEventPipeline(int capacity)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(capacity);
        _channel = Channel.CreateBounded<MetricEvent>(new BoundedChannelOptions(capacity)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = true,
            SingleWriter = false,
            AllowSynchronousContinuations = false,
        });
    }

    public static bool TryParseLine(ReadOnlySpan<char> line, out MetricEvent parsed)
    {
        parsed = default;
        var sep = line.IndexOf('=');
        if (sep <= 0 || sep == line.Length - 1)
        {
            return false;
        }
        var key = line[..sep].Trim();
        var rawVal = line[(sep + 1)..].Trim();
        if (key.IsEmpty || key.Length > 64 || !long.TryParse(rawVal, NumberStyles.Integer, CultureInfo.InvariantCulture, out var val))
        {
            return false;
        }
        parsed = new MetricEvent(key.ToString(), val);
        return true;
    }

    public ValueTask EnqueueAsync(MetricEvent item, CancellationToken ct) =>
        _channel.Writer.WriteAsync(item, ct);

    public void Complete() => _channel.Writer.TryComplete();

    public async IAsyncEnumerable<MetricEvent> ReadAllAsync(
        [EnumeratorCancellation] CancellationToken ct = default)
    {
        while (await _channel.Reader.WaitToReadAsync(ct).ConfigureAwait(false))
        {
            while (_channel.Reader.TryRead(out var item))
            {
                yield return item;
            }
        }
    }

    public ValueTask DisposeAsync()
    {
        _channel.Writer.TryComplete();
        return ValueTask.CompletedTask;
    }
}
```

## C# Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing C# modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Directory.Build.props`, `global.json`, target `*.cs` files, and C# architectural gates (`boundedChannelWithWaitAndNoSyncContinuations`, `readOnlySpanInvariantCultureParsing`, `enumeratorCancellationAndConfigureAwaitFalse`, `noSyncOverAsyncResultOrWaitInCsharpHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/csharp/scripts/check-csharp.mjs --json
```

*(If this skill was loaded from `.cursor/skills/csharp`, `.claude/skills/csharp`, `.windsurf/skills/csharp`, or `skills/csharp`, replace `.agents/skills/csharp` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`csharp13NullableBuildPropsReady`, `targetFilesFound`, `boundedChannelWithWaitAndNoSyncContinuations`, `readOnlySpanInvariantCultureParsing`, `enumeratorCancellationAndConfigureAwaitFalse`, `noSyncOverAsyncResultOrWaitInCsharpHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `csharp13NullableBuildPropsReady`, `targetFilesFound`, `boundedChannelWithWaitAndNoSyncContinuations`, `readOnlySpanInvariantCultureParsing`, `enumeratorCancellationAndConfigureAwaitFalse`, or `noSyncOverAsyncResultOrWaitInCsharpHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved C# manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/csharp/scripts/check-csharp.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `.csproj` `<Nullable>`, `<LangVersion>`, Roslyn analyzer severity settings, and async pipeline boundaries before editing C# libraries.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/csharp/scripts/check-csharp.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
