---
name: threejs-kit
description: "Production Three.js 3D graphics kit implementing batched `InstancedMesh` rendering, clamped pixel-ratio sizing, `ACESFilmicToneMapping` + `SRGBColorSpace` color management, and leak-free GPU `.dispose()` teardown. Includes bundled read-only workspace baseline inspector (`node .agents/skills/threejs-kit/scripts/check-threejs-kit.mjs --json`)."
license: MIT
metadata:
  category: "3D Web Graphics & WebGL/WebGPU"
  version: "2.4.1"
---

# Three.js Kit

Production Three.js 3D graphics kit implementing batched `InstancedMesh` rendering, clamped pixel-ratio sizing, `ACESFilmicToneMapping` + `SRGBColorSpace` color management, and leak-free GPU `.dispose()` teardown.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add NodeBiomancerThaw/threejs-webgpu-shaders@threejs-kit -y && node .agents/skills/threejs-kit/scripts/check-threejs-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/threejs-kit/scripts/check-threejs-kit.mjs --json` (or `node .cursor/skills/threejs-kit/scripts/check-threejs-kit.mjs --json` / `node .claude/skills/threejs-kit/scripts/check-threejs-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/threejs-kit/scripts/check-threejs-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Rendering thousands of repeated 3D meshes at 60 fps using Three.js `InstancedMesh` and reusable scratch matrices
- Eliminating WebGL GPU memory leaks in SPA route transitions by deterministically disposing geometries, materials, textures, and renderer contexts
- Configuring accurate color pipelines (`SRGBColorSpace`, `ACESFilmicToneMapping`) and clamped DPR (`Math.min(devicePixelRatio, 2)`)
- Synchronizing camera aspect ratios and renderer buffers responsively via `ResizeObserver` without layout thrash

## Architecture & Implementation Rules

### 1. Draw-Call Batching, Zero Per-Frame Allocations & Color Pipeline
- Batch repeated scene geometry into `THREE.InstancedMesh` and reuse pre-allocated scratch `Object3D` / `Matrix4` instances inside `requestAnimationFrame` loops; never allocate `new THREE.Vector3()` or `new THREE.Matrix4()` per frame.
- Clamp `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))` so ultra-dense HiDPI displays do not quadruple fragment-shader fill cost unnecessarily.
- Configure `renderer.outputColorSpace = THREE.SRGBColorSpace` and `renderer.toneMapping = THREE.ACESFilmicToneMapping` explicitly for physically consistent lighting across monitors.

### 2. Responsive ResizeObserver Sync & Deterministic GPU Resource Disposal
- Observe the canvas container with `ResizeObserver`, guarding against zero-dimension hidden tabs (`width > 0 && height > 0`), and update both `camera.aspect` + `camera.updateProjectionMatrix()` and `renderer.setSize(width, height, false)`.
- Provide an explicit `dispose()` teardown method that cancels `requestAnimationFrame`, disconnects `ResizeObserver`, traverses scene meshes to call `.dispose()` on every geometry, material, and texture, and disposes the `WebGLRenderer`.
- Handle `webglcontextlost` with `event.preventDefault()` and clean recovery state so GPU resets on sleep/wake do not leave frozen black canvases.

### 3. Reference Pattern (`src/scene/instancedSceneController.ts`)

```typescript
import * as THREE from "three";

export interface InstancedSceneHandle {
  readonly start: () => void;
  readonly dispose: () => void;
}

export function createInstancedScene(container: HTMLElement, instanceCount: number): InstancedSceneHandle {
  const safeCount = Math.min(Math.max(instanceCount, 1), 10_000);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  camera.position.set(0, 8, 22);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const light = new THREE.DirectionalLight(0xffffff, 2.2);
  light.position.set(10, 18, 12);
  scene.add(light, new THREE.AmbientLight(0x8fa8c8, 0.6));

  const geometry = new THREE.BoxGeometry(0.6, 0.6, 0.6);
  const material = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.2 });
  const mesh = new THREE.InstancedMesh(geometry, material, safeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < safeCount; i += 1) {
    dummy.position.set(((i % 25) - 12) * 0.9, Math.floor(i / 25) * 0.9 - 4, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = container;
    if (width <= 0 || height <= 0) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  let rafId = 0;
  let lastTime = performance.now();
  const renderFrame = (now: number) => {
    rafId = requestAnimationFrame(renderFrame);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    mesh.rotation.y += dt * 0.35;
    renderer.render(scene, camera);
  };

  return {
    start: () => { if (!rafId) rafId = requestAnimationFrame(renderFrame); },
    dispose: () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      mesh.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
```

## Three.js Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Three.js Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, `vite.config.ts`, target `*.ts, *.tsx, *.js, *.mjs` files, and Three.js Kit architectural gates (`boundedInstanceCountAndDummyMatrixSetup`, `clampedDprSrgbAndAcesToneMapping`, `completeHandleDisposeTeardown`, `noRenderLoopObject3dAllocationInThreeKitHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/threejs-kit/scripts/check-threejs-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/threejs-kit`, `.claude/skills/threejs-kit`, `.windsurf/skills/threejs-kit`, or `skills/threejs-kit`, replace `.agents/skills/threejs-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`threejsKitWorkspaceConfigReady`, `targetFilesFound`, `boundedInstanceCountAndDummyMatrixSetup`, `clampedDprSrgbAndAcesToneMapping`, `completeHandleDisposeTeardown`, `noRenderLoopObject3dAllocationInThreeKitHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `threejsKitWorkspaceConfigReady`, `targetFilesFound`, `boundedInstanceCountAndDummyMatrixSetup`, `clampedDprSrgbAndAcesToneMapping`, `completeHandleDisposeTeardown`, or `noRenderLoopObject3dAllocationInThreeKitHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Three.js Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/threejs-kit/scripts/check-threejs-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect draw-call count (`renderer.info.render.calls`), DPR bounds, color-space configuration, and `.dispose()` lifecycle hooks before adding 3D scene elements.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/threejs-kit/scripts/check-threejs-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
