# Animation — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every `@keyframes` block animates strictly `transform`, `opacity`, or `clip-path` with zero layout-property mutations.
- [ ] Scroll-driven `animation-timeline: view()` rules sit inside `@supports` feature queries with visible fallback styling.
- [ ] `@media (prefers-reduced-motion: reduce)` disables spatial transforms and infinite loops while leaving content readable.

## 2. Runtime & Reliability Verification

- [ ] Performance trace under 4x CPU throttling confirms zero dropped frames and zero mid-animation Layout recalculations.
- [ ] Staggered lists of 50+ items cap total reveal delay under 300ms via `min(var(--stagger-index), 8)`.
- [ ] Enabling OS-level Reduce Motion switches transitions to clean opacity fades with zero frozen `opacity: 0` elements.
