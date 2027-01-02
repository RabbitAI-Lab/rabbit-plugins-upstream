---
name: image-upscaling
description: "Upscale images and raise their resolution with the inference.sh belt CLI. Apps: Real-ESRGAN, Thera (any size), FLUX Dev Upscaler, Topaz Image Upscaler. Use for: low-res images, AI art, old photo restoration, higher resolution. Triggers: upscale image, image upscaler, enhance image, increase resolution, real esrgan, ai upscale, super resolution, image enhancement, upscaling, enlarge image, higher resolution, 4k upscale, hd upscale"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Image Upscaling

Increase image resolution with apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Real-ESRGAN: `belt app run infsh/real-esrgan --input '{"input_file": "https://example.com/a.jpg"}'`
2. Topaz: `belt app run falai/topaz-image-upscaler --input '{"image": "https://example.com/b.jpg"}'`
3. Generate, then upscale:
   ```bash
   belt app run falai/flux-2-klein-lora --input '{"prompt": "lake at dawn"}' > image.json
   belt app run falai/topaz-image-upscaler --input '{"image": "<url-from-image.json>"}'
   ```
4. List all image apps: `belt app list --category image`

## Reference

| App | App ID | Input field |
|---|---|---|
| Real-ESRGAN | `infsh/real-esrgan` | `input_file` |
| Topaz Image Upscaler | `falai/topaz-image-upscaler` | `image` (professional quality, any image) |

Use for: AI art for print, old photos, high-DPI web, thumbnails.

Docs:
- https://inference.sh/docs/apps/running
- https://inference.sh/docs/examples/image-generation
- https://inference.sh/docs/apps/overview

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@flux-image
npx skills add spirit-sh/superpowers@image-background-remover
```
