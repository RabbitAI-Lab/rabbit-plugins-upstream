# Unity — Detailed Architecture Guide (C# / Unity 6, ObjectPool Zero-GC Loops, NonAlloc Physics & Deterministic FixedUpdate)

## 1. Zero-GC Hot Loops & Preallocated Physics Buffers

- Forbid per-frame heap allocations inside `Update`, `FixedUpdate`, and `LateUpdate`: eliminate LINQ queries, closure captures, string concatenation, and `new` arrays on hot paths.
- Replace `Physics.RaycastAll` / `OverlapSphere` with preallocated `RaycastHit[]` or `Collider[]` buffers passed to `RaycastNonAlloc` and `OverlapSphereNonAlloc`.
- Reuse transient entities (projectiles, VFX, audio sources) through `UnityEngine.Pool.ObjectPool<T>` with explicit `collectionCheck` and hard `maxSize` caps instead of calling `Instantiate` and `Destroy` mid-combat.
- Cache `Transform`, `Rigidbody`, `MaterialPropertyBlock`, and `Shader.PropertyToID` handles in `Awake()` so hot loops never hash strings or invoke native component lookups.
- Pass `QueryTriggerInteraction` and explicit `LayerMask` bitmasks to every physics cast so queries skip irrelevant world geometry.

## 2. Deterministic Physics Step & Clean Lifecycle Teardown

- Drive all `Rigidbody` forces, velocity integration, and swept projectile collision checks strictly inside `FixedUpdate()` using `Time.fixedDeltaTime`, leaving camera smoothing and UI in `Update()`/`LateUpdate()`.
- Mirror every subscription registered in `OnEnable()` with an exact unsubscription in `OnDisable()`, and guard pool returns with an active flag to prevent double-release corruption.
- Store static tuning values in immutable `ScriptableObject` assets validated inside `OnValidate()` so designers iterate safely without mutating prefab code.
- Use `SRP Batcher`-compatible shaders and `MaterialPropertyBlock` overrides rather than reading `renderer.material`, which silently clones materials and breaks batching.
- Verify zero per-frame managed allocations with the Unity Profiler `GC.Alloc` column in a Standalone Development Build rather than inside the Editor.
