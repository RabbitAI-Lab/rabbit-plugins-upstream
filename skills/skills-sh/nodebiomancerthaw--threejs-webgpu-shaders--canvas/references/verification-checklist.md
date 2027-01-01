# Canvas — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Backing buffer width/height synchronize with `ResizeObserver` and capped `devicePixelRatio`, applying `ctx.setTransform` cleanly.
- [ ] Static geometry uses cached `Path2D` objects and renders on demand via dirty flags rather than burning idle GPU frames.
- [ ] Canvas elements declare accessible descriptions and keyboard/fallback representations for non-visual users.

## 2. Runtime & Reliability Verification

- [ ] Resizing the viewport or moving across 1x and 2x displays keeps edges crisp and pointer hit-testing aligned to rendered geometry.
- [ ] Calling `dispose()` cancels active `requestAnimationFrame` callbacks and disconnects all `ResizeObserver` instances.
- [ ] Backgrounding the browser tab (`document.hidden`) halts canvas redraws without frame spikes on return.
