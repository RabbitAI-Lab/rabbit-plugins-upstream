# C# — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `<Nullable>enable</Nullable>` and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` are enabled with zero `!` null-forgiving suppressions on external data.
- [ ] Async producer-consumer flows use `Channel.CreateBounded<T>` with explicit capacity and `AllowSynchronousContinuations = false`.
- [ ] All `IAsyncEnumerable<T>` methods tag cancellation tokens with `[EnumeratorCancellation]` and forward them through every await.
- [ ] Library code contains zero `.Result`, `.Wait()`, or `async void` calls and uses `ConfigureAwait(false)` consistently.
- [ ] Delimiter parsing uses `ReadOnlySpan<char>` slicing with `CultureInfo.InvariantCulture` instead of `string.Split` allocations.

## 2. Runtime & Reliability Verification

- [ ] Filling the channel to capacity pauses producers cleanly until a consumer drains items, without unbounded heap growth.
- [ ] Cancelling the consumer token passed via `.WithCancellation(ct)` terminates `ReadAllAsync` promptly with `OperationCanceledException`.
- [ ] Malformed lines (missing `=`, empty key, non-integer value, >64-char key) return `false` from `TryParseLine` with zero thrown exceptions.
