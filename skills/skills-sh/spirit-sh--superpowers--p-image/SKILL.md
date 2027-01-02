---
name: p-image
description: "Make and edit images with Pruna P-Image apps through the inference.sh belt CLI. Apps: P-Image, P-Image-LoRA, P-Image-Edit, P-Image-Edit-LoRA. Use for: text-to-image, image editing, LoRA style presets, multi-image compositing, fast and low-cost generation. Triggers: pruna, p-image, pruna image, fast image generation, optimized flux, pruna ai, p image, fast ai image, economic image generation, cheap image generation"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Pruna P-Image

Make or edit images with Pruna P-Image apps on [inference.sh](https://inference.sh). Pruna tunes apps for speed at the same quality.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Text to image (`aspect_ratio` optional):
   ```bash
   belt app run pruna/p-image --input '{"prompt": "a futuristic cityscape at sunset", "aspect_ratio": "16:9"}'
   ```
2. Style preset: set `lora_preset` (values in Reference):
   ```bash
   belt app run pruna/p-image-lora --input '{"prompt": "portrait in golden hour light", "lora_preset": "photos-realism"}'
   ```
3. Edit: image URL in `images`. Composite: several URLs:
   ```bash
   belt app run pruna/p-image-edit --input '{"prompt": "change the background to a beach", "images": ["https://photo.jpg"]}'
   belt app run pruna/p-image-edit --input '{"prompt": "make a collage", "images": ["https://img1.jpg", "https://img2.jpg", "https://img3.jpg"]}'
   ```
4. List Pruna apps: `belt app list --namespace pruna`. All apps: `belt app list`.

## Reference

| App ID | Use |
|---|---|
| `pruna/p-image` | P-Image: fast text-to-image, many aspect ratios |
| `pruna/p-image-lora` | P-Image-LoRA: preset LoRA styles |
| `pruna/p-image-edit` | P-Image-Edit: editing, multi-image input |
| `pruna/p-image-edit-lora` | P-Image-Edit-LoRA: editing with a style |

| Input | Values |
|---|---|
| `aspect_ratio` | `1:1`, `16:9`, `9:16`, `4:3`, `3:4`, `3:2`, `2:3`, or `custom` with width/height |
| `lora_preset` | `photos-realism`, `pixel-art`, `japanese-modern-look`, `cinematic-movie-style`, `graffiti-splash`, `neon-punk`, `anime-2-5d`, `ethereal-portrait`, `retro-90s-style`, `ink-sketchbook`, `paper-cut` |

Other Pruna apps, input `{"prompt": "..."}`: `pruna/flux-dev` (FLUX Dev, optimized), `pruna/flux-2-klein-4b` (FLUX Klein 4B, very fast, $0.0001/image), `pruna/qwen-image` (Qwen Image), `pruna/z-image-turbo` (Z-Image Turbo, very fast), `pruna/wan-image-small` (WAN Image Small, batch generation).

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Image Generation Example](https://inference.sh/docs/examples/image-generation), [Streaming Results](https://inference.sh/docs/api/sdk/streaming).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@p-video
npx skills add spirit-sh/superpowers@flux-image
```
