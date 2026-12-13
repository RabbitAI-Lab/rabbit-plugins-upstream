---
name: rs-arch
description: Use before designing, implementing, or refactoring a Rust / Axum modular monolith. Enforces Workspace dependency direction, domain modeling, stateless decoupling, bounded I/O, and compile-time/CI guardrails.
disable-model-invocation: true
metadata:
  language: en
  translation_of: rs-arch-cn
  version: "0.1.2"
---

# Rust / Axum Modular Monolith Rules

- **Invert First**: Derive structure backwards from failure modes, invariants, concurrency hazards, and external contracts before coding.
- **Workspace Seams**: Lock dependencies to `server → adapters → core`, `pub(crate)` by default, minimal `pub` surface; `core` is pure with zero I/O.
- **Rust Hexagonal**: Narrow capability Ports at I/O boundaries only, static dispatch first, explicit transaction scopes; DDD for complex write paths, Transaction Script for supporting domains, direct Read Model queries for reads.
- **Type-Driven**: Parse, Don't Validate; Newtype / ADT / Typestate to make illegal states unrepresentable; SSOT; small aggregates, ownership-first, Single Writer.
- **Distributed-Ready**: Zero cross-module implementation coupling, schema-per-module, `#[non_exhaustive]` versioned Events + Read Models; Stateless First; end-to-end idempotency + Transactional Outbox; bounded I/O, retry safe ops only, no locks across `.await`, `spawn_blocking` for blocking/CPU work.
- **Primitives & Pipeline**: Strip tech complexity first; focused `primitives` sub-crates with reuse > 1, Thin Glue adapters; static `tower::Layer` / `Extractor` / `tracing`, `thiserror` → RFC 9457; Fail-Fast Config + `Secret`; leverage mature ecosystem, no framework hacking.
- **Zero Broken Windows**: `#![forbid(unsafe_code)]` + deny panic/unwrap on production targets; CI runs `fmt / clippy / test / cargo-deny` + dependency-graph gates; Rust `Locality of Behavior`, bounded function complexity; unit tests for pure logic + real-dependency Contract Testing for adapters.
