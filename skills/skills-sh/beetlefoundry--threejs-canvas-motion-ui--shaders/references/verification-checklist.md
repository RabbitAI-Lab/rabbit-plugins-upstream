# Shaders — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] PBR fragment shader clamps `ndotv`, `alpha2`, and HDR outputs (`<= 65000.0`) so `RGBA16F` targets never accumulate `NaN`/`Inf`.
- [ ] Normal derivatives (`dFdx`/`dFdy`) and implicit-LOD texture lookups stay strictly in uniform control flow.
- [ ] Material channels pack AO, roughness, and metallic into a single ORM sample with energy-conserving `(1 - F) * (1 - metallic)` diffuse weighting.

## 2. Runtime & Reliability Verification

- [ ] `glslangValidator -V` (or `dxc`) compiles every shader stage cleanly to SPIR-V/DXIL with zero warnings.
- [ ] Grazing-angle and zero-roughness material sweeps in RenderDoc exhibit zero `NaN` pixels or energy-gain halos.
- [ ] High-curvature silhouettes remain shimmer-free under camera motion with specular anti-aliasing enabled.
