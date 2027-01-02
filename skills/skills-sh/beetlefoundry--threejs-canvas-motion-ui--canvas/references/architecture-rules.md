# Canvas — Detailed Architecture Guide (HTML5 2D Canvas / HiDPI DPR Scaling, `ResizeObserver`, `requestAnimationFrame` & `Path2D`)

## 1. HiDPI Backing-Store Discipline & Allocation-Free Draw Loops

- Size canvas backing buffers from `ResizeObserver` CSS dimensions multiplied by `Math.min(window.devicePixelRatio || 1, 2)` and reset transforms cleanly with `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` every frame.
- Pre-build static shapes into reusable `Path2D` objects and avoid allocating temporary gradients, arrays, or strings inside `requestAnimationFrame` callbacks.
- Clamp per-frame delta times (`Math.min(dt, 0.05)`) and pause rendering automatically when `document.hidden` is true or no dirty scene state changed.
- Always cancel pending `requestAnimationFrame` IDs and disconnect `ResizeObserver` instances on unmount so background tabs never leak GPU backing textures.
- Batch identical `fillStyle`/`strokeStyle` draw calls together to minimize 2D context state switches on dense interactive scenes.

## 2. Camera Coordinate Projection & Accessible Canvas Fallbacks

- Maintain a single source of truth for world-to-screen transforms using `DOMMatrix` so pointer hit-testing (`inverse().transformPoint(...)`) matches rendered pixels across zoom and pan states.
- Respect `prefers-reduced-motion: reduce` by rendering static keyframes or snapping transitions instead of continuous ambient animation.
- Provide meaningful ARIA labels, keyboard focus controls, or an adjacent summary table because pixel buffers inside `<canvas>` are invisible to assistive technology.
- Offload heavy procedural pixel generation or chart rasterization to `OffscreenCanvas` inside a Web Worker when frame budgets exceed 8 ms on the main thread.
- Guard `canvas.getContext('2d')` null returns cleanly and handle WebGL/2D context loss events gracefully.
