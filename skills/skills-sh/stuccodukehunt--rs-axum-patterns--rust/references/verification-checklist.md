# Rust — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Domain crates contain zero `.unwrap()`, `.expect()`, or unchecked slice indexing on runtime-supplied data.
- [ ] External identifiers and amounts enter domain logic exclusively through validated newtypes implementing `TryFrom`.
- [ ] All balance, counter, and capacity computations use `checked_add`/`checked_sub` and return explicit overflow errors.
- [ ] Public domain errors implement `std::error::Error` + `fmt::Display` and pure/fallible outputs carry `#[must_use]`.
- [ ] Public functions borrow `&str`/`&[T]` views and preallocate result collections via `Vec::with_capacity`.

## 2. Runtime & Reliability Verification

- [ ] `cargo clippy --workspace --all-targets -- -D warnings` and `cargo test --workspace` pass with zero warnings.
- [ ] Unit tests verify `i64::MAX` overflow rejection, `SameAccountTransfer`, `InsufficientFunds`, and invalid `AccountId` inputs.
- [ ] `cargo audit` reports zero unmitigated high-severity advisories against pinned `Cargo.lock` dependencies.
