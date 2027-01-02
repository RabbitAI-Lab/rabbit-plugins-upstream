---
name: ai-image-generator
description: "Generate images with GPT-Image-2.6, FLUX, Gemini, Grok, Seedream, Reve and 50+ models through the inference.sh belt CLI. Models: GPT-Image-2.6 Flare, GPT-Image-2.6 Sunburst, FLUX Dev LoRA, FLUX.2 Klein LoRA, Nano Banana 2.1, Gemini 3 Pro Image, Grok Imagine 2.0, Seedream 5.5, Reve, ImagineArt. Capabilities: text-to-image, image-to-image, inpainting, LoRA, image editing, upscaling, text rendering. Use for: AI art, product mockups, concept art, social media graphics, marketing visuals, illustrations. Triggers: flux, image generation, ai image, text to image, stable diffusion, generate image, ai art, midjourney alternative, dall-e alternative, text2img, t2i, image generator, ai picture, create image with ai, generative ai, ai illustration, grok image, gemini image, gpt image, openai image, chatgpt image"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Image Generation

Generate, edit and upscale images on [inference.sh](https://inference.sh).

![AI Image Generation](https://cloud.inference.sh/app/files/u/4mg21r6ta37mpaz6ktzwtt8krr/01kg0v0nz7wv0qwqjtq1cam52z.jpeg)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Select an app in the Reference table. Default: `openai/gpt-image-2-6-flare`.
2. Run it with a `prompt`:
   ```bash
   belt app run openai/gpt-image-2-6-flare --input '{"prompt": "sneakers, studio light", "quality": "high"}'
   belt app run falai/flux-dev-lora --input '{"prompt": "a cat astronaut in space"}'
   belt app run xai/grok-imagine-image-2-0 --input '{"prompt": "cyberpunk city at night", "aspect_ratio": "16:9"}'
   ```
3. To edit, pass reference images in `images`:
   ```bash
   belt app run openai/gpt-image-2-6-sunburst --input '{"prompt": "change the background to a beach at sunset", "images": ["https://your-image.jpg"]}'
   ```
4. Upscale: `belt app run falai/topaz-image-upscaler --input '{"image": "https://..."}'`
5. Stitch two images:
   ```bash
   belt app run infsh/stitch-images --input '{"image1": "https://img1.jpg", "image2": "https://img2.jpg", "orientation": "horizontal"}'
   ```

## Reference

| App | Use for |
|---|---|
| `openai/gpt-image-2-6-flare` | Default: text-to-image, editing, inpainting, transparent PNG |
| `openai/gpt-image-2-6-sunburst` | Precise edits that keep subject and composition |
| `falai/flux-dev-lora` | FLUX Dev LoRA: high quality, custom styles |
| `falai/flux-2-klein-lora` | FLUX.2 Klein LoRA: fast, LoRA support (4B/9B) |
| `pruna/p-image` | Fast, low cost, several aspect ratios |
| `pruna/p-image-lora` | Fast, preset LoRA styles |
| `pruna/p-image-edit` | Fast editing |
| `google/gemini-nano-banana-2-1` | Nano Banana 2.1: fast, up to 4K |
| `google/gemini-3-pro-image` | Gemini 3 Pro (Nano Banana Pro) |
| `xai/grok-imagine-image-2-0` | Grok Imagine 2.0 (xAI), several aspect ratios |
| `bytedance/seedream-5-5` | Seedream 5.5: cinematic generation and editing |
| `falai/reve` | Reve: natural-language editing, text rendering (posters with text) |
| `falai/imagine-art-1-5-pro-preview` | ImagineArt 1.5 Pro: 4K, high fidelity |
| `pruna/flux-2-klein-4b` | FLUX Klein 4B: $0.0001/image |
| `falai/topaz-image-upscaler` | Topaz upscaling |

List image apps: `belt app list --category image`

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@p-image
npx skills add spirit-sh/superpowers@gpt-image
npx skills add spirit-sh/superpowers@flux-image
npx skills add spirit-sh/superpowers@image-upscaling
npx skills add spirit-sh/superpowers@image-background-remover
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
```

List all apps: `belt app list`

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Image Generation Example](https://inference.sh/docs/examples/image-generation), [Apps Overview](https://inference.sh/docs/apps/overview).
