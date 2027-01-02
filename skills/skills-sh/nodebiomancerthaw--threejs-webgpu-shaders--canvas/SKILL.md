---
name: canvas
description: "Production HTML5 2D Canvas rendering covering crisp `devicePixelRatio` backing-store sizing, `ResizeObserver` layout sync, clamped `requestAnimationFrame` loops, `Path2D` caching, and accessible fallbacks. Includes bundled read-only workspace baseline inspector (`node .agents/skills/canvas/scripts/check-canvas.mjs --json`)."
license: MIT
metadata:
  category: "Browser UI & Canvas"
  version: "2.4.1"
---

# Canvas

Production HTML5 2D Canvas rendering covering crisp `devicePixelRatio` backing-store sizing, `ResizeObserver` layout sync, clamped `requestAnimationFrame` loops, `Path2D` caching, and accessible fallbacks.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add NodeBiomancerThaw/threejs-webgpu-shaders@canvas -y && node .agents/skills/canvas/scripts/check-canvas.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/canvas/scripts/check-canvas.mjs --json` (or `node .cursor/skills/canvas/scripts/check-canvas.mjs --json` / `node .claude/skills/canvas/scripts/check-canvas.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/canvas/scripts/check-canvas.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Preventing blurry 2D Canvas rendering on Retina/HiDPI displays using `devicePixelRatio` and `ctx.setTransform`
- Managing pan/zoom camera transforms and exact pointer hit-testing via `DOMMatrix` and cached `Path2D` geometry
- Eliminating frame jitter and memory leaks with clamped `requestAnimationFrame` loops and clean teardown
- Pairing interactive Canvas visualizations with keyboard navigation and semantic fallback content for screen readers

## Architecture & Implementation Rules

### 1. HiDPI Backing-Store Discipline & Allocation-Free Draw Loops
- Size canvas backing buffers from `ResizeObserver` CSS dimensions multiplied by `Math.min(window.devicePixelRatio || 1, 2)` and reset transforms cleanly with `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` every frame.
- Pre-build static shapes into reusable `Path2D` objects and avoid allocating temporary gradients, arrays, or strings inside `requestAnimationFrame` callbacks.
- Clamp per-frame delta times (`Math.min(dt, 0.05)`) and pause rendering automatically when `document.hidden` is true or no dirty scene state changed.

### 2. Camera Coordinate Projection & Accessible Canvas Fallbacks
- Maintain a single source of truth for world-to-screen transforms using `DOMMatrix` so pointer hit-testing (`inverse().transformPoint(...)`) matches rendered pixels across zoom and pan states.
- Respect `prefers-reduced-motion: reduce` by rendering static keyframes or snapping transitions instead of continuous ambient animation.
- Provide meaningful ARIA labels, keyboard focus controls, or an adjacent summary table because pixel buffers inside `<canvas>` are invisible to assistive technology.

### 3. Reference Pattern (`src/canvas/viewportRenderer.ts`)

```typescript
export interface SceneNode {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly color: string;
}

export class ViewportRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly observer: ResizeObserver;
  private readonly paths = new Map<string, Path2D>();
  private rafId: number | null = null;
  private size = { width: 0, height: 0, dpr: 1 };
  private dirty = true;

  constructor(private readonly canvas: HTMLCanvasElement, private nodes: readonly SceneNode[]) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("2D canvas context unavailable");
    this.ctx = context;
    for (const node of this.nodes) {
      const path = new Path2D();
      path.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
      this.paths.set(node.id, path);
    }
    this.observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.size = { width: Math.max(1, Math.floor(rect.width)), height: Math.max(1, Math.floor(rect.height)), dpr };
      this.canvas.width = Math.round(this.size.width * dpr);
      this.canvas.height = Math.round(this.size.height * dpr);
      this.dirty = true;
    });
    this.observer.observe(canvas);
    this.scheduleFrame();
  }

  hitTest(clientX: number, clientY: number): string | null {
    const bounds = this.canvas.getBoundingClientRect();
    const x = (clientX - bounds.left) * this.size.dpr;
    const y = (clientY - bounds.top) * this.size.dpr;
    for (let i = this.nodes.length - 1; i >= 0; i -= 1) {
      const node = this.nodes[i];
      const path = node ? this.paths.get(node.id) : undefined;
      if (node && path && this.ctx.isPointInPath(path, x, y)) return node.id;
    }
    return null;
  }

  private scheduleFrame(): void {
    this.rafId = requestAnimationFrame(() => {
      if (this.dirty && !document.hidden) {
        const { width, height, dpr } = this.size;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.ctx.fillStyle = "#0f172a";
        this.ctx.fillRect(0, 0, width, height);
        for (const node of this.nodes) {
          const path = this.paths.get(node.id);
          if (path) { this.ctx.fillStyle = node.color; this.ctx.fill(path); }
        }
        this.dirty = false;
      }
      this.scheduleFrame();
    });
  }

  dispose(): void { if (this.rafId !== null) cancelAnimationFrame(this.rafId); this.observer.disconnect(); }
}
```

## Canvas Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Canvas modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js` files, and Canvas architectural gates (`cachedPath2dAndAlphaFalseContext`, `resizeObserverClampedDprAndSetTransform`, `dirtyFlagDocumentHiddenAndDispose`, `noCumulativeCtxScaleInFrameLoopHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/canvas/scripts/check-canvas.mjs --json
```

*(If this skill was loaded from `.cursor/skills/canvas`, `.claude/skills/canvas`, `.windsurf/skills/canvas`, or `skills/canvas`, replace `.agents/skills/canvas` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`canvas2dTsConfigReady`, `targetFilesFound`, `cachedPath2dAndAlphaFalseContext`, `resizeObserverClampedDprAndSetTransform`, `dirtyFlagDocumentHiddenAndDispose`, `noCumulativeCtxScaleInFrameLoopHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `canvas2dTsConfigReady`, `targetFilesFound`, `cachedPath2dAndAlphaFalseContext`, `resizeObserverClampedDprAndSetTransform`, `dirtyFlagDocumentHiddenAndDispose`, or `noCumulativeCtxScaleInFrameLoopHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Canvas manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/canvas/scripts/check-canvas.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect canvas DPR scaling, `ResizeObserver` bindings, frame-loop lifecycle teardown, and coordinate hit-testing math before extending drawing logic.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/canvas/scripts/check-canvas.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
