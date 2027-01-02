---
name: ai-3d-generator
description: "Generate 3D models, rig characters and make PBR materials with the belt CLI. Models: Tripo 3.1, Meshy 7.1, Hunyuan 3D 3.1, Rodin Gen-2.5, HunyuanImage-to-3D 2, Rodin 3D Generator. Rigging: Tripo Auto Rig, Hunyuan 3D Auto Rigging, TokenRig. Materials: PATINA text-to-material, image-to-material, extract-material. Capabilities: text/image/multiview-to-3D, 8K PBR textures, quad and low-poly topology, part segmentation, auto rigging, preset animations, tiling PBR maps. Use for: game assets, 3D printing, AR/VR models, product visualization, character rigging, texture libraries. Triggers: 3d model, text to 3d, image to 3d, 3d generation, 3d asset, glb, fbx, obj, stl, usdz, mesh generation, tripo, meshy, hunyuan 3d, rodin, hyper3d, auto rig, rigging, skinning, mixamo, pbr material, pbr texture, seamless texture, tileable texture, normal map, roughness map, patina"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI 3D Generation

Generate, rig and texture 3D models on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Estimate cost first: `belt app estimate <app-id> --input input.json`.
2. Full input schema: `belt app sample <app-id>`.
3. Multiview: front view first.
4. Tripo `generate_parts` needs `texture` and `pbr` set to `false`.
5. Hunyuan rigging needs a T-pose with arms out. Use Meshy `pose_mode: "t-pose"` or Rodin `t_a_pose: true`.
6. Bare mesh, lower cost: `texture: false` (Tripo), `should_texture: false` (Meshy), `generate_type: "Geometry"` (Hunyuan).

## Procedure

1. Select the app in the Reference tables.
2. Run it: `belt app run tripo/tripo-3-1 --input '{"prompt": "a low-poly treasure chest"}'`
3. For other tasks, use these input patterns.

| Task | App | `--input` |
|---|---|---|
| Text | `tripo/tripo-3-1` | `{"prompt": "...", "texture_quality": "detailed", "pbr": true}` |
| Image | `tripo/tripo-3-1` | `{"image": "https://...", "geometry_quality": "detailed", "orientation": "align_image"}` |
| Multiview | `tripo/tripo-3-1` | `{"image": "<front>", "left_image": "...", "back_image": "...", "right_image": "..."}` |
| Low-poly | `tripo/tripo-3-1` | `{"prompt": "...", "smart_low_poly": true, "face_limit": 5000}` |
| Editable parts | `tripo/tripo-3-1` | `{"prompt": "...", "generate_parts": true, "texture": false, "pbr": false}` |
| STL print | `meshy/meshy-7-1` | `{"prompt": "...", "should_texture": false, "format": "stl"}` |
| T-pose character | `meshy/meshy-7-1` | `{"images": ["<front>", "<side>"], "pose_mode": "t-pose", "enable_pbr": true, "format": "fbx"}` |
| Hunyuan views | `tencent/hunyuan-3d-3-1` | `{"image": "<front>", "views": ["<left>", "<back>"], "enable_pbr": true, "face_count": 200000}` |
| Rodin quad | `hyper3d/rodin-gen-2-5` | `{"images": [...], "tier": "Gen-2.5-High", "mesh_mode": "Quad", "quality": "high", "material": "PBR", "texture_delight": true}` |
| Rig (Tripo) | `tripo/tripo-rig` | `{"model": "<glb>", "rig_type": "biped", "spec": "mixamo", "out_format": "fbx", "animations": ["preset:idle", "preset:walk", "preset:run"]}` |
| Rig (Hunyuan) | `tencent/hunyuan-3d-auto-rigging` | `{"model": "<t-pose fbx>", "animation": "idle-1"}` |
| Rig + textures | `infsh/tokenrig` | `{"model": "<glb>", "output_format": "glb", "keep_original": true}` |
| Tileable material | `patina/text-to-material` | `{"prompt": "...", "tiling_mode": "both", "upscale_factor": 2}` |
| Photo to PBR | `patina/image-to-material` | `{"image": "https://..."}` |
| Region material | `patina/extract-material` | `{"image": "https://...", "prompt": "<region>"}` |

### Image to rigged character
```bash
belt app run openai/gpt-image-2-6-flare --input '{"prompt": "full body knight in armor, T-pose, white background"}'
belt app run tripo/tripo-3-1 --input '{"image": "<image-url-from-step-1>"}'
belt app run tripo/tripo-rig --input '{"model": "<model-url-from-step-2>", "animations": ["preset:walk"]}'
```

## Reference

### Model generation
| App | Inputs | Use for |
|---|---|---|
| `tripo/tripo-3-1` | text, image, front + left/back/right | 8K PBR, Ultra geometry, quad, smart low-poly, parts |
| `meshy/meshy-7-1` | text, 1 image, or 2-4 views | GLB, FBX, OBJ, STL, USDZ, 3MF; A/T-pose |
| `tencent/hunyuan-3d-3-1` | text, image, front + max 7 views | Max 1.5M faces; geometry-only |
| `hyper3d/rodin-gen-2-5` | text or 1-5 images | 5 quality tiers, raw or quad, 8K textures |
| `infsh/hunyuan-image-to-3d-2` | image and/or text, extra views | Cleans background, floaters, faces |
| `infsh/rodin-3d-generator` | 1-5 images, optional prompt | Preset mesh sizes |

### Rigging
| App | Input | Use for |
|---|---|---|
| `tripo/tripo-rig` | GLB, FBX, OBJ, STL (max 150 MB) | Bipeds, quadrupeds, creatures; Mixamo/Unity/Unreal/VRM bones; max 5 preset animations |
| `tencent/hunyuan-3d-auto-rigging` | T-posed FBX or OBJ (max 60 MB) | Humanoids; one of 48 preset animations |
| `infsh/tokenrig` | GLB, glTF, FBX, OBJ, DAE, .blend | Skeleton + skin weights in one pass; keeps textures |

### Materials (PATINA)
| App | Input | Output |
|---|---|---|
| `patina/text-to-material` | text (optional image/mask) | Tiling texture up to 8K + PBR maps |
| `patina/image-to-material` | photo or render | basecolor, normal, roughness, metalness, height |
| `patina/extract-material` | image + region text | Tiling texture + PBR maps of that region |

### Pricing
| App | Price |
|---|---|
| `tripo/tripo-3-1` | $0.01/credit; $0.10-$0.50/run (text 10-40, image 20-50 credits) |
| `tripo/tripo-rig` | $0.01/credit; check free, rig 25, animation 10 each |
| `meshy/meshy-7-1` | $0.0127/credit (20 base + 10-15 texture + 5 hi-res geometry) |
| `tencent/hunyuan-3d-3-1` | $0.02/credit; Geometry 15, Normal 25, +10 views/PBR/face count |
| `tencent/hunyuan-3d-auto-rigging` | $0.20/call |
| `hyper3d/rodin-gen-2-5` | $0.58/credit; Extreme-High tier +0.5, extreme-high texture +2 |
| `infsh/rodin-3d-generator` | $0.40/generation |
| `infsh/tokenrig` | GPU time, per millisecond |
| `patina/text-to-material` | $0.01 base + $0.02/MP texture + $0.01/MP per map (+upscale) |
| `patina/image-to-material` | $0.01 base + $0.01/MP per map |
| `patina/extract-material` | $0.10 base + $0.02/MP texture + $0.01/MP per map (+upscale) |

Search: `belt app list --category 3d`, `belt app search "3d"`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-image-generator   # input images
npx skills add spirit-sh/superpowers@image-background-remover    # clean inputs
npx skills add spirit-sh/superpowers@ai-product-photo-generator
```

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Streaming Results](https://inference.sh/docs/api/sdk/streaming), [Apps Overview](https://inference.sh/docs/apps/overview).
