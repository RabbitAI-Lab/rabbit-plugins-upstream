---
name: image-editing
description: "Edit images with Bria, Reve and Phota apps via the inference.sh belt CLI. Apps: Bria Eraser, Bria Gen Fill, Bria Expand, Bria Replace Background, Bria Increase Resolution, Bria Product Cutout, Bria Product Packshot, Bria Product Shadow, Bria Image Edit, Reve Edit, Reve Remix, Phota Edit, Phota Enhance. Capabilities: object removal, mask fill, outpainting, background swap, text edits, multi-image remix, identity edits, enhancement, 2x/4x upscale, product cutouts, packshots, shadows. Use for: retouching, e-commerce images, image extension. Triggers: edit image, image editing, photo editing, remove object, erase object, inpainting, generative fill, outpainting, expand image, extend canvas, uncrop, replace background, change background, edit with text, instruction edit, bria, reve edit, reve remix, phota, enhance photo, increase resolution, product cutout, packshot, retouch"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Image Editing

Edit existing images with the [inference.sh](https://inference.sh) belt CLI.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Select the app (task table). Mask apps (`bria/erase`, `bria/gen-fill`) give exact region control. Instruction apps (`bria/edit`, `reve/edit`, `phota/edit`) need no mask.
2. Get the full input schema: `belt app sample <app-id>`.
3. Run it. To repeat a result, pass `seed` (Bria apps).

```bash
# Remove with a mask (mask aspect ratio MUST match the image)
belt app run bria/erase --input '{"image": "https://street-photo.jpg", "mask": "https://person-mask.png"}'
belt app run reve/edit --input '{"image": "https://beach-photo.jpg", "edit_instruction": "Remove the trash can on the left"}'
belt app run bria/gen-fill --input '{"image": "https://living-room.jpg", "mask": "https://empty-corner-mask.png", "prompt": "a tall potted monstera plant", "negative_prompt": "blurry, distorted"}'
belt app run bria/edit --input '{"image": "https://portrait.jpg", "instruction": "make the shirt navy blue"}'
belt app run reve/edit --input '{"image": "https://room.jpg", "edit_instruction": "Replace the sofa with a mid-century leather couch", "test_time_scaling": 2, "upscale_factor": 2}'
belt app run phota/edit --input '{"prompt": "put [[my-profile]] in a grey suit, studio lighting", "images": ["https://headshot.jpg"], "profile_ids": ["my-profile"], "resolution": "4K", "num_output_images": 2}'
belt app run reve/remix --input '{"images": ["https://woman.jpg", "https://vintage-car.jpg"], "prompt": "The woman from 0 driving the car from 1 along a coastal road", "aspect_ratio": "16:9"}'
belt app run bria/replace-background --input '{"image": "https://product-on-desk.jpg", "prompt": "sunlit marble kitchen counter, soft morning light, warm tones", "mode": "high_control"}'
belt app run bria/replace-background --input '{"image": "https://portrait.jpg", "ref_image": "https://office-background.jpg"}'
belt app run reve/edit --input '{"image": "https://mascot.jpg", "edit_instruction": "Keep the mascot unchanged", "remove_background": true}'
belt app run bria/expand --input '{"image": "https://square-photo.jpg", "aspect_ratio": "16:9", "prompt": "continuation of the forest scene"}'
belt app run phota/enhance --input '{"image": "https://dim-phone-photo.jpg", "output_format": "jpg"}'
belt app run bria/product-packshot --input '{"image": "https://sneaker-photo.jpg", "background_color": "#FFFFFF"}'
belt app run bria/product-shadow --input '{"image": "https://sneaker-cutout.png", "shadow_type": "float", "shadow_intensity": 40}'
```

### Raw photo to listing image
1. `belt app run bria/product-cutout --input '{"image": "https://raw-product.jpg"}'`
2. Pass the cutout URL to `bria/product-shadow` with `"shadow_type": "regular"`.
3. For zoom views, pass that URL to `bria/increase-resolution` with `"desired_increase": 2` (4 for 4x).

## Reference

### Apps by task
| Task | App id | Input | Note |
|---|---|---|---|
| Remove objects | `bria/erase` | image + mask | White = erase, black = keep |
| Add/replace in a region | `bria/gen-fill` | image + mask + prompt | Fills the masked area |
| Text edit | `bria/edit`; `reve/edit` | image + instruction; image + edit_instruction | reve: optional upscale, transparent background |
| Identity edit | `phota/edit` | 1-10 images + prompt | Keeps trained identities; 1K or 4K |
| Combine references | `reve/remix` | 1-6 images + prompt | Images are `0`, `1`, ... in the prompt |
| Replace background | `bria/replace-background` | image + prompt or ref_image | Modes: fast, base, high_control |
| Remove background | `reve/edit` | image + `remove_background: true` | Transparent output |
| Extend canvas | `bria/expand` | image + aspect_ratio or canvas size | Outpainting to max 5000x5000 |
| Upscale | `bria/increase-resolution` | image | 2x or 4x, max 8192x8192 |
| Enhance | `phota/enhance` | image | Light, composition, color, sharpness |
| Product cutout | `bria/product-cutout` | product image | Transparent, max 12MB |
| Product packshot | `bria/product-packshot` | product image or cutout | 2000x2000, hex or transparent background |
| Product shadow | `bria/product-shadow` | product cutout | Regular or floating |

### Input notes
- `reve/edit` `test_time_scaling`: 1-5. Higher values take more time for quality. Values above 1 cost more.
- `bria/replace-background` prompts: English, 50-110 words.
- If `bria/expand` has no `aspect_ratio`, give `canvas_size`, `original_image_size` and `original_image_location`.

### Pricing
| App | Price per image |
|---|---|
| `bria/erase`, `bria/expand`, `bria/increase-resolution` | $0.02 |
| `bria/product-cutout`, `bria/product-shadow` | $0.018 |
| `bria/gen-fill`, `bria/replace-background`, `bria/product-packshot`, `bria/edit` | $0.03 |
| `phota/edit` | $0.09 standard, $0.18 4K |
| `phota/enhance` | $0.13 |

Check any app: `belt app pricing <app-id>`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@image-background-remover
npx skills add spirit-sh/superpowers@image-upscaling
npx skills add spirit-sh/superpowers@ai-product-photo-generator
npx skills add spirit-sh/superpowers@product-photography
```

List image apps: `belt app list --category image`

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/examples/image-generation, https://inference.sh/docs/apps/overview
