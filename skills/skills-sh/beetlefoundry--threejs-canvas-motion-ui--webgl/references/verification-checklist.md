# WebGL — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] All shaders declare `#version 300 es`, explicit float precision, and `std140`-aligned UBO blocks matching host `Float32Array` layouts.
- [ ] Instanced `mat4` vertex attributes bind four sequential attribute locations with `vertexAttribDivisor(..., 1)` inside a dedicated VAO.
- [ ] Canvas lifecycle registers `webglcontextlost` / `webglcontextrestored` handlers and explicit `.dispose()` cleanup.

## 2. Runtime & Reliability Verification

- [ ] Simulated `WEBGL_lose_context` lose/restore cycle recovers rendering cleanly with zero WebGL console warnings.
- [ ] Non-uniformly scaled instances preserve accurate specular highlights without dark or inverted normals.
- [ ] Repeated mount/unmount cycles maintain flat GPU buffer and texture handle counts.
