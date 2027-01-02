---
name: p-video
description: "Generate video with Pruna P-Video 2, WAN-T2V and WAN-I2V through the inference.sh belt CLI. Capabilities: text-to-video, image-to-video, audio input, 720p/1080p, max 20 s, fast inference. Triggers: pruna video, p-video, p-video 2, pruna ai video, fast video generation, optimized video, wan t2v, wan i2v, economic video generation, cheap video generation, pruna text to video, pruna image to video"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Pruna P-Video

Generate video with Pruna apps on [inference.sh](https://inference.sh). Pruna tunes apps for speed at the same quality.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Log in: `belt login`
2. Select an app from the Reference table.
3. Run it:

```bash
belt app run pruna/p-video-2 --input '{"prompt": "surf rolling onto a beach at sunset", "duration": 5, "resolution": "720p"}'
belt app run pruna/p-video-2 --input '{"prompt": "slow camera drift, clouds moving", "image": "https://your-image.jpg"}'
# Audio input: P-Video 2 syncs the video to the audio
belt app run pruna/p-video-2 --input '{"prompt": "person speaking in an interview room", "audio": "https://your-audio.mp3"}'
belt app run pruna/p-video-2 --input '{"prompt": "wide landscape under heavy clouds", "resolution": "1080p", "duration": 5}'
# Draft: faster, cheaper
belt app run pruna/p-video-2 --input '{"prompt": "rough concept test clip", "draft": true}'
# WAN text-to-video: fast, low cost
belt app run pruna/wan-t2v --input '{"prompt": "a kitten batting a ball of yarn", "resolution": "720p", "duration": 5}'
# WAN image-to-video: animate a still image
belt app run pruna/wan-i2v --input '{"prompt": "slight natural motion, soft breathing", "image": "https://portrait.jpg", "resolution": "720p"}'
```

## Reference

| App | App ID | Use for | Resolutions | Price |
|---|---|---|---|---|
| P-Video 2 | `pruna/p-video-2` | Text/image-to-video, audio input, max 20 s | 720p, 1080p | Per second, by resolution and draft |
| WAN-T2V | `pruna/wan-t2v` | Text-to-video | 480p, 720p | $0.05 (480p), $0.10 (720p) per video |
| WAN-I2V | `pruna/wan-i2v` | Animate images | 480p, 720p | $0.05 (480p), $0.11 (720p) per video |

List apps: `belt app list --namespace pruna`, `belt app list`.

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Streaming Results](https://inference.sh/docs/api/sdk/streaming), [Content Pipeline Example](https://inference.sh/docs/examples/content-pipeline).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@photo-to-video-animator
npx skills add spirit-sh/superpowers@p-image          # Pruna images
npx skills add spirit-sh/superpowers@text-to-speech   # narration
```
