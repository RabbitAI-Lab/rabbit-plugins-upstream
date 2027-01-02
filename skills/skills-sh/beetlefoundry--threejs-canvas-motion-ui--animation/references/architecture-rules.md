# Animation — Detailed Architecture Guide (CSS / Compositor-Only Keyframes, @property Tokens & Scroll View Timelines)

## 1. Compositor-Thread Exclusivity & Layer Memory Hygiene

- Animate only GPU-composited properties (`transform`, `opacity`, `clip-path`, and compositor-eligible `filter`); never keyframe layout-triggering geometry (`top`, `left`, `width`, `height`, `margin`, `padding`).
- Use `will-change: transform, opacity` sparingly and only on actively transitioning elements rather than permanently promoting entire lists onto VRAM-heavy compositor layers.
- Register custom numeric motion variables with `@property` (`syntax: '<number>'`, `inherits: false`) so progress tokens interpolate cleanly without reparsing fallback strings.
- Keep entrance transitions between `180ms` and `360ms` and exit transitions 20-30% faster (`120ms`-`220ms`) so interfaces feel responsive without lingering visual drag.
- Isolate animated cards with `contain: layout paint` so transform or opacity mutations never invalidate ancestor paint trees.

## 2. Physics-Calibrated Easing, Scroll Timelines & Accessibility Parity

- Replace generic `ease-in-out` curves with calibrated cubic-bezier or CSS `linear()` sampled spring tables matched to element mass and travel distance.
- Gate scroll-driven `animation-timeline: view()` rules inside `@supports (animation-timeline: view())` so browsers without Scroll-Driven Animations render visible final states by default.
- Provide an explicit `@media (prefers-reduced-motion: reduce)` override that swaps spatial translations and loops for instant or subtle opacity crossfades while preserving state visibility.
- Stagger list reveals using bounded `--stagger-index` custom properties capped at `min(var(--stagger-index), 8) * 35ms` so large lists never stall for seconds.
- Audit every animation in Chrome DevTools Performance panel with 4x CPU throttling to verify zero purple Layout/Recalculate Style bars during active keyframes.
