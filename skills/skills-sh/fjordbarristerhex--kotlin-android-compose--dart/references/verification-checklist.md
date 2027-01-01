# Dart — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] All domain outcomes use Dart 3 `sealed class` + `final class` hierarchies parsed with pattern matching and zero `!` bang assertions.
- [ ] Heavy JSON decoding runs inside `Isolate.run` calling a top-level function (`_parseInWorker`) that captures zero non-sendable state.
- [ ] Worker enforces `maxItems` input caps and `value.isFinite` numeric guards before returning `List.unmodifiable` results.

## 2. Runtime & Reliability Verification

- [ ] `dart analyze --fatal-infos` passes with zero `strict-casts` or `strict-raw-types` diagnostics.
- [ ] Unit tests verify valid batches, partial-skip records, oversized payloads, and malformed JSON return exact `DecodeOutcome` variants.
- [ ] Decoding a 4,000-record payload via `Isolate.run` keeps main-isolate event loop timer jitter under 2ms.
