---
name: seedance
description: "Generate video with ByteDance Seedance 2.5 through the inference.sh belt CLI. One app for text-to-video, image-to-video and reference-to-video with synced audio, max 1080p, 4-30 s. Draft mode for fast previews. Studio variant with a private asset library for portrait consistency. Use for: social media videos, music videos, product demos, animated content, AI video with sound. Triggers: seedance, seedance 2, seedance 2.5, bytedance video, seedance t2v, seedance i2v, seedance r2v, video with audio, bytedance seedance, seedance studio"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Seedance 2.5

Generate video with synced audio from ByteDance Seedance 2.5 on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Use one mode only. DO NOT combine `image`/`end_image` with `reference_*` inputs.
2. `end_image` needs `image`.
3. In prompts, name assets by type and index: `Image 1`, `Video 2`, `Audio 1`. The index is the position in that type's array.
4. DO NOT put asset IDs in prompts.
5. `safety_identifier`: max 64 chars. Use a hash of the user ID.

## Procedure

1. Log in: `belt login`
2. Select the app and the mode (see Reference). The app infers the mode from the inputs.
3. Optional: add `"draft": true` for a fast, low-cost 480p preview. It returns a `draft_task_id`. Pass it later to render the selected take at 1080p.
4. Run the app:

```bash
# Text-to-video with audio
belt app run bytedance/seedance-2-5 --input '{"prompt": "storm waves breaking on rocks, dramatic cinematic shot", "generate_audio": true, "duration": 10, "ratio": "16:9"}'
# Image-to-video
belt app run bytedance/seedance-2-5 --input '{"image": "https://your-image.jpg", "prompt": "slow camera drift, leaves moving in wind", "generate_audio": true}'
# Several reference images: character, outfit, scene
belt app run bytedance/seedance-2-5 --input '{"prompt": "The girl from Image 1 wearing the outfit from Image 2 walks through the cafe from Image 3", "reference_images": ["https://character-portrait.jpg", "https://outfit-reference.jpg", "https://cafe-scene.jpg"], "generate_audio": true, "duration": 8}'
# Video edit: replace an element
belt app run bytedance/seedance-2-5 --input '{"prompt": "Replace the perfume in Video 1 with the face cream from Image 1, keep all motion and camera work", "reference_images": ["https://face-cream.jpg"], "reference_videos": ["https://original-video.mp4"], "generate_audio": true}'
# Studio: portrait consistency
belt app run bytedance/seedance-2-5-studio --input '{"prompt": "The person in Image 1 smiles at the camera, golden hour, cinematic", "reference_images": ["https://portrait.jpg"], "safety_identifier": "user-abc123", "generate_audio": true}'
# Product ad, mixed references, vertical
belt app run bytedance/seedance-2-5 --input '{"prompt": "POV product ad. Image 1 is the opening frame. Camera style from Video 1. Music from Audio 1.", "reference_images": ["https://product-hero.jpg", "https://product-detail.jpg"], "reference_videos": ["https://camera-style.mp4"], "reference_audios": ["https://bgm.mp3"], "generate_audio": true, "ratio": "9:16", "duration": 11}'
```

## Reference

### Apps

| App | App ID | Use for |
|---|---|---|
| Seedance 2.5 | `bytedance/seedance-2-5` | Highest quality, max 1080p, 4-30 s |
| Seedance 2.5 Studio | `bytedance/seedance-2-5-studio` | Same, plus private asset library for portrait consistency |

Both apps do all modes below with synced audio. Studio uploads reference images automatically to the BytePlus private virtual portrait library, for consistent faces and branded characters.

### Modes

| Mode | Inputs | Result |
|---|---|---|
| Text-to-video | `prompt` | Video from text |
| Image-to-video | `prompt` + `image` | Animates a still image (first frame) |
| First + last frame | `prompt` + `image` + `end_image` | Fixed start and end frames |
| Multimodal reference | `prompt` + `reference_images` / `reference_videos` / `reference_audios` | Guided by reference material |

### Inputs

| Field | Type | Default | Value |
|---|---|---|---|
| `prompt` | string | required | Video description |
| `generate_audio` | boolean | true | Synced audio |
| `duration` | integer | -1 | 4-30 s, or -1 = auto |
| `ratio` | enum | adaptive | 21:9, 16:9, 4:3, 1:1, 3:4, 9:16, adaptive |
| `resolution` | enum | 720p | 480p, 720p, 1080p |
| `seed` | integer | -1 | Reproducibility; -1 = random |
| `watermark` | boolean | false | Adds a watermark |
| `draft` | boolean | false | Fast 480p preview; returns `draft_task_id` for the final 1080p render |
| `safety_identifier` | string | - | Unique end-user ID for safety policy, max 64 chars |
| `image` | file | - | First frame. Not with reference inputs |
| `end_image` | file | - | Last frame. Needs `image` |
| `reference_images` | file[] | - | Max 30. Not with `image`/`end_image` |
| `reference_videos` | file[] | - | Max 10. 2-30 s each, max 30 s total. mp4/mov |
| `reference_audios` | file[] | - | Max 10. 2-30 s each, max 30 s total. wav/mp3. Audio-only input works |

### Prompt formulas

| Use | Formula |
|---|---|
| Image reference | "Refer to the [subject] from [Image N] to generate [scene], keeping [subject] consistent" |
| Video reference | "Refer to the [camera movement/action] from [Video N]" |
| Audio reference | "[Character] says: [dialogue], voice style referenced from [Audio N]" |
| Edit: add | "At [timing] of [Video N], add [element]" |
| Edit: remove | "Remove [element] from [Video N], keeping the rest unchanged" |
| Edit: modify | "Replace [element] in [Video N] with [new element]" |
| Extend forward | "Generate content after [Video N]: [description]" |
| Extend backward | "Extend the opening of [Video N]: [description]" |
| Stitch | "[Video 1] + [transition] + followed by [Video 2]" |

### Price

Both apps: $6.40-$11.70 per M tokens. The rate depends on resolution and input type. Tokens = `(width x height x fps x duration) / 1024`.

Search apps: `belt app search "seedance"`. List video apps: `belt app list --category video`.

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Streaming Results](https://inference.sh/docs/api/sdk/streaming), [Content Pipeline Example](https://inference.sh/docs/examples/content-pipeline).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@google-veo-video
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@ai-avatar-video-maker   # lipsync
```
