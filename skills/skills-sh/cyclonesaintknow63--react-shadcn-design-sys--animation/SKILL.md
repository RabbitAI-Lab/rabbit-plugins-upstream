---
name: animation
description: "Production UI and motion-graphics animation engineering enforcing compositor-only `transform`/`opacity` keyframes, physics-calibrated `linear()` spring curves, scroll-driven timelines, and reduced-motion accessibility. Includes bundled read-only workspace baseline inspector (`node .agents/skills/animation/scripts/check-animation.mjs --json`)."
license: MIT
metadata:
  category: "Motion And Animation"
  version: "2.4.4"
---

# Animation

Production UI and motion-graphics animation engineering enforcing compositor-only `transform`/`opacity` keyframes, physics-calibrated `linear()` spring curves, scroll-driven timelines, and reduced-motion accessibility.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-animation.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/animation/scripts/check-animation.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/animation/scripts/check-animation.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/animation`, `~/.claude/skills/animation`, `.cursor/skills/animation/scripts/check-animation.mjs`, or `.claude/skills/animation/scripts/check-animation.mjs`, execute `node "<skill-folder-path>/scripts/check-animation.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/animation/scripts/check-animation.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing 60/120 fps GPU-composited micro-interactions and motion systems with zero layout thrashing
- Authoring physics-calibrated CSS `linear()` spring easing curves and typed `@property` motion variables
- Implementing scroll-driven reveal animations with `animation-timeline: view()` and graceful feature queries
- Enforcing `prefers-reduced-motion: reduce` safety fallbacks across all interactive UI motion tokens

## Architecture & Implementation Rules

### 1. Compositor-Thread Exclusivity & Layer Memory Hygiene
- Animate only GPU-composited properties (`transform`, `opacity`, `clip-path`, and compositor-eligible `filter`); never keyframe layout-triggering geometry (`top`, `left`, `width`, `height`, `margin`, `padding`).
- Use `will-change: transform, opacity` sparingly and only on actively transitioning elements rather than permanently promoting entire lists onto VRAM-heavy compositor layers.
- Register custom numeric motion variables with `@property` (`syntax: '<number>'`, `inherits: false`) so progress tokens interpolate cleanly without reparsing fallback strings.

### 2. Physics-Calibrated Easing, Scroll Timelines & Accessibility Parity
- Replace generic `ease-in-out` curves with calibrated cubic-bezier or CSS `linear()` sampled spring tables matched to element mass and travel distance.
- Gate scroll-driven `animation-timeline: view()` rules inside `@supports (animation-timeline: view())` so browsers without Scroll-Driven Animations render visible final states by default.
- Provide an explicit `@media (prefers-reduced-motion: reduce)` override that swaps spatial translations and loops for instant or subtle opacity crossfades while preserving state visibility.

### 3. Reference Pattern (`src/motion/composited-motion.css`)

```css
@property --reveal-progress {
  syntax: "<number>";
  inherits: false;
  initial-value: 0;
}

:root {
  --motion-duration-enter: 280ms;
  --motion-duration-exit: 180ms;
  --motion-stagger-step: 36ms;
  --motion-spring-snappy: linear(
    0, 0.009, 0.035 2.1%, 0.141 4.4%, 0.723 12.9%, 0.938 16.7%,
    1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%,
    1.129 32.8%, 1.051 39.6%, 1.017 43.1%, 0.991, 0.977 51%,
    0.974 53.8%, 0.975 57.1%, 0.997 69.8%, 1.003 76.9%, 1.004 83.8%, 1
  );
  --motion-ease-exit: cubic-bezier(0.32, 0, 0.67, 0);
}

@keyframes card-enter {
  from {
    --reveal-progress: 0;
    opacity: 0;
    transform: translate3d(0, 20px, 0) scale(0.97);
  }
  to {
    --reveal-progress: 1;
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

.motion-card {
  contain: layout paint;
  transform-origin: 50% 60%;
  animation-name: card-enter;
  animation-duration: var(--motion-duration-enter);
  animation-timing-function: var(--motion-spring-snappy);
  animation-delay: calc(min(var(--stagger-index, 0), 8) * var(--motion-stagger-step));
  animation-fill-mode: both;
}

@supports (animation-timeline: view()) {
  .motion-card[data-scroll-reveal="true"] {
    animation-delay: 0ms;
    animation-timeline: view();
    animation-range: entry 10% cover 35%;
    animation-timing-function: linear;
  }
}

@media (prefers-reduced-motion: reduce) {
  .motion-card,
  .motion-card[data-scroll-reveal="true"] {
    animation-name: none;
    animation-timeline: auto;
    opacity: 1;
    transform: none;
    transition: opacity var(--motion-duration-exit) var(--motion-ease-exit);
  }
}
```

## Animation Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Animation modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `src/motion/composited-motion.css`, `styles/motion.css`, `package.json`, target `*.css` files, and Animation architectural gates (`typedCssPropertyAndLinearSpring`, `compositorOnlyKeyframesAndContain`, `supportsScrollTimelineAndReducedMotion`, `noLayoutThrashingKeyframePropsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/animation/scripts/check-animation.mjs --json
```

*(If this skill was loaded from `.cursor/skills/animation`, `.claude/skills/animation`, `.windsurf/skills/animation`, or `skills/animation`, replace `.agents/skills/animation` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`compositedMotionCssReady`, `targetFilesFound`, `typedCssPropertyAndLinearSpring`, `compositorOnlyKeyframesAndContain`, `supportsScrollTimelineAndReducedMotion`, `noLayoutThrashingKeyframePropsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `compositedMotionCssReady`, `targetFilesFound`, `typedCssPropertyAndLinearSpring`, `compositorOnlyKeyframesAndContain`, `supportsScrollTimelineAndReducedMotion`, or `noLayoutThrashingKeyframePropsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Animation manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/animation/scripts/check-animation.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit existing keyframes, transition declarations, and DevTools compositor layer counts before introducing new motion tokens.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/animation/scripts/check-animation.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
