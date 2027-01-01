# Three.js — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Repeated geometry renders through `THREE.InstancedMesh` with scratch `Object3D` transforms allocated outside the frame loop.
- [ ] Renderer pins `outputColorSpace = THREE.SRGBColorSpace`, `ACESFilmicToneMapping`, and DPR clamped to `<= 2`.
- [ ] `dispose()` cancels `requestAnimationFrame`, disconnects `ResizeObserver`, and disposes instanced mesh, geometry, material, renderer, and canvas.

## 2. Runtime & Reliability Verification

- [ ] Mounting and unmounting the viewport 20 times in Chrome DevTools leaves `renderer.info.memory` and WebGL context counts flat.
- [ ] Rendering 1,000 towers stays at `1` instanced draw call and 60fps on integrated GPU laptops.
- [ ] Resizing the host container updates camera projection aspect cleanly without canvas distortion or scrollbars.
