---
name: runway
description: "Make and transform video and images with Runway apps through the inference.sh belt CLI. Apps: Gen-4.5, Gen-4 Turbo, Aleph 2.0, Act-Two, Gen-4 Image, Gen-4 Image Turbo. Features: text-to-video, image-to-video, 2-10s duration, video-to-video with keyframe guidance, character performance transfer from a reference video, text-to-image with tagged reference images. Use for: cinematic clips, animating stills, restyling footage, reframing aspect ratio, character animation, consistent characters across images. Triggers: runway, runwayml, runway gen 4, gen-4, gen 4.5, gen-4.5, gen-4 turbo, runway aleph, aleph 2, act-two, act two, runway act, runway image, gen-4 image, runway video, performance transfer"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Runway

Make, transform and animate video and images with Runway apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Write `ratio` as pixels (`1280:720`), not `16:9`. Exception: Aleph 2.0 `target_aspect_ratio` takes `16:9` style values.
2. Gen-4.5 text-to-video accepts only `1280:720` or `720:1280`. Other ratios need an `image`.
3. Estimate cost first: `belt app estimate runway/gen-4-5 --input input.json`.

## Procedure

1. To see all inputs, write a sample, edit it, then run it:
   ```bash
   belt app sample runway/gen-4-5 --save input.json
   belt app run runway/gen-4-5 --input input.json
   ```
2. Text or image to video (Gen-4.5). Omit `image` for text-to-video:
   ```bash
   belt app run runway/gen-4-5 --input '{
     "prompt": "the cat turns its head toward the window, curtains moving",
     "image": "https://cat-photo.jpg",
     "ratio": "960:960",
     "duration": 5
   }'
   ```
   For fast image-to-video, use `runway/gen-4-turbo` with the same fields.
3. Transform a video (Aleph 2.0). Optional: reframe with `target_aspect_ratio`, guide with `keyframes`:
   ```bash
   belt app run runway/aleph-2 --input '{
     "video": "https://interview.mp4",
     "prompt": "restyle as a hand-painted watercolor animation",
     "target_aspect_ratio": "9:16",
     "keyframes": [
       {"seconds": 0, "image": "https://watercolor-frame.jpg"},
       {"seconds": 4, "image": "https://watercolor-frame-2.jpg", "range": 1}
     ]
   }'
   ```
   `range` is the number of seconds around the timestamp that the keyframe guides.
4. Transfer a performance (Act-Two). The character copies the motion in `reference_video`:
   ```bash
   belt app run runway/act-two --input '{
     "character": "https://cartoon-character.png",
     "character_type": "image",
     "reference_video": "https://me-talking.mp4",
     "body_control": true,
     "expression_intensity": 4,
     "ratio": "1280:720"
   }'
   ```
   If the character is already in a video, set `"character_type": "video"`.
5. Text to image with consistent subjects (Gen-4 Image). Tag each reference and write `@tag` in the prompt:
   ```bash
   belt app run runway/gen-4-image --input '{
     "prompt": "@maya sitting in @cafe reading a book, morning light",
     "reference_images": [
       {"image": "https://maya-portrait.jpg", "tag": "maya"},
       {"image": "https://cafe-interior.jpg", "tag": "cafe"}
     ],
     "ratio": "1360:768"
   }'
   ```
6. Fast edit of one reference image (Gen-4 Image Turbo):
   ```bash
   belt app run runway/gen-4-image-turbo --input '{
     "prompt": "the character standing on @rooftop at night",
     "image": "https://hero-character.jpg",
     "additional_references": [{"image": "https://rooftop.jpg", "tag": "rooftop"}],
     "ratio": "1024:1024"
   }'
   ```
7. Consistent character to video: make a keyframe with step 5 at `1280:720`. Then pass its URL as `image` to step 2 (for example `"duration": 8`).
8. Find other Runway apps: `belt app search "runway"`. All video apps: `belt app list --category video`.

## Reference

| App | App ID | Use | Price |
|---|---|---|---|
| Gen-4.5 | `runway/gen-4-5` | Top quality text/image-to-video, 2-10 s | $0.12/sec |
| Gen-4 Turbo | `runway/gen-4-turbo` | Fast image-to-video, image required | $0.05/sec |
| Aleph 2.0 | `runway/aleph-2` | Video-to-video with text and keyframes | $0.28/sec |
| Act-Two | `runway/act-two` | Animate a character from a reference performance | $0.05/sec |
| Gen-4 Image | `runway/gen-4-image` | Text-to-image, optional tagged references | $0.05/image (720p), $0.08/image (1080p) |
| Gen-4 Image Turbo | `runway/gen-4-image-turbo` | Fast image from a required reference image | $0.02/image |

All apps accept an integer `seed` for repeatable results.

Gen-4.5 (Gen-4 Turbo: same fields, `image` required):

| Input | Type | Default | Values |
|---|---|---|---|
| `prompt` | string | required | Max 1000 chars |
| `image` | file | - | Start image |
| `ratio` | enum | 1280:720 | 1280:720, 720:1280; with `image` also 1104:832, 832:1104, 960:960, 1584:672 |
| `duration` | integer | 5 | 2-10 s |

Aleph 2.0:

| Input | Type | Default | Values |
|---|---|---|---|
| `video` | file | required | Max 16MB |
| `prompt` | string | - | Change to make |
| `target_aspect_ratio` | enum | - | 16:9, 4:3, 3:2, 1:1, 2:3, 3:4, 9:16, 21:9 |
| `keyframes` | object[] | - | Max 5 `{seconds, image, range}` |

Act-Two:

| Input | Type | Default | Values |
|---|---|---|---|
| `character` | file | required | Image max 5MB, video max 16MB |
| `character_type` | enum | image | image, video |
| `reference_video` | file | required | 3-30 s, max 16MB |
| `ratio` | enum | 1280:720 | 1280:720, 720:1280, 960:960, 1104:832, 832:1104, 1584:672 |
| `body_control` | boolean | false | Adds non-facial movement and gestures |
| `expression_intensity` | integer | - | 1-5, higher = more expressive |

Gen-4 Image / Turbo:

| Input | Type | Default | Values |
|---|---|---|---|
| `prompt` | string | required | `@tagName` refers to a tagged image |
| `image` | file | required (Turbo only) | Image that Turbo transforms |
| `reference_images` | object[] | - | Gen-4 Image: `{image, tag}` |
| `additional_references` | object[] | - | Turbo: extra `{image, tag}` |
| `ratio` | enum | 1280:720 | 1280:720, 720:1280, 720:720, 960:720, 720:960, 1680:720, 1920:1080, 1080:1920, 1024:1024, 1080:1080, 1168:880, 1360:768, 1440:1080, 1080:1440, 1808:768, 2112:912 |

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Streaming Results](https://inference.sh/docs/api/sdk/streaming), [Content Pipeline Example](https://inference.sh/docs/examples/content-pipeline).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@photo-to-video-animator
npx skills add spirit-sh/superpowers@video-prompt-guide
npx skills add spirit-sh/superpowers@kling
npx skills add spirit-sh/superpowers@pixverse-video
npx skills add spirit-sh/superpowers@seedance
npx skills add spirit-sh/superpowers@google-veo-video
```
