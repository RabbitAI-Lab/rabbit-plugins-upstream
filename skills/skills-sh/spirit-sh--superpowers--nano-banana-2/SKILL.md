---
name: nano-banana-2
description: "Generate and edit images with Google Gemini Nano Banana 2.1, the newest Google image model, via the inference.sh belt CLI. Capabilities: text-to-image, image editing, multi-image input (max 14 images), Google Search grounding, max 4K. Triggers: nano banana 2.1, nano banana 2, nanobanana 2, gemini nano banana 2.1, gemini 3.1 flash image, google image generation"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Nano Banana 2.1 - Gemini Nano Banana 2.1

Generate and edit images with Nano Banana 2.1 on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Save a sample with all options: `belt app sample google/gemini-nano-banana-2-1 --save input.json`.
2. Edit the prompt.
3. Run: `belt app run google/gemini-nano-banana-2-1 --input input.json`.

Inline examples:
```bash
belt app run google/gemini-nano-banana-2-1 --input '{"prompt": "a banana in space, photorealistic"}'
belt app run google/gemini-nano-banana-2-1 --input '{"prompt": "Add a rainbow in the sky", "images": ["https://example.com/landscape.jpg"]}'
belt app run google/gemini-nano-banana-2-1 --input '{"prompt": "Medieval castle illustration", "resolution": "4K", "aspect_ratio": "16:9", "num_images": 4}'
belt app run google/gemini-nano-banana-2-1 --input '{"prompt": "Current weather in Tokyo as an artistic scene", "enable_google_search": true}'
```

### Python SDK
```python
from inferencesh import inference

client = inference()
result = client.run({"app": "google/gemini-nano-banana-2-1@55q9sjpt", "input": {"prompt": "A banana in space"}})
print(result["output"])

for update in client.run({"app": "google/gemini-nano-banana-2-1@55q9sjpt", "input": {"prompt": "A city at sunset"}}, stream=True):
    if update.get("progress"):
        print(f"progress: {update['progress']}%")
    if update.get("output"):
        print(f"output: {update['output']}")
```

## Reference

### Inputs
| Field | Type | Meaning |
|---|---|---|
| `prompt` | string | Required. Content to generate or change |
| `images` | array | Images to edit, max 14. JPEG, PNG, WebP, HEIC, HEIF |
| `num_images` | integer | Count of output images |
| `aspect_ratio` | string | "1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "4:1", "1:4", "8:1", "1:8", "auto" |
| `resolution` | string | "1K" (default), "2K", "4K" |
| `output_format` | string | Image format |
| `enable_google_search` | boolean | Grounds output in live data (weather, news) |

### Output
`images` (array): generated or edited images. `description` (string): text reply from the model.

### Prompt keywords
- Style: photorealistic, illustration, watercolor, oil painting, digital art, anime, 3D render
- Composition: close-up, wide shot, aerial view, macro, portrait, landscape
- Lighting: natural light, studio lighting, golden hour, dramatic shadows, neon
- Detail: state textures, colors, mood, atmosphere

## Related skills

```bash
npx skills add spirit-sh/superpowers@nano-banana           # Gemini 3 Pro Image
npx skills add spirit-sh/superpowers@infsh-cli
npx skills add spirit-sh/superpowers@ai-image-generation
```

List image apps: `belt app list --category image`

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/api/sdk/files
