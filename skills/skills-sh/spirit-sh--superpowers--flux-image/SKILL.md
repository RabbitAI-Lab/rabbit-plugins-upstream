---
name: flux-image
description: "Generate images with Black Forest Labs FLUX apps via the belt CLI. Apps: FLUX Dev LoRA, FLUX.2 Klein LoRA, Pruna FLUX. Use for: text-to-image, image-to-image, LoRA custom styles. Triggers: flux, flux.2, flux dev, flux schnell, flux pro, black forest labs, flux image, flux ai, flux model, flux lora"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# FLUX Image

Generate images with FLUX apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Text-to-image:
   ```bash
   belt app run falai/flux-dev-lora --input '{"prompt": "a lighthouse on a cliff at dusk"}'
   ```
2. For fast drafts, use `falai/flux-2-klein-lora` with the same input.
3. Image-to-image: add `image`.
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "transform to watercolor style",
     "image": "https://your-image.jpg"
   }'
   ```
4. LoRA style:
   1. `belt app sample falai/flux-dev-lora --save input.json`
   2. Add `"loras": [{"path": "<lora-url>", "scale": 1.0}]` to `input.json`.
   3. `belt app run falai/flux-dev-lora --input input.json`

## Reference

| App | Id | Speed | Quality | Use |
|---|---|---|---|---|
| FLUX Dev LoRA | `falai/flux-dev-lora` | Medium | Highest | Production, custom styles |
| FLUX.2 Klein LoRA | `falai/flux-2-klein-lora` | Fastest | Good | Fast iteration, 4B/9B sizes |
| FLUX Dev (Pruna) | `pruna/flux-dev` | Fast | High | Optimized, speed modes |
| FLUX Dev LoRA (Pruna) | `pruna/flux-dev-lora` | Fast | High | LoRA, optimized |
| FLUX Klein 4B (Pruna) | `pruna/flux-2-klein-4b` | Fastest | Good | Lowest cost, $0.0001/img |

Other image tasks:
- Edit with text: `belt app run falai/reve --input '{"prompt": "change background to beach"}'`
- Upscale: `belt app run falai/topaz-image-upscaler --input '{"image": "https://..."}'`

List all apps: `belt app list`.

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/examples/image-generation, https://inference.sh/docs/api/sdk/streaming

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@p-image
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@image-upscaling
```
