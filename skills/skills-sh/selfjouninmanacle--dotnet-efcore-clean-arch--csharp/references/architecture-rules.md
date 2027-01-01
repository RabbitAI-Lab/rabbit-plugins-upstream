# C# — Detailed Architecture Guide (C# 13 / System.Threading.Channels, IAsyncEnumerable, ReadOnlySpan & Nullable Safety)

## 1. Bounded Channels, Async Streams & Deadlock-Free Task Discipline

- Use `Channel.CreateBounded<T>` with explicit `BoundedChannelOptions` (`FullMode = Wait`, `SingleReader`/`SingleWriter` hints) instead of unbounded queues or legacy `BlockingCollection` in async code.
- Annotate `IAsyncEnumerable<T>` cancellation parameters with `[EnumeratorCancellation] CancellationToken ct = default` so `.WithCancellation(ct)` propagates reliably into `yield return` loops.
- Never block synchronously on tasks via `.Result`, `.Wait()`, or `.GetAwaiter().GetResult()`, and forbid `async void` outside framework UI event delegates.
- Append `.ConfigureAwait(false)` across library-level `await` statements and complete channels via `Writer.TryComplete()` inside `IAsyncDisposable.DisposeAsync()`.
- Use `ValueTask` only when synchronous completion is measurably dominant (e.g., `ChannelReader.WaitToReadAsync`); never await a `ValueTask` twice or store it concurrently.
- Prefer `CancellationTokenSource.CreateLinkedTokenSource` with `using` disposal whenever combining caller tokens with per-stage timeout tokens.
- Enable `.NET` Roslyn analyzers (`CA2007`, `CA2016`, `CA1849`) as errors so missing `CancellationToken` forwards and sync-over-async calls fail compilation.

## 2. Allocation-Aware ReadOnlySpan Parsing, Immutable Records & Null Safety

- Parse structured headers, wire lines, and key-value delimiters using `ReadOnlySpan<char>` slicing (`IndexOf`, `Slice`, `TryParse`) rather than `string.Split` array allocations.
- Model small immutable telemetry or domain messages as `readonly record struct` or `sealed record` types with `<Nullable>enable</Nullable>` enabled project-wide.
- Guard public entry points with `ArgumentException.ThrowIfNullOrWhiteSpace` and `ArgumentOutOfRangeException.ThrowIfNegativeOrZero` instead of manual null checks.
- Mark concrete implementation classes `sealed` by default to enable JIT devirtualization and communicate explicit inheritance boundaries.
- Avoid capturing large closure states inside hot-path LINQ or `Task.Run` lambdas; pass explicit state parameters or use `static` lambdas (`static x => ...`).
- Use `SearchValues<char>` (.NET 8+) when scanning repeated delimiter sets in `ReadOnlySpan<char>` parsers for vectorized SIMD throughput.
- Benchmark allocation changes with `BenchmarkDotNet` `[MemoryDiagnoser]` to verify zero gen-0 regressions on parser hot paths.
