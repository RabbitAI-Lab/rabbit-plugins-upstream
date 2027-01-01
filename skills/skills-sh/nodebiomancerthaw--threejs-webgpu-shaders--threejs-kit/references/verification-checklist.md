# Three.js Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Repeated meshes batch into `InstancedMesh` with bounded instance ceilings and zero per-frame object allocations inside `requestAnimationFrame`.
- [ ] Renderer clamps DPR to `Math.min(devicePixelRatio, 2)` and explicitly configures `SRGBColorSpace` + `ACESFilmicToneMapping`.
- [ ] `ResizeObserver` guards against zero-area containers and `dispose()` cancels RAF, disconnects observers, and calls `.dispose()` on all GPU resources.

## 2. Runtime & Reliability Verification

- [ ] Repeated mount/unmount test confirms `renderer.info.memory.geometries` and `textures` return to zero with zero WebGL context leaks.
- [ ] 1,000-instance scene renders in a single `InstancedMesh` draw call at steady frame cadence under resize events.
- [ ] Tab-switch resume test verifies clamped `dt <= 0.05` prevents sudden rotation jumps.
