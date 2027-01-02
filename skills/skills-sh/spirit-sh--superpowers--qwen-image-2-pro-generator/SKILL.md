---
name: qwen-image-2-pro-generator
description: "Generate images with Alibaba Qwen-Image-2.0-Pro through the inference.sh belt CLI. Renders exact multi-line text, fine realism, close prompt adherence. Use for: posters, banners, text-heavy designs. Triggers: qwen image pro, qwen-image-pro, qwen 2 pro, alibaba image pro, dashscope pro, professional text rendering"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Qwen-Image Pro

Generate and edit images with `alibaba/qwen-image-2-pro` on [inference.sh](https://inference.sh). Use it for exact text and text-and-image layouts.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Put exact text in quotes inside the prompt.
2. State font color, style, size and position for each text element.
3. For exact text, set `prompt_extend` to `false`.
4. For text, add a negative prompt (see below).
5. Keep total pixels between 512 x 512 and 2048 x 2048.

## Procedure

1. Log in: `belt login`
2. Write a sample input with all fields, edit the prompt, run it. Or pass inline JSON (see Examples).
   ```bash
   belt app sample alibaba/qwen-image-2-pro --save input.json
   belt app run alibaba/qwen-image-2-pro --input input.json
   ```

### Examples

```bash
# Text-heavy poster, exact text
belt app run alibaba/qwen-image-2-pro --input '{"prompt": "Hand-drawn poster, three puppies chasing a ball. Title \"Come Play Ball!\" at the top in bold blue cartoon font. Subtitle \"Join the Fun!\" below in green.", "width": 1024, "height": 1536, "prompt_extend": false}'
# Banner with negative prompt
belt app run alibaba/qwen-image-2-pro --input '{"prompt": "Summer sale banner. White \"SUMMER SALE\" on a sunset gradient, yellow \"50% OFF\" below.", "width": 1920, "height": 1080, "prompt_extend": false, "negative_prompt": "blurry text, distorted text, low quality"}'
# 4 variations
belt app run alibaba/qwen-image-2-pro --input '{"prompt": "Minimal logo for a coffee shop named \"Bean & Brew\"", "num_images": 4}'
# Edit with reference images (style transfer)
belt app run alibaba/qwen-image-2-pro --input '{"prompt": "Make the person from Image 1 wear the outfit from Image 2", "reference_images": ["https://example.com/person.jpg", "https://example.com/outfit.jpg"], "num_images": 2}'
# Reproducible result
belt app run alibaba/qwen-image-2-pro --input '{"prompt": "Abstract geometric shapes in blue and gold", "seed": 12345}'
```

Text layout prompt:
```
Poster with the title "GRAND OPENING" in large red serif font at the top center.
Below, the date "March 15, 2024" in smaller black text.
Background: elegant gold and white gradient.
Style: professional, clean, modern.
```

Recommended negative prompt:
```json
{
  "negative_prompt": "low resolution, low quality, deformed limbs, deformed fingers, oversaturated, waxy, no facial details, overly smooth, AI-like, chaotic composition, blurry text, distorted text"
}
```

### Python SDK

```python
from inferencesh import inference

client = inference()

result = client.run({
    "app": "alibaba/qwen-image-2-pro",
    "input": {"prompt": "Poster with title \"Welcome!\" in bold blue text at top", "width": 1024, "height": 1536, "prompt_extend": False}
})
print(result["output"])

# Stream progress
for update in client.run({"app": "alibaba/qwen-image-2-pro", "input": {"prompt": "Watch product photo"}}, stream=True):
    if update.get("progress"):
        print(f"progress: {update['progress']}%")
    if update.get("output"):
        print(f"output: {update['output']}")
```

## Reference

### Inputs

| Field | Type | Value |
|---|---|---|
| `prompt` | string | Required. What to generate or edit. Max 800 chars |
| `reference_images` | array | 1-3 input images for editing |
| `num_images` | integer | 1-6 |
| `width` | integer | 512-2048 px |
| `height` | integer | 512-2048 px |
| `watermark` | boolean | Adds a "Qwen-Image" watermark |
| `negative_prompt` | string | Content to exclude. Max 500 chars |
| `prompt_extend` | boolean | Prompt rewriting. Default `true` |
| `seed` | integer | 0-2147483647, reproducible output |

### Outputs

| Field | Type | Value |
|---|---|---|
| `images` | array | Generated or edited images, PNG |
| `output_meta` | object | Dimensions and count |

List image apps: `belt app list --category image`

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Streaming Results](https://inference.sh/docs/api/sdk/streaming), [File Handling](https://inference.sh/docs/api/sdk/files).

## Related skills

```bash
npx skills add spirit-sh/superpowers@qwen-image   # standard, faster, general use
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-image-generator
```
