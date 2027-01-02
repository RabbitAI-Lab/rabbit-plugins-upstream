---
name: image-background-remover
description: "Remove image backgrounds with BiRefNet (high accuracy) via the inference.sh belt CLI. Use for: product photos, portraits, e-commerce, transparent PNGs, photo editing. Triggers: remove background, background removal, remove bg, transparent background, cut out image, background remover, rembg, product photo editing, cutout, transparent png, bg removal, photo cutout"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Background Removal

Remove image backgrounds on [inference.sh](https://inference.sh). Output: transparent PNG.

![Background Removal](https://cloud.inference.sh/u/33sqbmzt3mrg2xxphnhw5g5ear/01k8d7y07rpmnv85hz2xvhjvbb.png)

## Requirements

belt CLI (install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md), then `belt login`.

## Procedure

1. Remove the background with BiRefNet:
   ```bash
   belt app run infsh/birefnet --input '{"image": "https://your-photo.jpg"}'
   ```
2. To remove or replace a background by prompt, use `falai/reve`:
   ```bash
   belt app run falai/reve --input '{"prompt": "change the background to a beach", "image": "https://product-photo.jpg"}'
   ```
3. Generate, then cut out:
   ```bash
   belt app run falai/flux-dev-lora --input '{"prompt": "a cute robot mascot"}' > robot.json
   belt app run falai/reve --input '{"prompt": "remove background, transparent", "image": "<url-from-step-1>"}'
   ```

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@flux-image   # inpainting
npx skills add spirit-sh/superpowers@image-upscaling
```

List image apps: `belt app list --category image`

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Image Generation Example](https://inference.sh/docs/examples/image-generation), [Apps Overview](https://inference.sh/docs/apps/overview).
