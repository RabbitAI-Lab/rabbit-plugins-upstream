---
name: wasm
description: "Production WebAssembly modules authored in Rust with `wasm-bindgen`, zero-copy `Uint8Array` linear-memory views, overflow-checked dimension guards, explicit lifetime teardown, and lean `.wasm` binary budgets. Includes bundled read-only workspace baseline inspector (`node .agents/skills/wasm/scripts/check-wasm.mjs --json`)."
license: MIT
metadata:
  category: "Web Runtime & Build Tools"
  version: "2.4.1"
---

# WebAssembly

Production WebAssembly modules authored in Rust with `wasm-bindgen`, zero-copy `Uint8Array` linear-memory views, overflow-checked dimension guards, explicit lifetime teardown, and lean `.wasm` binary budgets.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add markcuckoodescribe5/cloudflare-workers-d1-kv@wasm -y && node .agents/skills/wasm/scripts/check-wasm.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/wasm/scripts/check-wasm.mjs --json` (or `node .cursor/skills/wasm/scripts/check-wasm.mjs --json` / `node .claude/skills/wasm/scripts/check-wasm.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/wasm/scripts/check-wasm.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Writing compute-intensive browser kernels in Rust with `#[wasm_bindgen]` for image, audio, or parser workloads
- Minimizing JS-to-WASM boundary copying by operating directly over linear-memory slices and `Uint8Array` views
- Hardening WASM entrypoints with `checked_mul` size validation and typed `Result<T, JsValue>` errors
- Optimizing `.wasm` delivery size with `opt-level = 's'`, LTO, `wasm-opt`, and streaming instantiation

## Architecture & Implementation Rules

### 1. Low-Overhead JS/WASM Boundary & Checked Memory Safety
- Batch bulk numeric or pixel workloads inside contiguous linear-memory buffers exposed via `ptr()`/`len()` rather than crossing the JS-to-WASM FFI boundary per element.
- Validate every caller-supplied buffer dimension with checked arithmetic (`checked_mul`) and length assertions, returning typed `Result<..., JsValue>` errors instead of panicking inside WASM.
- Document and enforce explicit `.free()` lifecycle cleanup (or `FinalizationRegistry` backups) on `#[wasm_bindgen]` structs so linear memory never leaks across SPA route transitions.

### 2. Streaming Instantiation, Binary Size Hygiene & Worker Offloading
- Serve `.wasm` artifacts with `Content-Type: application/wasm` and Brotli/gzip compression so browsers compile modules incrementally via `WebAssembly.instantiateStreaming()`.
- Enable `lto = true`, `codegen-units = 1`, `opt-level = "s"` (or `"z"`), and post-build `wasm-opt -Os` in release profiles to keep cold-download footprints minimal.
- Execute multi-millisecond WASM kernels inside a dedicated Web Worker so heavy computation never blocks main-thread input or rendering frames.

### 3. Reference Pattern (`crates/image-kernel/src/lib.rs`)

```rust
use wasm_bindgen::prelude::*;

const MAX_PIXELS: usize = 16_777_216;

#[wasm_bindgen]
pub struct GrayscaleBuffer {
    width: usize,
    height: usize,
    rgba: Vec<u8>,
}

#[wasm_bindgen]
impl GrayscaleBuffer {
    #[wasm_bindgen(constructor)]
    pub fn new(width: usize, height: usize) -> Result<GrayscaleBuffer, JsValue> {
        let pixels = width
            .checked_mul(height)
            .ok_or_else(|| JsValue::from_str("image dimensions overflow"))?;
        if pixels == 0 || pixels > MAX_PIXELS {
            return Err(JsValue::from_str("image dimensions out of supported bounds"));
        }
        let byte_len = pixels
            .checked_mul(4)
            .ok_or_else(|| JsValue::from_str("RGBA byte size overflow"))?;
        Ok(Self {
            width,
            height,
            rgba: vec![0u8; byte_len],
        })
    }

    pub fn ptr(&mut self) -> *mut u8 {
        self.rgba.as_mut_ptr()
    }

    pub fn byte_len(&self) -> usize {
        self.rgba.len()
    }

    pub fn width(&self) -> usize {
        self.width
    }

    pub fn height(&self) -> usize {
        self.height
    }

    pub fn apply_luma_in_place(&mut self) {
        for px in self.rgba.chunks_exact_mut(4) {
            let luma = ((u32::from(px[0]) * 77 + u32::from(px[1]) * 150 + u32::from(px[2]) * 29) >> 8) as u8;
            px[0] = luma;
            px[1] = luma;
            px[2] = luma;
        }
    }
}
```

## WebAssembly Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing WebAssembly modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, target `*.rs` files, and WebAssembly architectural gates (`wasmBindgenCheckedMulBounds`, `zeroCopyLinearMemoryPtrAccessors`, `inPlaceChunksExactMutation`, `noUnwrapOrPanicAcrossWasmBoundaryHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/wasm/scripts/check-wasm.mjs --json
```

*(If this skill was loaded from `.cursor/skills/wasm`, `.claude/skills/wasm`, `.windsurf/skills/wasm`, or `skills/wasm`, replace `.agents/skills/wasm` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`wasmBindgenCargoReady`, `targetFilesFound`, `wasmBindgenCheckedMulBounds`, `zeroCopyLinearMemoryPtrAccessors`, `inPlaceChunksExactMutation`, `noUnwrapOrPanicAcrossWasmBoundaryHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `wasmBindgenCargoReady`, `targetFilesFound`, `wasmBindgenCheckedMulBounds`, `zeroCopyLinearMemoryPtrAccessors`, `inPlaceChunksExactMutation`, or `noUnwrapOrPanicAcrossWasmBoundaryHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved WebAssembly manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/wasm/scripts/check-wasm.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect Rust `Cargo.toml` release size flags, linear-memory buffer boundaries, checked arithmetic guards, and Worker integration before building `.wasm` modules.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/wasm/scripts/check-wasm.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
