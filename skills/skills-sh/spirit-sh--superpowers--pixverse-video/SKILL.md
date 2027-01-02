---
name: pixverse-video
description: "Generate, extend, compose, edit and lip sync videos with PixVerse apps through the inference.sh belt CLI. Models: PixVerse V6, C1, Extend, Fusion, Modify, Lip Sync, Avatar, plus PixVerse Lipsync on fal.ai. Capabilities: text-to-video, image-to-video, 360p-1080p, 5-15s, video continuation, multi-subject composition from reference images, text-guided video editing with masks and reference images, lip sync from audio or TTS, talking avatars from a portrait. Use for: social clips, long sequences made by extension, specific people, products or pets in one scene, subject swaps in footage, dubbing, talking presenters. Triggers: pixverse, pixverse v6, pixverse c1, pixverse extend, pixverse fusion, pixverse modify, pixverse lipsync, pixverse lip sync, pixverse avatar, extend video, video continuation, compose subjects video, reference to video"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# PixVerse Video Generation

Generate, extend, compose, edit and lip sync videos with PixVerse apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Select the app (Apps table). List all: `belt app search "pixverse"`.
2. Check its input limits.
3. Run it.
4. To make a longer sequence, pass the output URL to `pixverse/extend`. Repeat while the source stays under 30 s.

```bash
# Text-to-video
belt app run pixverse/v6 --input '{
  "prompt": "a puppy chases soap bubbles across a sunny lawn, low tracking camera, shallow depth of field",
  "quality": "1080p",
  "duration": 8,
  "aspect_ratio": "16:9",
  "negative_prompt": "blurry, distorted faces"
}'

# Image-to-video (output uses the image aspect ratio)
belt app run pixverse/v6 --input '{"prompt": "she turns to the camera and smiles", "image": "https://portrait.jpg", "quality": "720p", "duration": 5}'

# Fast motion
belt app run pixverse/c1 --input '{"prompt": "a motorcycle races along a coastal road, tracking shot", "motion_mode": "fast", "quality": "720p", "aspect_ratio": "9:16", "duration": 5}'

# Extend
belt app run pixverse/extend --input '{"video": "<video-url>", "prompt": "the puppy catches a bubble and tumbles", "duration": 8, "quality": "720p"}'

# Fusion
belt app run pixverse/fusion --input '{
  "prompt": "@dog runs up to @girl on @beach and she throws a frisbee",
  "image_references": [
    {"image": "https://my-dog.jpg", "ref_name": "dog", "type": "subject"},
    {"image": "https://girl.jpg", "ref_name": "girl", "type": "subject"},
    {"image": "https://beach.jpg", "ref_name": "beach", "type": "background"}
  ],
  "model": "v6",
  "quality": "720p",
  "duration": 5,
  "aspect_ratio": "16:9"
}'

# Modify
belt app run pixverse/modify --input '{"video": "https://street-scene.mp4", "prompt": "replace the red car with the car in @img0", "reference_images": ["https://blue-sports-car.jpg"]}'

# Lip sync: audio, or TTS
belt app run pixverse/lip-sync --input '{"video": "https://presenter.mp4", "audio": "https://voiceover.mp3"}'
belt app run pixverse/lip-sync --input '{"video": "https://presenter.mp4", "tts_text": "Welcome back. Today we test three cameras.", "tts_speaker_id": "auto"}'

# Talking avatar
belt app run pixverse/avatar --input '{"image": "https://headshot.jpg", "tts_text": "Hi, I am your onboarding guide. Let me show you the dashboard.", "tts_speaker_id": "auto", "quality": "1080p", "prompt": "friendly expression, small hand gestures"}'

# fal.ai lip sync
belt app run falai/pixverse-lipsync --input '{"video": "https://speaker.mp4", "text": "Thanks for watching.", "voice_id": "Emily"}'
```

Lip sync a generated clip: generate a talking shot with `pixverse/v6` (for example `"quality": "1080p", "duration": 10`), then pass its URL as `video` to `pixverse/lip-sync` with `audio`.

## Reference

### Apps
| App | App id | Use for |
|---|---|---|
| PixVerse V6 | `pixverse/v6` | General text-to-video and image-to-video, 360p-1080p, 5-15 s |
| PixVerse C1 | `pixverse/c1` | Advanced text-to-video and image-to-video, 360p-1080p, 5-15 s |
| PixVerse Extend | `pixverse/extend` | Continue a video by 5 s or 8 s |
| PixVerse Fusion | `pixverse/fusion` | Compose 1-3 subject/background images into one scene |
| PixVerse Modify | `pixverse/modify` | Text edit of video: swap subjects, add elements, restyle regions |
| PixVerse Lip Sync | `pixverse/lip-sync` | Sync mouth in a video to audio or TTS |
| PixVerse Avatar | `pixverse/avatar` | Talking avatar from a portrait and audio or TTS |
| PixVerse Lipsync (fal.ai) | `falai/pixverse-lipsync` | Lip sync with audio or TTS, 14 named voices |

V6 and C1 have the same inputs. Billing is per second. Prompt length: 25-200 words.

### V6 / C1 inputs
| Field | Type | Default | Values |
|---|---|---|---|
| `prompt` | string | required | 25-200 words |
| `image` | file | - | PNG/JPG/WebP, max 10000px; image-to-video |
| `quality` | enum | 720p | 360p/540p/720p/1080p |
| `duration` | integer | 5 | 5-15 s |
| `aspect_ratio` | enum | 16:9 | 16:9, 9:16, 1:1, 4:3, 3:4; text-to-video only |
| `negative_prompt` | string | - | Things to avoid |
| `motion_mode` | enum | normal | normal/fast |
| `seed` | integer | - | 0 to 2147483647 |

### Extend inputs
| Field | Type | Default | Values |
|---|---|---|---|
| `video` | file | required | MP4/MOV, max 50MB, max 1920px, max 30 s |
| `prompt` | string | required | Next action, max 2048 chars |
| `quality` | enum | 720p | 360p/540p/720p/1080p |
| `duration` | integer | 5 | 5 or 8; 1080p allows 5 only |
| `motion_mode` | enum | normal | normal, fast; fast only for 5 s and not at 1080p |
| `negative_prompt` | string | - | Things to avoid |
| `seed` | integer | - | Repeatable output |

### Fusion inputs
| Field | Type | Default | Values |
|---|---|---|---|
| `prompt` | string | required | Write `@ref_name ` with a trailing space for each reference |
| `image_references` | object[] | required | 1-3 `{image, ref_name, type}`; `ref_name` unique; `type` subject (default) or background |
| `model` | enum | v6 | v6/c1 |
| `quality` | enum | 720p | 360p/540p/720p/1080p |
| `duration` | integer | 5 | 5-15 s |
| `aspect_ratio` | enum | 16:9 | 16:9/9:16/1:1/4:3/3:4 |
| `seed` | integer | - | Repeatable output |

### Other app limits
| App | Limits |
|---|---|
| `pixverse/modify` | Refer to `reference_images` as `@img0`, `@img1`, `@img2` (max 3). Refer to mask selections as `@selection0`, `@selection1`. Output 540p. Video max 100MB, 1920px, 30 s. |
| `pixverse/lip-sync` | Video MP4/MOV/WebM, max 100MB, 60 s. Audio MP3/WAV/M4A/AAC, max 60 s. Give `audio` or `tts_text`. `tts_text` max 200 chars, needs `tts_speaker_id` (`auto` selects a voice). |
| `pixverse/avatar` | Portrait PNG/JPG/WebP, max 20MB. Audio max 30 s, or `tts_text` 30-200 chars with `tts_speaker_id`. |
| `falai/pixverse-lipsync` | `voice_id`: Emily, James, Isabella, Liam, Chloe, Adrian, Harper, Ava, Sophia, Julia, Mason, Jack, Oliver, Ethan, Auto (default). Give `audio` (WAV/MP3) in place of `text` for a recording. |

### Pricing
Price depends on resolution and duration. Check it with `belt app pricing <app-id>`. Estimate one input with `belt app estimate <app-id> --input input.json`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@photo-to-video-animator
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
npx skills add spirit-sh/superpowers@video-prompt-guide
npx skills add spirit-sh/superpowers@kling
npx skills add spirit-sh/superpowers@runway
npx skills add spirit-sh/superpowers@seedance
npx skills add spirit-sh/superpowers@google-veo-video
```

List video apps: `belt app list --category video`

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/examples/content-pipeline
