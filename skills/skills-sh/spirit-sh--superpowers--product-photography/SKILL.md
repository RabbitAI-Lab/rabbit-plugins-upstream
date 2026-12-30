---
name: product-photography
description: "Generate AI product photos with studio lighting, lifestyle scenes and packshot conventions. Covers angles, backgrounds, shadow types, hero shots and e-commerce image requirements. Use for: product photos, e-commerce images, Amazon listings, packshots, lifestyle photography. Triggers: product photography, product photo, packshot, e-commerce photography, product shot, product image, studio photography, lifestyle product, amazon product photo, product listing image, hero shot, product mockup, commercial photography"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Product Photography

Generate product images with the [inference.sh](https://inference.sh) belt CLI.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Choose the shot type (table below).
2. Build the prompt: product + background + lighting + shadow + angle + style keywords.
3. Run `bytedance/seedream-5-5` with `"size": "2K"`. For hand-held scale shots, use `falai/flux-dev-lora` with `width`/`height`.
4. For a full listing set, run each shot with `--no-wait`.

Studio packshot:
```bash
belt app run bytedance/seedream-5-5 --input '{
  "prompt": "professional product photography, wireless headphone on clean white background, soft studio lighting, subtle shadow, e-commerce style, sharp focus, 4K quality",
  "size": "2K"
}'
```

Scale shot:
```bash
belt app run falai/flux-dev-lora --input '{
  "prompt": "compact portable speaker held in one hand, clean blurred background, natural lighting, lifestyle tech photography",
  "width": 1024,
  "height": 1024
}'
```

Edit and upscale:
```bash
belt app run bytedance/seedream-5-5 --input '{
  "prompt": "change the background to a minimalist desk with warm afternoon light, keep the headphones exactly the same",
  "images": ["headphones-white.png"]
}'
belt app run falai/topaz-image-upscaler --input '{
  "image": "headphones-lifestyle.png"
}'
```

## Reference

### Shot types
| Shot | Purpose | Prompt cues |
|---|---|---|
| Hero | Primary image, seen first | slight angle, gradient white-to-grey, rim lighting, reflection below |
| Packshot | Marketplace white background | pure white #FFFFFF, even light, no shadows |
| Lifestyle | Product in use or in place | real setting, window light, shallow depth of field, warm tones |
| Scale | Size against hands or known objects | held in one hand, blurred background |
| Detail | Texture, material, one feature | extreme close-up, macro, directional light |
| Group | Several products or variants | flat lay, triangle layout, marble, overhead light |

Hero rules:
| Rule | Reason |
|---|---|
| Product fills 80% of frame | More visual impact |
| Angle 15-30 degrees | More depth than flat front view |
| One key light + fill | Depth without hard shadows |
| Neutral or brand-color background | Focus stays on product |

### Amazon packshot requirements
Amazon, Shopify and most marketplaces require a pure white background.
- Background RGB 255, 255, 255.
- Product fills 85%+ of frame.
- No props, text, logos or watermarks.
- Min 1000px on the longest side; 1600px+ for zoom.
- JPEG or PNG, sRGB.

### Camera angles
| Angle | Use for | Keywords |
|---|---|---|
| Eye level | Most products | "eye level shot", "straight on" |
| Slightly above (30 deg) | Flat lay, food, cosmetics | "overhead angle", "45 degree angle" |
| Bird's eye (90 deg) | Flat lay layouts | "flat lay", "top down", "overhead" |
| Low angle | Powerful or premium look | "low angle", "looking up at product" |
| 3/4 angle | General use, shows depth | "three-quarter view", "slight angle" |

### Lighting
| Setup | Look | Keywords |
|---|---|---|
| Soft box | Even, few shadows | "soft studio lighting", "diffused light" |
| Rim/edge | Glowing outline | "rim lighting", "edge light", "backlit" |
| Window | Warm, lifestyle | "natural window light", "golden hour" |
| Hard directional | Strong shadows, editorial | "dramatic directional lighting", "hard shadow" |
| Flat | E-commerce, no shadows | "even lighting", "no shadows", "flat light" |

### Shadows
| Shadow | Effect | Use when |
|---|---|---|
| None | Floating | Amazon/e-commerce rules |
| Contact | Thin line at the surface | Grounded but clean |
| Drop | Soft shadow below | Depth |
| Dramatic | Long, directional | Editorial, luxury |
| Reflection | Mirror surface below | Tech, luxury |

### Backgrounds
| Background | Use for | Keywords |
|---|---|---|
| Pure white (#FFFFFF) | Marketplaces | "pure white background" |
| Light grey gradient | Hero, premium | "gradient background white to grey" |
| Marble/stone | Luxury, beauty, jewelry | "marble surface" |
| Wood | Artisan, food, natural | "rustic wooden table" |
| Brand color | Brand consistency | "background color [hex]" |
| Real environment | Context | "kitchen counter", "desk", "bathroom shelf" |

### Composition
- Rule of thirds: lifestyle shots; product on an intersection.
- Center: packshots only.
- Negative space: leave room for marketing text.
- Leading lines: table edges and shadows point to the product.
- Odd counts: groups of 3 or 5 look better than 2 or 4.
- Triangle: put 3 items in a triangle.

### E-commerce set (7-9 images, in this order)
1. Hero/packshot, white background
2. Lifestyle
3. Feature callout
4. Scale reference
5. Detail close-up
6. Alternate angle (back or side)
7. Infographic (dimensions, specs, contents)
8. Packaging (unboxing)
9. Social proof (rating overlay or captioned lifestyle)

### Category conventions
| Category | Key | Add to prompt | Avoid |
|---|---|---|---|
| Food & beverage | overhead, natural light, texture, steam | "food photography, appetizing, fresh, natural daylight, shallow depth of field" | artificial colors, perfectly symmetrical plating |
| Jewelry | macro, reflective surfaces, black or gradient | "jewelry photography, macro, sparkle, reflective surface, luxury" | flat lighting, busy backgrounds |
| Electronics | clean lines, dark/gradient, rim light | "tech product photography, sleek, modern, rim lighting, premium" | warm or rustic backgrounds |
| Cosmetics | flat lay or slight angle, marble, pastels | "beauty product photography, clean, minimal, soft light, editorial" | hard shadows, dark moody light (except luxury/niche) |
| Apparel | on model or flat lay, lifestyle | "fashion photography, editorial, styled, natural pose" | pure white for lifestyle (e-commerce only) |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Product lost in image | Busy background | Use a simple background |
| Looks like a mugshot | Flat front view | Turn 15-30 deg |
| Mood is wrong | Lighting does not match category | Follow category conventions |
| Product is not the focus | Too many props | Max 2-3 props in lifestyle shots |
| Set looks unprofessional | Mixed styles | Same lighting and background family for all shots |
| Buyers cannot judge size | No scale shot | Add one shot with hands or a known object |
| Zoom fails, looks amateur | Low resolution | Generate at 2K+; upscale if needed |
| Layout is static | Everything centered | Rule of thirds for lifestyle; center only packshots |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@flux-image
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`
