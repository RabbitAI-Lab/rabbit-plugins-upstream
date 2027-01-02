---
name: nano-banana
description: "Create and edit images with Google Gemini native image apps on inference.sh (belt CLI). Apps: Gemini 3 Pro Image (Nano Banana Pro), Nano Banana 2.1. Use for: text-to-image, image editing, multi-image input. Triggers: nano banana, gemini image, gemini 3 pro image, nano banana pro, nano banana 2.1, google image generation, native image generation, gemini native image"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Nano Banana

Create and edit images with the Google Gemini native image apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. To see all inputs, write a sample file, edit `prompt`, then run it:
   ```bash
   belt app sample google/gemini-3-pro-image --save input.json
   belt app run google/gemini-3-pro-image --input input.json
   ```
2. To find other Gemini image apps: `belt app search "gemini image"`. All image apps: `belt app list --category image`.

### Examples

```bash
belt app run google/gemini-nano-banana-2-1 --input '{"prompt": "Flat logo for a tea shop", "num_images": 4}'
belt app run google/gemini-3-pro-image --input '{"prompt": "Mountain panorama with aurora", "aspect_ratio": "16:9"}'
belt app run google/gemini-nano-banana-2-1 --input '{"prompt": "Add a rainbow in the sky", "images": ["https://example.com/landscape.jpg"]}'
belt app run google/gemini-3-pro-image --input '{"prompt": "Detailed medieval castle illustration", "resolution": "4K"}'
belt app run google/gemini-3-pro-image --input '{"prompt": "Current weather in Tokyo as an art scene", "enable_google_search": true}'
```

## Reference

### Apps

| App | App ID | Speed | Quality |
|---|---|---|---|
| Gemini 3 Pro Image | `google/gemini-3-pro-image` | Slow | Highest |
| Nano Banana 2.1 | `google/gemini-nano-banana-2-1` | Fast | High |

### Inputs

| Field | Type | Value |
|---|---|---|
| `prompt` | string | Required. The image to create or the change to make |
| `images` | array | Input images for editing, max 14 |
| `num_images` | integer | Number of output images |
| `aspect_ratio` | string | `1:1`, `16:9`, `9:16`, `4:3`, `3:4`, `auto` |
| `resolution` | string | `1K`, `2K`, `4K` |
| `output_format` | string | Output image format |
| `enable_google_search` | boolean | Grounds the image in real-time data |

Prompt terms. Style: photorealistic, illustration, watercolor, oil painting, digital art, anime, 3D render. Composition: close-up, wide shot, aerial view, macro, portrait, landscape. Lighting: natural light, studio lighting, golden hour, dramatic shadows, neon. Also name textures, colors, mood, atmosphere.

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/api/sdk/files

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli # all apps
npx skills add spirit-sh/superpowers@ai-image-generator # all image apps
npx skills add spirit-sh/superpowers@ai-video-generation # image-to-video
```
