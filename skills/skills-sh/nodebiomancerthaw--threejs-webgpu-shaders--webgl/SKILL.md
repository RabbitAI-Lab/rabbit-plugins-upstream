---
name: webgl
description: "Production WebGL2 and GLSL ES 3.00 rendering patterns covering `std140` Uniform Buffer Objects, hardware instancing via VAOs, linear-to-sRGB pipelines, and `webglcontextlost` resource recovery. Includes bundled read-only workspace baseline inspector (`node .agents/skills/webgl/scripts/check-webgl.mjs --json`)."
license: MIT
metadata:
  category: "Web 3d And Shaders"
  version: "2.4.1"
---

# WebGL

Production WebGL2 and GLSL ES 3.00 rendering patterns covering `std140` Uniform Buffer Objects, hardware instancing via VAOs, linear-to-sRGB pipelines, and `webglcontextlost` resource recovery.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add NodeBiomancerThaw/threejs-webgpu-shaders@webgl -y && node .agents/skills/webgl/scripts/check-webgl.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/webgl/scripts/check-webgl.mjs --json` (or `node .cursor/skills/webgl/scripts/check-webgl.mjs --json` / `node .claude/skills/webgl/scripts/check-webgl.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/webgl/scripts/check-webgl.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Writing WebGL2 GLSL ES 3.00 (`#version 300 es`) instanced vertex/fragment shaders and VAO pipelines
- Reducing draw-call overhead using `drawElementsInstanced`, `vertexAttribDivisor`, and `std140` UBOs
- Preventing GPU memory leaks, precision artifacts on mobile GPUs, and broken canvases after `webglcontextlost`
- Fixing washed-out gamma, non-uniform scale normal distortion, or framebuffer completeness errors in WebGL2

## Architecture & Implementation Rules

### 1. GLSL ES 3.00 Precision, Instanced VAOs & `std140` UBO Discipline
- Target WebGL2 (`#version 300 es`) with explicit `precision highp float;` in fragment shaders where world positions, depth, or PBR roughness require full 32-bit stability.
- Batch repeated geometry with `gl.drawElementsInstanced` using Vertex Array Objects (`createVertexArray`) and per-instance `mat4` attributes (`vertexAttribDivisor(loc, 1)` across 4 consecutive attribute slots).
- Share per-frame camera and light matrices across programs via `layout(std140) uniform` Uniform Buffer Objects (`bindBufferBase`) rather than redundant per-program `uniformMatrix4fv` uploads.

### 2. Linear Lighting Pipeline, Framebuffer Hygiene & Context-Loss Resilience
- Upload albedo textures as `gl.SRGB8_ALPHA8` so hardware decodes to linear light automatically, accumulate lighting in linear HDR, and apply tone mapping plus sRGB encoding once at output.
- Handle `webglcontextlost` (`event.preventDefault()`) and `webglcontextrestored` by pausing `requestAnimationFrame`, invalidating stale GL handles, and deterministically recreating VAOs, UBOs, and textures.
- Delete shaders after linking, dispose unused buffers/textures/framebuffers via explicit `dispose()` lifecycles, and resize backing stores using `devicePixelRatio` clamped to `MAX_TEXTURE_SIZE`.

### 3. Reference Pattern (`shaders/instanced_lit_webgl2.glsl`)

```glsl
#version 300 es
precision highp float;

layout(std140) uniform CameraBlock {
    mat4 u_view_proj;
    vec4 u_camera_pos_exposure;
    vec4 u_sun_dir_intensity;
    vec4 u_sun_color_ambient;
};

#ifdef VERTEX_SHADER
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec3 a_normal;
layout(location = 2) in vec2 a_uv;
layout(location = 3) in mat4 a_instance_model;
layout(location = 7) in vec4 a_instance_albedo_roughness;

out vec3 v_world_pos;
out vec3 v_world_normal;
out vec2 v_uv;
out vec4 v_albedo_roughness;

void main() {
    vec4 world_pos = a_instance_model * vec4(a_position, 1.0);
    mat3 normal_mat = transpose(inverse(mat3(a_instance_model)));
    v_world_pos = world_pos.xyz;
    v_world_normal = normalize(normal_mat * a_normal);
    v_uv = a_uv;
    v_albedo_roughness = a_instance_albedo_roughness;
    gl_Position = u_view_proj * world_pos;
}
#else
in vec3 v_world_pos;
in vec3 v_world_normal;
in vec2 v_uv;
in vec4 v_albedo_roughness;

out vec4 o_frag_color;

vec3 aces_tonemap(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
    vec3 N = normalize(v_world_normal);
    vec3 V = normalize(u_camera_pos_exposure.xyz - v_world_pos);
    vec3 L = normalize(u_sun_dir_intensity.xyz);
    vec3 H = normalize(V + L);

    float ndotl = max(dot(N, L), 0.0);
    float ndoth = max(dot(N, H), 0.0);
    float roughness = clamp(v_albedo_roughness.a, 0.05, 1.0);
    float shininess = mix(128.0, 8.0, roughness * roughness);
    vec3 spec = vec3(0.04) * pow(ndoth, shininess) * (shininess + 8.0) * 0.0397887;
    vec3 diffuse = v_albedo_roughness.rgb * 0.3183099;
    vec3 radiance = u_sun_color_ambient.rgb * u_sun_dir_intensity.w;
    vec3 color = (diffuse + spec) * radiance * ndotl + v_albedo_roughness.rgb * u_sun_color_ambient.a;
    vec3 mapped = aces_tonemap(color * u_camera_pos_exposure.w);
    o_frag_color = vec4(pow(mapped, vec3(1.0 / 2.2)), 1.0);
}
#endif
```

## WebGL Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing WebGL modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `shaders/instanced_lit_webgl2.glsl`, `package.json`, `tsconfig.json`, target `*.glsl, *.vert, *.frag` files, and WebGL architectural gates (`glslEs300AndStd140CameraBlock`, `instancedMat4VertexAttributes`, `acesTonemapAndGammaEncoding`, `noLegacyGlsl100VaryingOrAttributeHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/webgl/scripts/check-webgl.mjs --json
```

*(If this skill was loaded from `.cursor/skills/webgl`, `.claude/skills/webgl`, `.windsurf/skills/webgl`, or `skills/webgl`, replace `.agents/skills/webgl` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`webglShaderWorkspaceReady`, `targetFilesFound`, `glslEs300AndStd140CameraBlock`, `instancedMat4VertexAttributes`, `acesTonemapAndGammaEncoding`, `noLegacyGlsl100VaryingOrAttributeHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `webglShaderWorkspaceReady`, `targetFilesFound`, `glslEs300AndStd140CameraBlock`, `instancedMat4VertexAttributes`, `acesTonemapAndGammaEncoding`, or `noLegacyGlsl100VaryingOrAttributeHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved WebGL manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/webgl/scripts/check-webgl.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect WebGL2 shader `#version 300 es` precision qualifiers, `std140` UBO offsets, VAO instancing divisors, and context-loss listeners before editing draw code.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/webgl/scripts/check-webgl.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
