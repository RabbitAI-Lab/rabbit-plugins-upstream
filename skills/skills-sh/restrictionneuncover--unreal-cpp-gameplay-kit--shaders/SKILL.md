---
name: shaders
description: "Production GPU fragment shader authoring in GLSL/HLSL covering energy-conserving Cook-Torrance GGX BRDFs, `dFdx`/`dFdy` geometric specular anti-aliasing, NaN-safe denominators, and low-divergence math. Includes bundled read-only workspace baseline inspector (`node .agents/skills/shaders/scripts/check-shaders.mjs --json`)."
license: MIT
metadata:
  category: "Web 3d And Shaders"
  version: "2.4.1"
---

# Shaders

Production GPU fragment shader authoring in GLSL/HLSL covering energy-conserving Cook-Torrance GGX BRDFs, `dFdx`/`dFdy` geometric specular anti-aliasing, NaN-safe denominators, and low-divergence math.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add Restrictionneuncover/unreal-cpp-gameplay-kit@shaders -y && node .agents/skills/shaders/scripts/check-shaders.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/shaders/scripts/check-shaders.mjs --json` (or `node .cursor/skills/shaders/scripts/check-shaders.mjs --json` / `node .claude/skills/shaders/scripts/check-shaders.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/shaders/scripts/check-shaders.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Writing physically based GLSL/HLSL fragment shaders (GGX NDF, Smith height-correlated visibility, Fresnel-Schlick)
- Eliminating specular aliasing shimmer, firefly NaNs/Infs, and banding in real-time PBR materials
- Reducing VGPR pressure, branch divergence, and redundant transcendental math in hot fragment stages
- Validating cross-API GLSL/HLSL portability with `glslangValidator`, `dxc`, and SPIR-V reflection

## Architecture & Implementation Rules

### 1. Energy-Conserving GGX BRDF, Specular Anti-Aliasing & NaN Hygiene
- Use the height-correlated Smith-GGX visibility term (`V_SmithGGXCorrelated`) paired with Trowbridge-Reitz `D_GGX` and `F_Schlick` so specular energy never exceeds incident light at grazing angles.
- Apply screen-space geometric specular anti-aliasing using normal derivatives (`dFdx(N)` / `dFdy(N)`) to clamp minimum perceptual roughness on high-curvature silhouettes and prevent pixel shimmer.
- Clamp `ndotv = max(dot(N, V), 1e-4)` and roughness `alpha = max(r * r, 0.002)` so half-vector normalization and GGX denominators can never produce `NaN` or `Inf` fireflies in bloom/TAA buffers.

### 2. Low-Divergence ALU Packing, Derivatives & Cross-Compiler Verification
- Keep `dFdx`/`dFdy` and implicit-LOD `texture()` calls strictly outside non-uniform dynamic branches so 2x2 pixel-quad derivatives remain well-defined across GPU architectures.
- Replace costly `pow(x, 5.0)` calls in Schlick Fresnel with multiplications (`x2 = x * x; x2 * x2 * x`) and pre-pack scalar material maps (AO, roughness, metallic) into a single ORM texture sample.
- Compile shaders offline through `glslangValidator -V` (SPIR-V) or `dxc` in CI to catch precision mismatches, uninitialized outputs, and dead bindings before runtime.

### 3. Reference Pattern (`shaders/ggx_pbr_fragment.frag`)

```glsl
#version 450

layout(location = 0) in vec3 v_world_pos;
layout(location = 1) in vec3 v_world_normal;
layout(location = 2) in vec2 v_uv;

layout(set = 0, binding = 0) uniform FrameUniforms {
    vec4 camera_pos;
    vec4 light_dir_intensity;
    vec4 light_color_ambient;
} u_frame;

layout(set = 1, binding = 0) uniform sampler2D u_albedo_map;
layout(set = 1, binding = 1) uniform sampler2D u_orm_map;
layout(location = 0) out vec4 o_hdr_color;

const float PI = 3.14159265359;

float geometric_specular_aa(vec3 world_normal, float roughness) {
    vec3 dndu = dFdx(world_normal);
    vec3 dndv = dFdy(world_normal);
    float variance = 0.25 * (dot(dndu, dndu) + dot(dndv, dndv));
    return sqrt(clamp(roughness * roughness + min(2.0 * variance, 0.18), 0.002, 1.0));
}

float distribution_ggx(float ndoth, float alpha2) {
    float denom = ndoth * ndoth * (alpha2 - 1.0) + 1.0;
    return alpha2 / max(PI * denom * denom, 1e-6);
}

float visibility_smith_ggx_correlated(float ndotv, float ndotl, float alpha2) {
    float ggx_v = ndotl * sqrt(ndotv * ndotv * (1.0 - alpha2) + alpha2);
    float ggx_l = ndotv * sqrt(ndotl * ndotl * (1.0 - alpha2) + alpha2);
    return 0.5 / max(ggx_v + ggx_l, 1e-5);
}

vec3 fresnel_schlick(float vdot_h, vec3 f0) {
    float m = clamp(1.0 - vdot_h, 0.0, 1.0);
    float m2 = m * m;
    return f0 + (vec3(1.0) - f0) * (m2 * m2 * m);
}

void main() {
    vec3 N = normalize(v_world_normal);
    vec3 V = normalize(u_frame.camera_pos.xyz - v_world_pos);
    vec3 L = normalize(u_frame.light_dir_intensity.xyz);
    vec3 H = normalize(V + L);

    vec3 albedo = texture(u_albedo_map, v_uv).rgb;
    vec3 orm = texture(u_orm_map, v_uv).rgb;
    float roughness = geometric_specular_aa(N, clamp(orm.g, 0.045, 1.0));
    float metallic = clamp(orm.b, 0.0, 1.0);

    float ndotv = max(dot(N, V), 1e-4);
    float ndotl = max(dot(N, L), 0.0);
    float a = roughness * roughness;
    float alpha2 = max(a * a, 1e-6);

    vec3 F = fresnel_schlick(max(dot(V, H), 0.0), mix(vec3(0.04), albedo, metallic));
    float D = distribution_ggx(max(dot(N, H), 0.0), alpha2);
    float Vis = visibility_smith_ggx_correlated(ndotv, ndotl, alpha2);
    vec3 brdf = (vec3(1.0) - F) * (1.0 - metallic) * (albedo / PI) + (D * Vis) * F;
    vec3 direct = brdf * u_frame.light_color_ambient.rgb * u_frame.light_dir_intensity.w * ndotl;
    o_hdr_color = vec4(min(direct + albedo * orm.r * u_frame.light_color_ambient.a, vec3(65000.0)), 1.0);
}
```

## Shaders Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Shaders modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `shaders/ggx_pbr_fragment.frag`, `package.json`, target `*.frag, *.glsl, *.hlsl` files, and Shaders architectural gates (`specularGeometricAntiAliasing`, `ggxNdfAndHeightCorrelatedSmith`, `ormPackingAndHdrOutputClamp`, `noUnclampedZeroRoughnessDivideHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/shaders/scripts/check-shaders.mjs --json
```

*(If this skill was loaded from `.cursor/skills/shaders`, `.claude/skills/shaders`, `.windsurf/skills/shaders`, or `skills/shaders`, replace `.agents/skills/shaders` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`pbrShaderWorkspaceReady`, `targetFilesFound`, `specularGeometricAntiAliasing`, `ggxNdfAndHeightCorrelatedSmith`, `ormPackingAndHdrOutputClamp`, `noUnclampedZeroRoughnessDivideHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `pbrShaderWorkspaceReady`, `targetFilesFound`, `specularGeometricAntiAliasing`, `ggxNdfAndHeightCorrelatedSmith`, `ormPackingAndHdrOutputClamp`, or `noUnclampedZeroRoughnessDivideHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Shaders manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/shaders/scripts/check-shaders.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect GLSL/HLSL descriptor bindings, roughness/normal derivative handling, NaN clamps, and color-space contracts before editing shader stages.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/shaders/scripts/check-shaders.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
