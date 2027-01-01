# Dart — Detailed Architecture Guide (Dart 3 / Sound Null Safety, Sealed Pattern Matching, Records & Isolate.run Offloading)

## 1. Exhaustive Sealed Modeling & Sound Null-Safety Discipline

- Use `sealed class` with `final class` variants for parser and network outcomes so Dart 3 `switch` expressions enforce compile-time exhaustiveness without brittle `default` branches.
- Eliminate non-null assertion bangs (`!`) on untrusted JSON maps and external inputs; destructure with Dart 3 map/list patterns (`case {'id': final String id, ...}`) to validate types safely in one pass.
- Use immutable records `(int count, Duration elapsed)` for internal multi-value returns instead of allocating throwaway wrapper classes or untyped `List<dynamic>` tuples.
- Avoid `dynamic` completely across public package APIs; accept `Object?` at serialization boundaries and narrow explicitly through pattern matching.
- Enable `strict-casts`, `strict-inference`, and `strict-raw-types` in `analysis_options.yaml` so `dart analyze --fatal-infos` fails CI on implicit dynamic conversions.

## 2. Isolate.run Offloading & Bounded Stream Lifecycles

- Move CPU-intensive payloads (multi-megabyte `jsonDecode`, CSV parsing, image transforms) into `Isolate.run(() => ...)` using only sendable primitives or top-level/static closures so UI or server event loops never stall.
- Keep closures passed into `Isolate.run` free of captured `BuildContext`, open sockets, or mutable singleton references that fail isolate message serialization.
- Attach explicit `.timeout(...)` boundaries and close every `StreamController` / cancel every `StreamSubscription` inside `try/finally` blocks.
- When streaming high-throughput records, batch items into chunked lists before crossing isolate boundaries so per-item message serialization does not outweigh parsing savings.
- Validate isolate error propagation paths in `dart test` so malformed inputs surface typed `DecodeFailure` values rather than uncaught `RemoteError` crashes.
