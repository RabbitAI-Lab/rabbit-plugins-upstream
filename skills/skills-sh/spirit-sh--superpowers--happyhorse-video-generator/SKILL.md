---
name: happyhorse-video-generator
description: "Generate and edit videos with Alibaba HappyHorse 1.0 apps through the inference.sh belt CLI. Models: HappyHorse T2V, I2V, R2V, Video Edit. Capabilities: text-to-video, image-to-video, reference-to-video, natural language video editing, character preservation, 720P/1080P, max 15 seconds. Use for: physically realistic video, video editing, character-consistent content, product demos, social media. Triggers: happyhorse, happy horse, alibaba video, happyhorse 1.0, dashscope video, alibaba happyhorse, video editing ai, ai video editor"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# HappyHorse 1.0 Video Generation

Generate and edit physically realistic videos with Alibaba HappyHorse 1.0 apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Select the app from the Apps table. To list them, run `belt app search "happyhorse"`.
2. Run it:
   ```bash
   # Text-to-video
   belt app run alibaba/happyhorse-1-0-t2v --input '{"prompt": "a dog running through autumn leaves in a park, slow motion", "duration": 10, "resolution": "1080P", "ratio": "16:9"}'

   # Image-to-video
   belt app run alibaba/happyhorse-1-0-i2v --input '{"first_frame": "https://your-image.jpg", "prompt": "slow camera zoom, clouds moving", "duration": 8, "resolution": "720P"}'

   # Reference-to-video, one or more characters
   belt app run alibaba/happyhorse-1-0-r2v --input '{"prompt": "a woman walking through a busy market", "reference_images": ["https://portrait.jpg"], "duration": 10, "resolution": "720P"}'
   belt app run alibaba/happyhorse-1-0-r2v --input '{"prompt": "two friends having coffee at a cafe", "reference_images": ["https://person1.jpg", "https://person2.jpg"], "ratio": "16:9"}'

   # Edit with text, with a reference image, or keeping the original audio
   belt app run alibaba/happyhorse-1-0-video-edit --input '{"video": "https://your-video.mp4", "prompt": "change the background to snowy mountains"}'
   belt app run alibaba/happyhorse-1-0-video-edit --input '{"video": "https://your-video.mp4", "prompt": "replace the person with the character from the reference image", "reference_images": ["https://character.jpg"]}'
   belt app run alibaba/happyhorse-1-0-video-edit --input '{"video": "https://your-video.mp4", "prompt": "make it a rainy day", "audio_setting": "origin"}'
   ```

## Reference

### Apps
| App | App id | Use for |
|---|---|---|
| T2V | `alibaba/happyhorse-1-0-t2v` | Text-to-video, physically realistic motion |
| I2V | `alibaba/happyhorse-1-0-i2v` | Animate one image |
| R2V | `alibaba/happyhorse-1-0-r2v` | Keep characters from max 9 reference images |
| Video Edit | `alibaba/happyhorse-1-0-video-edit` | Edit a video with natural language |

All apps: 720P/1080P, max 15 s.

### Inputs
Shared by all apps: `resolution` (enum 720P or 1080P, default 1080P), `seed` (integer, default random, repeatable output).

| App | Field | Type | Default | Values |
|---|---|---|---|---|
| T2V | `prompt` | string | required | Video description |
| T2V | `duration` | integer | 5 | 3-15 s |
| T2V | `ratio` | enum | 16:9 | 16:9, 9:16, 1:1, 4:3, 3:4 |
| T2V | `watermark` | boolean | false | Adds HappyHorse watermark |
| I2V | `first_frame` | file | required | JPEG, PNG, WebP |
| I2V | `prompt` | string | - | Optional description |
| I2V | `duration` | integer | 5 | 3-15 s |
| R2V | `prompt` | string | required | Scene description |
| R2V | `reference_images` | array | required | Max 9 character images |
| R2V | `duration` | integer | 5 | 3-15 s |
| R2V | `ratio` | enum | 16:9 | 16:9, 9:16, 1:1, 4:3, 3:4 |
| Video Edit | `video` | file | required | MP4/MOV, H.264 |
| Video Edit | `prompt` | string | required | Edit instruction |
| Video Edit | `reference_images` | array | - | Max 5 images |
| Video Edit | `audio_setting` | enum | auto | auto (app decides) or origin (keep original audio) |

### Pricing
720P: $0.14 per second. 1080P: $0.24 per second. Video Edit bills input + output duration.

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@seedance
npx skills add spirit-sh/superpowers@google-veo-video
npx skills add spirit-sh/superpowers@ai-image-generator
```

List video apps: `belt app list --category video`

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/examples/content-pipeline
