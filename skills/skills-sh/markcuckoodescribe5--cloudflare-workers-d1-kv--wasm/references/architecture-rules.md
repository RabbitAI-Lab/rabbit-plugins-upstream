# WebAssembly — Detailed Architecture Guide (WebAssembly / Rust `wasm-bindgen`, Zero-Copy Linear Memory Buffers & Checked Bounds)

## 1. Low-Overhead JS/WASM Boundary & Checked Memory Safety

- Batch bulk numeric or pixel workloads inside contiguous linear-memory buffers exposed via `ptr()`/`len()` rather than crossing the JS-to-WASM FFI boundary per element.
- Validate every caller-supplied buffer dimension with checked arithmetic (`checked_mul`) and length assertions, returning typed `Result<..., JsValue>` errors instead of panicking inside WASM.
- Document and enforce explicit `.free()` lifecycle cleanup (or `FinalizationRegistry` backups) on `#[wasm_bindgen]` structs so linear memory never leaks across SPA route transitions.
- Re-create JS `Uint8Array` views over `wasm.memory.buffer` immediately after any WASM allocation that may grow linear memory, because memory growth detaches prior `ArrayBuffer` references.
- Keep `wasm-bindgen` string conversions off hot inner loops; pass numeric indices or packed byte views instead.

## 2. Streaming Instantiation, Binary Size Hygiene & Worker Offloading

- Serve `.wasm` artifacts with `Content-Type: application/wasm` and Brotli/gzip compression so browsers compile modules incrementally via `WebAssembly.instantiateStreaming()`.
- Enable `lto = true`, `codegen-units = 1`, `opt-level = "s"` (or `"z"`), and post-build `wasm-opt -Os` in release profiles to keep cold-download footprints minimal.
- Execute multi-millisecond WASM kernels inside a dedicated Web Worker so heavy computation never blocks main-thread input or rendering frames.
- Pin `wasm-bindgen-cli` and `wasm-bindgen` crate versions identically in CI so generated JS glue never mismatches the compiled binary.
- Benchmark native JS vs WASM end-to-end including marshaling time before migrating small routines that JIT-compile faster in V8/SpiderMonkey.
