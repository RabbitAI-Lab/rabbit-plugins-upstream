# Rust — Detailed Architecture Guide (Rust 2021+ / Ownership Architecture, Validated Newtypes, Typed Errors & Checked Math)

## 1. Panic-Free Boundaries, Validated Newtypes & Checked Arithmetic

- Forbid `.unwrap()`, `.expect()`, and unchecked slice indexing (`buf[i]`) on any external or runtime-derived data; return explicit `Result<T, DomainError>` values instead.
- Wrap primitive domain identifiers and quantities in validated newtypes (`AccountId`, `MinorUnits`) constructed exclusively through `TryFrom` or fallible constructors.
- Perform all monetary, counter, and byte-offset math using `checked_add`, `checked_sub`, or `saturating_*` so release-mode builds never silently wrap on integer overflow.
- Annotate pure constructors, error-bearing values, and state-transition outputs with `#[must_use]` so callers cannot silently discard computed results.
- Enable `#![forbid(unsafe_code)]` in business-logic crates and isolate any unavoidable FFI or SIMD `unsafe` blocks into small audited modules with `// SAFETY:` invariants.
- Prefer `impl std::error::Error` enums for library/domain crates so callers can match failure causes without downcasting boxed strings.
- Use `NonZeroUsize` or bounded constructor guards for batch limits and ring capacities to eliminate division-by-zero and empty-slice edge cases at type level.

## 2. Ownership Hygiene, Zero-Copy Borrowing & Strict Workspace Lint Gates

- Accept borrowed views (`&str`, `&[T]`) at function boundaries instead of `&String` or `&Vec<T>`, and preallocate output buffers via `Vec::with_capacity(n)`.
- Keep `MutexGuard` scopes minimal and never hold a `std::sync::Mutex` lock across an `.await` point or blocking I/O syscall.
- Gate CI with `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace`, and `cargo audit` for dependency advisories.
- Derive `Debug`, `Clone`, `PartialEq`, `Eq` deliberately and implement custom `Debug` redaction on credential or bearer wrappers so secrets never enter logs.
- Avoid `Arc<Mutex<HashMap<...>>>` contention bottlenecks on hot read paths; evaluate `RwLock`, sharded maps, or immutable `ArcSwap` snapshots.
- Pin workspace MSRV (`rust-version`) in `Cargo.toml` and commit `Cargo.lock` for every deployable backend binary to guarantee reproducible builds.
- Write property-based or edge-case unit tests covering `i64::MAX`, empty slices, UTF-8 multibyte boundaries, and duplicate keys.
