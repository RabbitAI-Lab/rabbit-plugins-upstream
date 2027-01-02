---
name: ai-product-photo-generator
description: "Generate commercial product photos with AI apps through the inference.sh belt CLI. Apps: FLUX, Nano Banana 2.1, Grok Imagine 2.0, Seedream 5.5 for product shots, lifestyle images, mockups. Capabilities: studio lighting, lifestyle scenes, packaging, e-commerce photos. Use for: e-commerce, Amazon listings, Shopify, marketing, advertising, mockups. Triggers: product photography, product shot, commercial photography, e-commerce images, amazon product photo, shopify images, product mockup, studio product shot, lifestyle product image, advertising photo, packshot, product render, product image ai"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Product Photography

Generate product photos with image apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Use one brand style for all images of a product line.
2. Use one lighting style for all images of a product line.
3. Generate front, side and detail views.
4. Add lifestyle images. They convert better than plain white images.
5. Add props that fit the product.
6. Use high-quality apps. If resolution is too low, upscale.

## Procedure

1. Log in: `belt login`
2. Build the prompt with the formula:
   ```
   [Product Type] + [Setting/Background] + [Lighting] + [Style] + [Technical]
   ```
3. Generate the image:
   ```bash
   belt app run pruna/flux-dev --input '{
     "prompt": "Studio product photo of wireless earbuds on a white surface, soft studio lighting, commercial photography, high detail"
   }' > product.json
   ```
4. Optional: upscale the result:
   ```bash
   belt app run falai/topaz-image-upscaler --input '{
     "image": "<product-url>",
     "upscale_factor": 2
   }' > upscaled.json
   ```
5. Optional: remove the background:
   ```bash
   belt app run infsh/birefnet --input '{
     "image": "<upscaled-url>"
   }' > cutout.json
   ```

### Batch: several angles

```bash
PRODUCT="luxury watch"
ANGLES=("front view" "45 degree angle" "side profile" "detail shot of face")

for angle in "${ANGLES[@]}"; do
  belt app run pruna/flux-dev --input "{
    \"prompt\": \"Professional product photography of $PRODUCT, $angle, white background, studio lighting\"
  }" > "product_${angle// /_}.json"
done
```

## Reference

### Apps

| App | App ID | Use for |
|---|---|---|
| FLUX Dev | `pruna/flux-dev` | High quality, detail |
| P-Image | `pruna/p-image` | Fast iterations |
| Nano Banana 2.1 | `google/gemini-nano-banana-2-1` | Photorealism |
| Grok Imagine 2.0 | `xai/grok-imagine-image-2-0` | Creative variations |
| Seedream 5.5 | `bytedance/seedream-5-5` | Commercial quality |

All prompts below run with `belt app run pruna/flux-dev --input '{"prompt": "..."}'`.

### Shot styles

| Style | Prompt |
|---|---|
| Studio white | Luxury watch on pure white background, studio lighting, sharp focus, e-commerce style, high resolution |
| Lifestyle | Coffee mug on a wooden desk, morning sun through a window, cozy home office, Instagram aesthetic |
| Hero | Smartphone floating at an angle, dramatic lighting, gradient background, tech advertising style, premium feel |
| Flat lay | Skincare products arranged on marble, eucalyptus leaves as props, beauty brand style |
| In use | Running shoes mid-stride, motion blur background, athletic lifestyle, Nike advertisement style |

### Product categories

| Category | Prompt |
|---|---|
| Electronics | Wireless headphones, matte black, floating on dark gradient, rim lighting, tech product photography |
| Fashion | Leather handbag, studio setting, soft shadows, luxury brand aesthetic, Vogue style |
| Beauty | Lipstick with color swatches, clean white background, soft lighting, high-end cosmetics advertising |
| Food and beverage | Craft beer bottle with condensation, rustic wooden table, warm lighting, artisanal brand aesthetic |
| Home and furniture | Modern armchair in a minimalist living room, natural light, Scandinavian design, lifestyle context |
| Jewelry | Diamond ring on black velvet, dramatic spotlight, sparkle and reflection, luxury advertising |

### Lighting

| Lighting | Prompt terms |
|---|---|
| Soft studio | Soft diffused studio lighting, minimal shadows, clean, commercial photography |
| Dramatic rim | Dramatic rim lighting, dark background, glowing edges, premium tech aesthetic |
| Natural window | Natural window light, soft shadows, lifestyle setting, warm |
| Hard, high contrast | Hard directional lighting, strong shadows, bold contrast, editorial style |

### E-commerce templates

| Template | Prompt |
|---|---|
| Amazon main image | Pure white background RGB 255 255 255, product fills 85% of frame, studio lighting, no text or graphics |
| Amazon lifestyle | Product in natural use context, relatable setting, shows scale and use case |
| Shopify hero | Banner, lifestyle context, space for text overlay on left, premium brand aesthetic |

### Formula examples

```
"Wireless earbuds on white marble surface, soft studio lighting, Apple advertising style, 8K, sharp focus"
"Sneakers floating on gradient background, dramatic rim lighting, Nike campaign aesthetic, commercial photography"
"Skincare bottle with water droplets, spa setting with stones, natural lighting, luxury beauty brand style"
```

List image apps: `belt app list --category image`

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generator   # image apps
npx skills add spirit-sh/superpowers@flux-image            # FLUX
npx skills add spirit-sh/superpowers@image-upscaling
npx skills add spirit-sh/superpowers@image-background-remover
npx skills add spirit-sh/superpowers@inference-cli             # full platform
```
