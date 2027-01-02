---
name: google-veo-video
description: "Make videos from text prompts with Google Veo apps through the inference.sh belt CLI. Apps: Veo 3.1, Veo 3.1 Fast. Use for: text-to-video, cinematic clips, product demos, nature and urban scenes. Triggers: veo, google veo, veo 3, veo 2, veo 3.1, vertex ai video, google video generation, google video ai, veo model, veo video"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Google Veo

Make a video from a text prompt with a Google Veo app on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Run the fast app with a prompt:
   ```bash
   belt app run google/veo-3-1-fast --input '{"prompt": "drone shot over a mountain lake"}'
   ```
2. To see all inputs, write a sample file, edit `prompt`, then run with the file:
   ```bash
   belt app sample google/veo-3-1-fast --save input.json
   belt app run google/veo-3-1-fast --input input.json
   ```
3. For the highest quality, use `google/veo-3-1`:
   ```bash
   belt app run google/veo-3-1 --input '{"prompt": "smartphone rotating on a dark reflective surface, studio lighting"}'
   ```
4. To find other Veo apps: `belt app search "veo"`. All video apps: `belt app list --category video`.

## Reference

| App | App ID | Speed | Quality |
|---|---|---|---|
| Veo 3.1 | `google/veo-3-1` | Slower | Best |
| Veo 3.1 Fast | `google/veo-3-1-fast` | Fast | Excellent |

| Prompt terms | |
|---|---|
| Camera | drone shot, tracking shot, pan, zoom, dolly, steadicam |
| Lighting | golden hour, blue hour, studio lighting, volumetric, neon, natural |
| Style | cinematic, documentary, commercial, artistic, realistic |
| Timing | slow motion, timelapse, real-time |

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Streaming Results](https://inference.sh/docs/api/sdk/streaming), [Content Pipeline Example](https://inference.sh/docs/examples/content-pipeline).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
npx skills add spirit-sh/superpowers@ai-image-generator
```
