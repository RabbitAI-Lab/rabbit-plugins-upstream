---
name: threejs
description: "Production Three.js 3D viewport engineering covering `InstancedMesh` draw-call collapsing, `ACESFilmicToneMapping` color management, DPR clamping, and deterministic GPU memory disposal. Includes bundled read-only workspace baseline inspector (`node .agents/skills/threejs/scripts/check-threejs.mjs --json`)."
license: MIT
metadata:
  category: "Browser 3D Graphics"
  version: "2.4.1"
---

# Three.js

Production Three.js 3D viewport engineering covering `InstancedMesh` draw-call collapsing, `ACESFilmicToneMapping` color management, DPR clamping, and deterministic GPU memory disposal.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add NodeBiomancerThaw/threejs-webgpu-shaders@threejs -y && node .agents/skills/threejs/scripts/check-threejs.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/threejs/scripts/check-threejs.mjs --json` (or `node .cursor/skills/threejs/scripts/check-threejs.mjs --json` / `node .claude/skills/threejs/scripts/check-threejs.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/threejs/scripts/check-threejs.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building high-FPS Three.js viewports using `InstancedMesh` to collapse thousands of objects into one draw call
- Eliminating WebGL memory leaks and context-loss crashes by disposing geometries, materials, textures, and renderers
- Configuring accurate physically based color management (`SRGBColorSpace`, `ACESFilmicToneMapping`) and DPR caps
- Integrating responsive `ResizeObserver` viewport sizing and zero-allocation animation loops in TypeScript

## Architecture & Implementation Rules

### 1. Draw-Call Batching & Zero-Allocation Render Loops
- Batch repeated scene geometry into a single `THREE.InstancedMesh` and reuse preallocated scratch `Object3D`, `Matrix4`, and `Color` instances outside `requestAnimationFrame` so animation frames allocate zero garbage.
- Clamp `renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))` so 3x-4x Retina and mobile displays never multiply fragment shader cost by 9x-16x.
- Set `renderer.outputColorSpace = THREE.SRGBColorSpace` and `renderer.toneMapping = THREE.ACESFilmicToneMapping` explicitly so PBR highlights do not clip harshly.

### 2. Deterministic GPU Disposal & Context-Loss Recovery
- Cancel the active `requestAnimationFrame` handle, disconnect `ResizeObserver`, and explicitly call `.dispose()` on every `BufferGeometry`, `Material`, `Texture`, `RenderTarget`, and `WebGLRenderer` during unmount.
- Listen for `webglcontextlost` (calling `event.preventDefault()`) and `webglcontextrestored` on `renderer.domElement` so GPU driver resets do not leave a permanently black canvas.
- Monitor `renderer.info.memory.geometries`, `textures`, and `renderer.info.render.calls` during scene transitions to prove zero GPU resource creep.

### 3. Reference Pattern (`src/scene/InstancedCityViewport.ts`)

```typescript
import * as THREE from 'three';

export interface TowerSpec { readonly x: number; readonly z: number; readonly height: number; }

export class InstancedCityViewport {
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  private readonly geometry = new THREE.BoxGeometry(0.85, 1, 0.85);
  private readonly material = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.2 });
  private readonly mesh: THREE.InstancedMesh;
  private readonly observer: ResizeObserver;
  private readonly clock = new THREE.Clock();
  private rafId = 0;
  private readonly onContextLost = (e: Event): void => { e.preventDefault(); cancelAnimationFrame(this.rafId); };
  private readonly onContextRestored = (): void => { this.clock.start(); this.tick(); };

  constructor(private readonly container: HTMLElement, towers: readonly TowerSpec[]) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);
    container.appendChild(this.renderer.domElement);
    this.camera.position.set(16, 14, 16);
    this.camera.lookAt(0, 1.5, 0);
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(12, 24, 10);
    this.scene.add(sun, new THREE.AmbientLight(0x94a3b8, 0.65));
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, towers.length);
    const scratch = new THREE.Object3D();
    towers.forEach((t, idx) => {
      scratch.position.set(t.x, t.height * 0.5, t.z);
      scratch.scale.set(1, Math.max(0.2, t.height), 1);
      scratch.updateMatrix();
      this.mesh.setMatrixAt(idx, scratch.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
    this.scene.add(this.mesh);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    this.resize();
    this.tick();
  }
  private resize(): void {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private tick = (): void => {
    this.rafId = requestAnimationFrame(this.tick);
    const delta = Math.min(this.clock.getDelta(), 0.1);
    this.mesh.rotation.y += 0.25 * delta;
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.observer.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.mesh.dispose(); this.geometry.dispose(); this.material.dispose();
    this.renderer.dispose(); this.renderer.domElement.remove();
  }
}
```

## Three.js Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Three.js modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, `vite.config.ts`, target `*.ts, *.tsx, *.js, *.mjs` files, and Three.js architectural gates (`instancedMeshBatching`, `srgbAndToneMappingPinned`, `gpuResourceDisposalWired`, `zeroFrameLoopObjectAllocHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/threejs/scripts/check-threejs.mjs --json
```

*(If this skill was loaded from `.cursor/skills/threejs`, `.claude/skills/threejs`, `.windsurf/skills/threejs`, or `skills/threejs`, replace `.agents/skills/threejs` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`threeWorkspaceConfigReady`, `targetFilesFound`, `instancedMeshBatching`, `srgbAndToneMappingPinned`, `gpuResourceDisposalWired`, `zeroFrameLoopObjectAllocHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `threeWorkspaceConfigReady`, `targetFilesFound`, `instancedMeshBatching`, `srgbAndToneMappingPinned`, `gpuResourceDisposalWired`, or `zeroFrameLoopObjectAllocHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Three.js manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/threejs/scripts/check-threejs.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit scene draw-call counts (`renderer.info.render.calls`), DPR scaling, and GPU teardown hooks before modifying Three.js viewports.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/threejs/scripts/check-threejs.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
