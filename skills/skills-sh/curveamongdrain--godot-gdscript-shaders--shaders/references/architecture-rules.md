# Shaders — Detailed Architecture Guide (GLSL 450 / HLSL Physically Based Rendering (Cook-Torrance GGX & Specular AA))

## 1. Energy-Conserving GGX BRDF, Specular Anti-Aliasing & NaN Hygiene

- Use the height-correlated Smith-GGX visibility term (`V_SmithGGXCorrelated`) paired with Trowbridge-Reitz `D_GGX` and `F_Schlick` so specular energy never exceeds incident light at grazing angles.
- Apply screen-space geometric specular anti-aliasing using normal derivatives (`dFdx(N)` / `dFdy(N)`) to clamp minimum perceptual roughness on high-curvature silhouettes and prevent pixel shimmer.
- Clamp `ndotv = max(dot(N, V), 1e-4)` and roughness `alpha = max(r * r, 0.002)` so half-vector normalization and GGX denominators can never produce `NaN` or `Inf` fireflies in bloom/TAA buffers.
- Keep `F0 = mix(vec3(0.04), albedo, metallic)` and attenuate diffuse energy by `(1.0 - F) * (1.0 - metallic)` so conductors carry zero diffuse reflectance and dielectrics conserve energy.
- In HDR post-processing chains, guard bright emissives and sanitize fragment outputs before writing to `RGBA16F` targets where `half` max is `65504.0`.

## 2. Low-Divergence ALU Packing, Derivatives & Cross-Compiler Verification

- Keep `dFdx`/`dFdy` and implicit-LOD `texture()` calls strictly outside non-uniform dynamic branches so 2x2 pixel-quad derivatives remain well-defined across GPU architectures.
- Replace costly `pow(x, 5.0)` calls in Schlick Fresnel with multiplications (`x2 = x * x; x2 * x2 * x`) and pre-pack scalar material maps (AO, roughness, metallic) into a single ORM texture sample.
- Compile shaders offline through `glslangValidator -V` (SPIR-V) or `dxc` in CI to catch precision mismatches, uninitialized outputs, and dead bindings before runtime.
- Avoid `discard` in opaque PBR materials because alpha-test discards disable hardware early-Z (`EarlyZ`) rejection; split masked foliage into a dedicated alpha-cutout pass.
- Profile register pressure (`VGPR` occupancy) with RenderDoc or Radeon GPU Analyzer when adding multi-light loops or parallax occlusion steps.
