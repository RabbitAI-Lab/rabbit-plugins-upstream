---
name: p-video-avatar-maker
description: "Generate talking head avatar videos with Pruna P-Video-Avatar through the inference.sh belt CLI. Turns one portrait image into a speaking video with built-in TTS; 18x faster and 6x cheaper than competitors. Models: P-Video-Avatar, P-Image (for portrait generation). Capabilities: text-to-avatar, audio-driven avatars, 30 voices, 10 languages, 720p/1080p, built-in TTS, dynamic backgrounds, full-body control. Use for: AI presenters, product demos, explainer videos, virtual influencers, marketing, education, multilingual content, UGC, gaming avatars. Triggers: avatar video, talking head, ai avatar, p-video-avatar, pruna avatar, video avatar, ai presenter, digital human, virtual presenter, lipsync, talking avatar, ai spokesperson, heygen alternative, synthesia alternative, veed alternative, fabric alternative, omnihuman alternative"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Pruna P-Video-Avatar

Make a talking head video from one portrait image with the [inference.sh](https://inference.sh) belt CLI.

Quality is equal to Veo 3.0. It is 18x faster and 6x cheaper than Fabric, OmniHuman and HeyGen.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. If no portrait exists, generate one. For vertical video, use `9:16`:
   ```bash
   belt app run pruna/p-image --input '{
     "prompt": "professional headshot of a young woman, neutral background, looking at camera, studio lighting, photorealistic",
     "aspect_ratio": "9:16"
   }'
   ```
2. Run the avatar with a script:
   ```bash
   belt app run pruna/p-video-avatar --input '{
     "image": "<image-url-from-step-1>",
     "voice_script": "Hi! Let me show you our latest features.",
     "voice": "Puck (Male)",
     "voice_language": "English (US)",
     "resolution": "720p"
   }'
   ```
3. Optional settings:
   - Own audio in place of TTS: `{"image": "https://portrait.jpg", "audio": "https://speech.mp3"}`. If you give both `audio` and `voice_script`, `audio` wins.
   - Style and 1080p:
     ```bash
     belt app run pruna/p-video-avatar --input '{
       "image": "https://portrait.jpg",
       "voice_script": "This is big news for our community!",
       "voice": "Aoede (Female)",
       "voice_prompt": "Enthusiastic and energetic tone, slightly faster pace",
       "video_prompt": "The person is presenting on stage with dramatic lighting",
       "resolution": "1080p"
     }'
     ```
   - Other language: set `voice_language` and write `voice_script` in it. Example: `"voice": "Kore (Female)", "voice_language": "Spanish"` or `"voice": "Leda (Female)", "voice_language": "Japanese"`.
   - Repeatable output: `"seed": 42`.

Tips:
- Use a front-facing portrait with good light.
- The output aspect ratio is the input image aspect ratio.
- `video_prompt` controls background and body language. `voice_prompt` controls style, emotion and pace.
- Keep videos under 3 min for visual consistency.

## Reference

### Inputs
| Field | Type | Default | Meaning |
|---|---|---|---|
| `image` | file | required | Portrait: jpg, jpeg, png, webp |
| `voice_script` | string | - | Text to speak |
| `audio` | file | - | Audio; overrides voice_script |
| `voice` | string | "Zephyr (Female)" | Voice |
| `voice_language` | string | "English (US)" | Output language |
| `resolution` | string | "720p" | 720p or 1080p |
| `video_prompt` | string | "The person is talking." | Behavior and background |
| `voice_prompt` | string | "Say the following." | Tone, pace, emotion |
| `seed` | int | random | Repeatable output |
| `disable_safety_filter` | bool | true | Turns off the content filter |
| `disable_prompt_upsampling` | bool | false | Skips prompt enhancement |

### Voices and languages
- Female: Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina, Erinome, Laomedeia, Achernar, Gacrux, Pulcherrima, Vindemiatrix, Sulafat
- Male: Puck, Charon, Fenrir, Orus, Enceladus, Iapetus, Umbriel, Algenib, Algieba, Schedar, Achird, Zubenelgenubi, Sadachbia, Sadaltager, Alnilam, Rasalgethi
- Languages: English (US), English (UK), Spanish, French, German, Italian, Portuguese (Brazil), Japanese, Korean, Hindi

### Pricing
720p: $0.025 per second of output. 1080p: $0.045 per second. Example: 30 s at 720p = $0.75.

### Comparison
| Property | P-Video-Avatar | Fabric 1.0 | OmniHuman 1.5 | HeyGen Avatar 4 |
|---|---|---|---|---|
| Time per 1 s of video | approx. 1.83 s | approx. 34 s (18x slower) | approx. 28 s (15x slower) | approx. 26 s (14x slower) |
| Price per second | $0.025 | $0.14 (5.6x) | $0.16 (6.4x) | $0.075 (3x) |
| Built-in TTS | Yes | Yes | No | Yes |
| Dynamic background | Yes | Yes | No | Yes |
| 1080p | Yes | No | No | Yes |

### Use cases
Marketing (product demos, UGC-style ads), education (courses, explainers, tutoring), localization (10 languages from one image), social media (virtual influencers), corporate (training, onboarding, announcements), gaming (characters, NPC dialogue), customer support (personal video replies).

### Other Pruna apps
```bash
belt app run pruna/p-image --input '{"prompt": "professional headshot portrait"}'
belt app run pruna/p-video-2 --input '{"prompt": "cinematic scene"}'
belt app run pruna/p-image-edit --input '{"prompt": "change background", "images": ["https://photo.jpg"]}'
```
List Pruna apps: `belt app list --search "pruna"`

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@p-video
npx skills add spirit-sh/superpowers@p-image
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-image-generator
```

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/examples/content-pipeline
