---
name: gpt-image
description: "Generate and edit images with OpenAI GPT-Image-2.6 through the inference.sh belt CLI. Models: GPT-Image-2.6 Flare, GPT-Image-2.6 Sunburst. Capabilities: text-to-image, image editing, inpainting, mask-based editing, multi-image reference, batch generation, transparent backgrounds. Use for: product mockups, marketing visuals, image editing, concept art, inpainting, photo manipulation. Triggers: gpt image, gpt-image-2.6, gpt image 2.6, flare, sunburst, gpt-image-2, openai image, chatgpt image, dall-e, dalle, openai image generation, gpt image edit, gpt inpainting, openai dall-e, gpt 4o image, transparent background, transparent png, remove background"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# GPT-Image

Generate, edit and inpaint images with GPT-Image-2.6 apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Use `openai/gpt-image-2-6-flare` by default. Use `openai/gpt-image-2-6-sunburst` for edits that must keep subject and composition.
2. For a transparent background, prompt for an isolated subject. If the prompt names a scene or backdrop, the app draws it. Output must be `png` or `webp`.
3. Width and height: 256-3840, multiples of 16, aspect ratio max 3:1.

## Procedure

1. Text-to-image:
   ```bash
   belt app run openai/gpt-image-2-6-flare --input '{"prompt": "product photo of sneakers on white, studio lighting", "quality": "high"}'
   ```
2. Edit with reference images (one or more in `images`):
   ```bash
   belt app run openai/gpt-image-2-6-flare --input '{
     "prompt": "change the background to a beach at sunset",
     "images": ["https://your-image.jpg"]
   }'
   ```
3. Precise edit with Sunburst. It changes only the requested part:
   ```bash
   belt app run openai/gpt-image-2-6-sunburst --input '{
     "prompt": "make the jacket red leather, keep person, pose and background unchanged",
     "images": ["https://your-photo.jpg"],
     "quality": "high"
   }'
   ```
4. Inpaint with a mask:
   ```bash
   belt app run openai/gpt-image-2-6-flare --input '{
     "prompt": "replace with a red sports car",
     "images": ["https://street-scene.jpg"],
     "mask": "https://car-mask.png"
   }'
   ```
5. Transparent background:
   ```bash
   belt app run openai/gpt-image-2-6-flare --input '{"prompt": "a single red apple with a green leaf, isolated subject", "background": "transparent"}'
   ```
6. Other options: `"n": 4` for a batch, `"width": 1920, "height": 1080` for custom size, `"quality": "max"` for maximum detail, `"quality": "low"` for fast drafts.

## Reference

### Apps
| App | Use for |
|---|---|
| `openai/gpt-image-2-6-flare` | Default: fast iteration, text-to-image, edits, transparent PNG |
| `openai/gpt-image-2-6-sunburst` | Premium edits: keeps subject and composition, tighter control in multi-turn edits |

Both apps have the same input schema, including the `xhigh` and `max` quality tiers. Both support text-to-image, reference editing and mask inpainting.

### Inputs
| Field | Type | Default | Values |
|---|---|---|---|
| `prompt` | string | required | Description |
| `images` | array | - | Reference images for editing |
| `mask` | string | - | Mask image for inpainting |
| `n` | integer | 1 | 1-10 |
| `quality` | string | auto | low, medium, high, xhigh, max |
| `width` | integer | 1024 | 256-3840, multiple of 16, ratio <= 3:1 |
| `height` | integer | 1024 | 256-3840, multiple of 16, ratio <= 3:1 |
| `output_format` | string | png | png, jpeg, webp |
| `output_compression` | integer | - | 0-100, jpeg/webp only |
| `background` | string | auto | auto, transparent, opaque (transparent needs png/webp) |

Transparent output: alpha PNG/WebP (stickers, icons, cutouts).

### Pricing
Token-based. Flare and Sunburst cost the same.

| Tokens | Price per 1M |
|---|---|
| Text input | $5.00 |
| Image input | $8.00 |
| Image output | $30.00 |

Higher quality and larger size use more output tokens. Each reference image adds image input tokens. Full pricing: `belt app pricing openai/gpt-image-2-6-flare`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli             # all apps
npx skills add spirit-sh/superpowers@ai-image-generator   # all image models
npx skills add spirit-sh/superpowers@flux-image
npx skills add spirit-sh/superpowers@p-image               # Pruna P-Image, fast and low cost
```

List image apps: `belt app list --category image`

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Streaming Results](https://inference.sh/docs/api/sdk/streaming).
