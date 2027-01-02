---
name: kling
description: "Make video and images with Kling AI apps through the inference.sh belt CLI. Apps: Kling Video V4, V4 Flash, O1 (Omni), V3, Kling Avatar, Lip Sync, Video-to-Audio, Image V3, Image 3O, Virtual Try-On. Features: text-to-video, image-to-video with start and end frames, 3-30s duration, native audio, automatic shot-splitting, reference-image and reference-video editing, talking avatars, lip sync, sound effects and music for video, text-to-image up to 4K, clothing try-on. Use for: cinematic clips, product videos, social media, dubbing, digital presenters, fashion try-on. Triggers: kling, kling ai, kling 4, kling v4, kling 4.0, kling flash, kling o1, kling omni, kling 3, kling v3, kling avatar, kling lip sync, kling lipsync, kolors, kling image, kling try-on, virtual try-on, kuaishou video"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Kling

Make video, avatars, lip sync, audio and images with Kling apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. V4 and V4 Flash bill per second. The `duration` field overrides a duration written in the prompt.
2. If `image` is set, the video uses the image's aspect ratio. `aspect_ratio` applies to text-to-video only.
3. Estimate cost first: `belt app estimate <app-id> --input input.json`.

## Procedure

1. All inputs: `belt app sample klingai/video-v4 --save input.json`. Edit it, then run with `--input input.json`.
2. Video:
   ```bash
   belt app run klingai/video-v4 --input '{"prompt": "a chef plating dessert", "duration": 10, "resolution": "1080p", "aspect_ratio": "16:9"}'
   belt app run klingai/video-v4 --input '{"prompt": "the bud opens", "image": "https://bud.jpg", "end_image": "https://flower.jpg"}'
   belt app run klingai/video-v4-flash --input '{"prompt": "a kickflip down stairs", "aspect_ratio": "9:16", "duration": 8}'
   belt app run klingai/video-v3 --input '{"prompt": "a lighthouse in a storm", "resolution": "4k", "duration": 10, "sound": true, "multi_shot": true}'
   ```
3. O1 reference images: name them in the prompt as `@image_1`, `@image_2`. To edit a video, set `reference_video_type` to `base`; `feature` uses it as a style/motion reference.
   ```bash
   belt app run klingai/video-o1 --input '{"prompt": "@image_1 walks through the market from @image_2", "reference_images": ["https://character.jpg", "https://market.jpg"], "aspect_ratio": "16:9", "duration": 8}'
   belt app run klingai/video-o1 --input '{"prompt": "change the season in @video_1 to winter", "reference_video": "https://clip.mp4", "reference_video_type": "base"}'
   ```
4. Avatar, lip sync, sound:
   ```bash
   belt app run klingai/avatar --input '{"image": "https://face.jpg", "audio": "https://speech.mp3", "prompt": "nods while talking", "mode": "pro", "aspect_ratio": "9:16"}'
   belt app run klingai/lip-sync --input '{"video": "https://speaker.mp4", "audio": "https://dialogue.mp3", "original_audio_volume": 0}'
   belt app run klingai/video-to-audio --input '{"video": "https://beach.mp4", "sound_effect_prompt": "waves, seagulls", "bgm_prompt": "calm guitar"}'
   ```
5. Images and try-on. Try-on default V1.5 (`kolors-virtual-try-on-v1-5`) accepts upper and lower garments merged into one clothing image.
   ```bash
   belt app run klingai/image-v3 --input '{"prompt": "ceramic mug on linen", "resolution": "2k", "aspect_ratio": "4:3", "n": 2}'
   belt app run klingai/image-3o --input '{"prompt": "the same sneaker at night", "image": "https://sneaker.jpg", "resolution": "4k", "aspect_ratio": "3:2"}'
   belt app run klingai/virtual-tryon --input '{"human_image": "https://person.jpg", "cloth_image": "https://jacket.jpg"}'
   ```
6. Image to video: make a keyframe with `klingai/image-v3` (`"aspect_ratio": "16:9"`). Pass its URL as `image` to `klingai/video-v4`.
7. Older versions (Video V2.5, V2.6, Image V1 to V2.1, Image O1): `belt app search "kling"`. All video apps: `belt app list --category video`.

## Reference

| App | App ID | Use | Price |
|---|---|---|---|
| Kling Video V4 | `klingai/video-v4` | Text/image-to-video, end frame, 3-30 s, native audio, auto shot-split | $0.157/s at 720p, $0.235/s at 1080p |
| Kling Video V4 Flash | `klingai/video-v4-flash` | Faster, cheaper V4 | $0.094/s at 720p |
| Kling Video O1 | `klingai/video-o1` | Reference images, video style transfer or editing | `belt app pricing <app-id>` |
| Kling Video V3 | `klingai/video-v3` | Up to 4K, multi-shot, synced audio | `belt app pricing <app-id>` |
| Kling Avatar | `klingai/avatar` | Talking head from photo + audio | $0.056/s (std), $0.112/s (pro) |
| Kling Lip Sync | `klingai/lip-sync` | Lip sync an existing video | $0.014/s, 5 s minimum |
| Kling Video to Audio | `klingai/video-to-audio` | SFX and music for a 3-20 s video | $0.0088 per video |
| Kling Image V3 | `klingai/image-v3` | Text-to-image at 1K/2K | $0.0035 per image |
| Kling Image 3O | `klingai/image-3o` | Up to 4K, image input, series | $0.028 per image (1K/2K), $0.056 (4K) |
| Kling Virtual Try-On | `klingai/virtual-tryon` | Clothing onto a person photo | `belt app pricing <app-id>` |

Video V4:

| Input | Type | Default | Values |
|---|---|---|---|
| `prompt` | string | required | Video description |
| `image` | file | - | Start frame: jpg/png, max 30MB, min 300px per side, aspect ratio 2:5 to 5:2 |
| `end_image` | file | - | End frame; needs `image` |
| `resolution` | enum | 1080p | 720p, 1080p |
| `aspect_ratio` | enum | 16:9 | 21:9, 16:9, 9:16, 1:1 (text-to-video only) |
| `duration` | integer | 5 | 3-30 s, billed per second |

V4 Flash: `prompt`, `image`, `aspect_ratio` (21:9, 16:9, 9:16, 1:1), `duration` (3-20). No `end_image`, no `resolution`. Output 720p.

Video O1 and V3 (both take `prompt`, `image` / `end_image` as first and end frame, `resolution`, `aspect_ratio`, `duration`):

| Input | O1 | V3 |
|---|---|---|
| `prompt` | Max 2500 chars; `@image_1`, `@video_1` refer to inputs | Max 3072 chars (2500 advised) |
| `resolution` | 720p, 1080p (default 1080p) | 720p, 1080p, 4k (default 1080p) |
| `aspect_ratio` | 16:9, 9:16, 1:1; no default; required for text-to-video | 16:9, 9:16, 1:1 (default 16:9) |
| `duration` | Default 5. Text-to-video: 5 or 10; with reference images: 3-10 | 3-15 s (default 5) |
| `reference_images` | file[], default []; max 7, max 4 with a reference video | - |
| `reference_video` | Style/motion reference or video to edit | - |
| `reference_video_type` | `feature` (default) or `base` | - |
| `watermark` | boolean, default false | - |
| `sound` | - | boolean, default true; synced audio |
| `multi_shot` | - | boolean, default true; multi-shot through prompt format |

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Streaming Results](https://inference.sh/docs/api/sdk/streaming), [Content Pipeline Example](https://inference.sh/docs/examples/content-pipeline).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@photo-to-video-animator
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
npx skills add spirit-sh/superpowers@video-prompt-guide
npx skills add spirit-sh/superpowers@seedance
npx skills add spirit-sh/superpowers@google-veo-video
npx skills add spirit-sh/superpowers@runway
npx skills add spirit-sh/superpowers@pixverse-video
```
