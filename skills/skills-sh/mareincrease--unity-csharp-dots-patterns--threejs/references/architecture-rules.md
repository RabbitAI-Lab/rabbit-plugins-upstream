# Three.js — Detailed Architecture Guide (TypeScript / Three.js r170, InstancedMesh Batching, ACESFilmic Color & GPU Disposal)

## 1. Draw-Call Batching & Zero-Allocation Render Loops

- Batch repeated scene geometry into a single `THREE.InstancedMesh` and reuse preallocated scratch `Object3D`, `Matrix4`, and `Color` instances outside `requestAnimationFrame` so animation frames allocate zero garbage.
- Clamp `renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))` so 3x-4x Retina and mobile displays never multiply fragment shader cost by 9x-16x.
- Set `renderer.outputColorSpace = THREE.SRGBColorSpace` and `renderer.toneMapping = THREE.ACESFilmicToneMapping` explicitly so PBR highlights do not clip harshly.
- Call `mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)` only when instance transforms change every frame; keep static batches as `StaticDrawUsage` and run `computeBoundingSphere()` after initial layout.
- Use `ResizeObserver` on the canvas container instead of `window.onresize` so split-pane layouts and sidebar toggles update camera aspect ratios accurately.

## 2. Deterministic GPU Disposal & Context-Loss Recovery

- Cancel the active `requestAnimationFrame` handle, disconnect `ResizeObserver`, and explicitly call `.dispose()` on every `BufferGeometry`, `Material`, `Texture`, `RenderTarget`, and `WebGLRenderer` during unmount.
- Listen for `webglcontextlost` (calling `event.preventDefault()`) and `webglcontextrestored` on `renderer.domElement` so GPU driver resets do not leave a permanently black canvas.
- Monitor `renderer.info.memory.geometries`, `textures`, and `renderer.info.render.calls` during scene transitions to prove zero GPU resource creep.
- Pause the animation loop when `document.hidden` is true or when the canvas scrolls out of view via `IntersectionObserver` to preserve laptop and mobile battery life.
- Share immutable `BufferGeometry` and `MeshStandardMaterial` instances across meshes whenever uniforms match, only cloning materials when distinct textures or shader defines are required.
