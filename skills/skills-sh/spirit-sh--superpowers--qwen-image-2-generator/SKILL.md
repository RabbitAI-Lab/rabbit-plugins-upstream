---
name: qwen-image-2-generator
description: "Generate and edit images with Alibaba Qwen-Image-2.0 apps via the belt CLI. Apps: Qwen-Image-2.0 (fast), Qwen-Image-2.0-Pro (professional text rendering). Use for: text-to-image, multi-image editing, complex text rendering. Triggers: qwen image, qwen-image, alibaba image, dashscope image, qwen image 2, qwen image pro"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Qwen-Image 2.0

Generate and edit images with Alibaba Qwen-Image-2.0 apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Text-to-image:
   ```bash
   belt app run alibaba/qwen-image-2 --input '{"prompt": "A quiet harbor at dawn, fishing boats, soft fog"}'
   ```
2. If the image contains text, use `alibaba/qwen-image-2-pro`. Put the exact text in quotes and set `prompt_extend` to `false`:
   ```bash
   belt app run alibaba/qwen-image-2-pro --input '{
     "prompt": "Poster with title \"Summer Sale!\" in bold red text at the top. Subtitle \"50% Off Everything\" in blue below. Beach background with palm trees.",
     "width": 1024,
     "height": 1536,
     "prompt_extend": false
   }'
   ```
3. To edit, pass 1-3 images in `reference_images` and refer to them as Image 1, 2, 3:
   ```bash
   belt app run alibaba/qwen-image-2 --input '{
     "prompt": "Make the girl from Image 1 wear the dress from Image 2 in the pose from Image 3",
     "reference_images": [
       "https://example.com/person.jpg",
       "https://example.com/dress.jpg",
       "https://example.com/pose.jpg"
     ]
   }'
   ```
4. Add other fields as needed, for example `"num_images": 4`, `"seed": 12345`, or `"negative_prompt": "low resolution, blurry, deformed, oversaturated"`.
5. To see all fields, save a sample, edit the prompt, then run it:
   ```bash
   belt app sample alibaba/qwen-image-2-pro --save input.json
   belt app run alibaba/qwen-image-2-pro --input input.json
   ```
6. Find more Qwen apps: `belt app search "qwen image"`.

## Reference

### Apps

| Feature | `alibaba/qwen-image-2` | `alibaba/qwen-image-2-pro` |
|---|---|---|
| Speed | Fast | Standard |
| Text rendering | Good | Professional |
| Realism | Standard | Fine-grained |
| Semantic adherence | Good | Enhanced |
| Use | General | Posters, text-heavy designs |

### Input

| Field | Type | Value |
|---|---|---|
| `prompt` | string | Required. Max 800 chars |
| `reference_images` | array | Images to edit, 1-3 |
| `num_images` | integer | 1-6 |
| `width`, `height` | integer | 512-2048 px each |
| `watermark` | boolean | Adds "Qwen-Image" watermark |
| `negative_prompt` | string | Content to avoid, max 500 chars |
| `prompt_extend` | boolean | Prompt rewriting, default true |
| `seed` | integer | 0-2147483647 |

Total pixels MUST be between 512 x 512 and 2048 x 2048.

### Output

| Field | Type | Value |
|---|---|---|
| `images` | array | Generated or edited images, PNG |
| `output_meta` | object | Dimensions and count |

### Prompt terms

| Aspect | Terms |
|---|---|
| Text (Pro) | Exact text in quotes, font style, color, position |
| Style | photorealistic, illustration, watercolor, oil painting, digital art, anime, 3D render |
| Composition | close-up, wide shot, aerial view, macro, portrait, landscape |
| Lighting | natural light, studio lighting, golden hour, dramatic shadows, neon |

List image apps: `belt app list --category image`.

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/api/sdk/files

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@ai-video-generation   # image-to-video
```
