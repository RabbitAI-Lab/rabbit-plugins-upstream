# Three.js Kit — Detailed Architecture Guide (TypeScript / Three.js InstancedMesh, Bounded DPR, ACES Tone Mapping & GPU Disposal)

## 1. Draw-Call Batching, Zero Per-Frame Allocations & Color Pipeline

- Batch repeated scene geometry into `THREE.InstancedMesh` and reuse pre-allocated scratch `Object3D` / `Matrix4` instances inside `requestAnimationFrame` loops; never allocate `new THREE.Vector3()` or `new THREE.Matrix4()` per frame.
- Clamp `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))` so ultra-dense HiDPI displays do not quadruple fragment-shader fill cost unnecessarily.
- Configure `renderer.outputColorSpace = THREE.SRGBColorSpace` and `renderer.toneMapping = THREE.ACESFilmicToneMapping` explicitly for physically consistent lighting across monitors.
- Clamp frame delta time (`Math.min(dt, 0.05)`) inside animation loops so switching browser tabs never causes physics or orbital jump spikes on resume.
- Use compressed KTX2 / Basis textures and Draco-compressed glTF assets with explicit `LoadingManager` error handling on production scenes.

## 2. Responsive ResizeObserver Sync & Deterministic GPU Resource Disposal

- Observe the canvas container with `ResizeObserver`, guarding against zero-dimension hidden tabs (`width > 0 && height > 0`), and update both `camera.aspect` + `camera.updateProjectionMatrix()` and `renderer.setSize(width, height, false)`.
- Provide an explicit `dispose()` teardown method that cancels `requestAnimationFrame`, disconnects `ResizeObserver`, traverses scene meshes to call `.dispose()` on every geometry, material, and texture, and disposes the `WebGLRenderer`.
- Handle `webglcontextlost` with `event.preventDefault()` and clean recovery state so GPU resets on sleep/wake do not leave frozen black canvases.
- Inspect `renderer.info.memory` (`geometries`, `textures`) and `renderer.info.render.calls` during mount/unmount cycles to verify zero GPU buffer drift.
- Keep shadow map resolutions bounded (`1024` or `2048` max) and tighten directional light shadow camera frustums strictly around visible play space.
