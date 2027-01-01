---
name: unity
description: "Production Unity C# engineering covering zero-allocation `Update`/`FixedUpdate` loops, `ObjectPool<T>` lifecycle management, `RaycastNonAlloc` spatial queries, and GC-spike elimination."
license: MIT
metadata:
  category: "Real-Time 3D Game Engines"
  version: "2.4.0"
---

# Unity

Production Unity C# engineering covering zero-allocation `Update`/`FixedUpdate` loops, `ObjectPool<T>` lifecycle management, `RaycastNonAlloc` spatial queries, and GC-spike elimination.

## When to Use

Apply this skill when working on tasks involving:

- Eliminating garbage-collection frame spikes in Unity gameplay loops via `ObjectPool<T>` and `NonAlloc` APIs
- Separating deterministic `FixedUpdate` physics integration from interpolated visual rendering in Unity 6
- Structuring decoupled `ScriptableObject` configs and cached component references without `FindObjectOfType`
- Profiling Unity CPU main-thread, draw-call batching, and managed heap allocations per frame

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-unity.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/unity/scripts/check-unity.mjs --json || node .claude/skills/unity/scripts/check-unity.mjs --json || node .cursor/skills/unity/scripts/check-unity.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/unity/scripts/check-unity.mjs`, `.claude/skills/unity/scripts/check-unity.mjs`, or `.cursor/skills/unity/scripts/check-unity.mjs`.)*

## Architecture & Implementation Rules

### 1. Zero-GC Hot Loops & Preallocated Physics Buffers
- Forbid per-frame heap allocations inside `Update`, `FixedUpdate`, and `LateUpdate`: eliminate LINQ queries, closure captures, string concatenation, and `new` arrays on hot paths.
- Replace `Physics.RaycastAll` / `OverlapSphere` with preallocated `RaycastHit[]` or `Collider[]` buffers passed to `RaycastNonAlloc` and `OverlapSphereNonAlloc`.
- Reuse transient entities (projectiles, VFX, audio sources) through `UnityEngine.Pool.ObjectPool<T>` with explicit `collectionCheck` and hard `maxSize` caps instead of calling `Instantiate` and `Destroy` mid-combat.

### 2. Deterministic Physics Step & Clean Lifecycle Teardown
- Drive all `Rigidbody` forces, velocity integration, and swept projectile collision checks strictly inside `FixedUpdate()` using `Time.fixedDeltaTime`, leaving camera smoothing and UI in `Update()`/`LateUpdate()`.
- Mirror every subscription registered in `OnEnable()` with an exact unsubscription in `OnDisable()`, and guard pool returns with an active flag to prevent double-release corruption.
- Store static tuning values in immutable `ScriptableObject` assets validated inside `OnValidate()` so designers iterate safely without mutating prefab code.

### 3. Reference Pattern (`Assets/Scripts/Gameplay/ProjectilePoolSystem.cs`)

```csharp
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Pool;

namespace MobileKit.Gameplay
{
    public sealed class ProjectilePoolSystem : MonoBehaviour
    {
        [SerializeField] private Transform projectilePrefab = null!;
        [SerializeField] private LayerMask hitLayers = ~0;
        [SerializeField, Min(1)] private int maxPoolSize = 128;

        private ObjectPool<Transform> _pool = null!;
        private readonly List<ActiveShot> _active = new(64);
        private readonly RaycastHit[] _hitBuffer = new RaycastHit[4];

        private struct ActiveShot { public Transform View; public Vector3 Position, Velocity; public float Life; }

        private void Awake()
        {
            _pool = new ObjectPool<Transform>(
                () => Instantiate(projectilePrefab, transform),
                t => t.gameObject.SetActive(true),
                t => t.gameObject.SetActive(false),
                t => Destroy(t.gameObject),
                collectionCheck: true, defaultCapacity: 32, maxSize: maxPoolSize);
        }

        public void Spawn(Vector3 origin, Vector3 velocity, float lifetimeSeconds)
        {
            Transform view = _pool.Get();
            view.SetPositionAndRotation(origin, Quaternion.LookRotation(velocity.normalized));
            _active.Add(new ActiveShot { View = view, Position = origin, Velocity = velocity, Life = lifetimeSeconds });
        }

        private void FixedUpdate()
        {
            float dt = Time.fixedDeltaTime;
            for (int i = _active.Count - 1; i >= 0; i--)
            {
                ActiveShot shot = _active[i];
                Vector3 step = shot.Velocity * dt;
                int hits = Physics.RaycastNonAlloc(shot.Position, step.normalized, _hitBuffer, step.magnitude, hitLayers, QueryTriggerInteraction.Ignore);
                shot.Life -= dt;
                if (hits > 0 || shot.Life <= 0f) { _pool.Release(shot.View); _active.RemoveAt(i); continue; }
                shot.Position += step;
                shot.View.position = shot.Position;
                _active[i] = shot;
            }
        }

        private void OnDisable()
        {
            for (int i = _active.Count - 1; i >= 0; i--) _pool.Release(_active[i].View);
            _active.Clear();
        }
    }
}
```

## Unity Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Unity modules, use the bundled read-only workspace inspector to inspect `Packages/manifest.json`, `ProjectSettings/ProjectVersion.txt`, target `*.cs` files, and Unity architectural gates (`objectPoolWithCollectionCheckAndMaxSize`, `preallocatedRaycastNonAllocInFixedUpdate`, `onDisablePoolReleaseAndClear`, `noGetComponentOrAllocatingRaycastInUpdateHygiene`) before modifying files:

```console
node .agents/skills/unity/scripts/check-unity.mjs --json
```

*(If loaded from `.cursor/skills/unity` or `.claude/skills/unity`, run the corresponding `scripts/check-unity.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`unityProjectAndManifestReady`, `targetFilesFound`, `objectPoolWithCollectionCheckAndMaxSize`, `preallocatedRaycastNonAllocInFixedUpdate`, `onDisablePoolReleaseAndClear`, `noGetComponentOrAllocatingRaycastInUpdateHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `unityProjectAndManifestReady`, `targetFilesFound`, `objectPoolWithCollectionCheckAndMaxSize`, `preallocatedRaycastNonAllocInFixedUpdate`, `onDisablePoolReleaseAndClear`, or `noGetComponentOrAllocatingRaycastInUpdateHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Unity manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect Unity version, Render Pipeline asset (URP/HDRP), physics `Fixed Timestep`, and allocation hotspots before modifying gameplay scripts. Run `node .agents/skills/unity/scripts/check-unity.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/unity/scripts/check-unity.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
