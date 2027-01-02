# Unity — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] All pooled gameplay objects use `ObjectPool<T>` with `collectionCheck: true` and an explicit `maxSize` upper bound.
- [ ] Physics raycasts in `FixedUpdate` use `Physics.RaycastNonAlloc` with a preallocated `RaycastHit[]` buffer and explicit `LayerMask`.
- [ ] `OnDisable` releases every active pooled instance and clears tracking lists to avoid dangling objects on scene unload.

## 2. Runtime & Reliability Verification

- [ ] Unity Profiler records `0 B` in `GC.Alloc` during sustained `FixedUpdate` projectile bursts in a Development Build.
- [ ] High-speed projectiles never tunnel through thin colliders because swept ray distance scales with `shot.Velocity * Time.fixedDeltaTime`.
- [ ] Disabling and re-enabling the manager mid-burst leaves zero orphaned inactive transforms or double-release exceptions.
