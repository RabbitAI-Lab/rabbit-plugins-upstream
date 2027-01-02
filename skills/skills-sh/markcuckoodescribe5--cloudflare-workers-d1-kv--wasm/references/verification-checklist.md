# WebAssembly — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Release profile enables `lto = true`, `opt-level = "s"` (or `"z"`), and exact `wasm-bindgen` crate/CLI version parity.
- [ ] All caller dimensions pass `checked_mul` and explicit upper bounds returning `Result<_, JsValue>` rather than panicking.
- [ ] Static host configuration serves `.wasm` files with `Content-Type: application/wasm` and immutable content hashes.

## 2. Runtime & Reliability Verification

- [ ] `WebAssembly.instantiateStreaming` succeeds in browsers without MIME fallback warnings.
- [ ] In-place grayscale transformation matches reference pixel outputs across edge widths while keeping alpha channels intact.
- [ ] Repeated allocate-and-`.free()` cycles keep WASM linear memory usage flat with zero unbounded heap growth.
