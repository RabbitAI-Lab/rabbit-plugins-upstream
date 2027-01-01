# WebGL — Detailed Architecture Guide (GLSL ES 3.00 / WebGL2 Instanced Draw Calls, UBOs & Context-Loss Recovery)

## 1. GLSL ES 3.00 Precision, Instanced VAOs & `std140` UBO Discipline

- Target WebGL2 (`#version 300 es`) with explicit `precision highp float;` in fragment shaders where world positions, depth, or PBR roughness require full 32-bit stability.
- Batch repeated geometry with `gl.drawElementsInstanced` using Vertex Array Objects (`createVertexArray`) and per-instance `mat4` attributes (`vertexAttribDivisor(loc, 1)` across 4 consecutive attribute slots).
- Share per-frame camera and light matrices across programs via `layout(std140) uniform` Uniform Buffer Objects (`bindBufferBase`) rather than redundant per-program `uniformMatrix4fv` uploads.
- Compute world-space normals using the inverse-transpose upper 3x3 of the model matrix (`mat3(transpose(inverse(a_instance_model)))` or precomputed normal matrix) whenever instances carry non-uniform scale.
- Check `gl.getShaderParameter(s, gl.COMPILE_STATUS)` and `gl.getProgramParameter(p, gl.LINK_STATUS)` lazily after kicking off compilation (`KHR_parallel_shader_compile`) to avoid main-thread stalls.

## 2. Linear Lighting Pipeline, Framebuffer Hygiene & Context-Loss Resilience

- Upload albedo textures as `gl.SRGB8_ALPHA8` so hardware decodes to linear light automatically, accumulate lighting in linear HDR, and apply tone mapping plus sRGB encoding once at output.
- Handle `webglcontextlost` (`event.preventDefault()`) and `webglcontextrestored` by pausing `requestAnimationFrame`, invalidating stale GL handles, and deterministically recreating VAOs, UBOs, and textures.
- Delete shaders after linking, dispose unused buffers/textures/framebuffers via explicit `dispose()` lifecycles, and resize backing stores using `devicePixelRatio` clamped to `MAX_TEXTURE_SIZE`.
- Never call `gl.getError()` inside the hot render loop in production builds; gate strict GL error and `checkFramebufferStatus` assertions behind debug mode so GPU command queues stay pipelined.
- Use `gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)` explicitly before uploading tight non-4-byte-aligned single-channel masks or luminance textures.
