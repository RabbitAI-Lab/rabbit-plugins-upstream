---
name: talking-head-video-production
description: "Produce talking head videos with AI avatars, lipsync and voiceover. Recommended: P-Video-Avatar (fastest, cheapest, built-in TTS). Also covers OmniHuman, PixVerse, Fabric. Includes portrait requirements, audio quality and production workflows. Use for: spokesperson videos, course content, social media, presentations, demos. Triggers: talking head, avatar video, lipsync, lip sync, ai spokesperson, virtual presenter, ai presenter, omnihuman, talking avatar, video presenter, ai talking head, presenter video, ai face video, p-video-avatar"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Talking Head Production

Make talking head videos with AI avatars and lipsync through the [inference.sh](https://inference.sh) belt CLI.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The portrait sets the output quality. Check it against the portrait table before each run.
2. Start with `pruna/p-video-avatar`. Use other apps only for features it does not have.
3. For content longer than approx. 60 s, make segments from the same portrait and merge them.

## Procedure

1. If no portrait exists, generate one:
   ```bash
   belt app run pruna/p-image --input '{
     "prompt": "professional headshot of a friendly business person, soft studio lighting, clean grey background, head and shoulders, direct eye contact, neutral pleasant expression, photorealistic",
     "aspect_ratio": "9:16"
   }'
   ```
2. Make the video with built-in TTS:
   ```bash
   belt app run pruna/p-video-avatar --input '{
     "image": "https://portrait.jpg",
     "voice_script": "Welcome to the product tour. I will show you three features.",
     "voice": "Puck (Male)",
     "voice_language": "English (US)",
     "resolution": "720p"
   }'
   ```
3. To control style, add `voice_prompt` and `video_prompt`:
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

### Own audio
Any app accepts an audio file:
```bash
belt app run pruna/p-video-avatar --input '{"image": "https://portrait.jpg", "audio": "https://speech.mp3"}'
belt app run bytedance/omnihuman-1-5 --input '{"image": "https://portrait.jpg", "audio": "https://speech.mp3"}'
```

### Apps without TTS
1. Make speech: `belt app run falai/dia-tts --input '{"text": "[S1] Your narration script here."}'`
2. Pass the audio URL as `audio` to `bytedance/omnihuman-1-5` with the `image`.

### Two characters
OmniHuman 1.5 supports max 2 characters.
```bash
belt app run falai/dia-tts --input '{
  "text": "[S1] Tell me about the new feature. [S2] We built a real-time analytics dashboard. [S1] How long did it take? [S2] Two weeks."
}'
belt app run bytedance/omnihuman-1-5 --input '{"image": "https://two-person-portrait.png", "audio": "<audio-url>"}'
```

### Long form
```bash
belt app run pruna/p-video-avatar --input '{"image": "https://portrait.jpg", "voice_script": "Segment one..."}' --no-wait
belt app run pruna/p-video-avatar --input '{"image": "https://portrait.jpg", "voice_script": "Segment two..."}' --no-wait
belt app run infsh/media-merger --input '{
  "media_files": [
    {"file": "segment1.mp4"},
    {"file": "segment2.mp4"}
  ]
}'
```

### Other languages
Set `voice_language`. Example: `"voice": "Kore (Female)", "voice_language": "Spanish"` or `"voice": "Leda (Female)", "voice_language": "Japanese"`. Write `voice_script` in that language.

### Dub an existing video
1. Transcribe: `belt app run openai/gpt-transcribe --input '{"audio": "https://video.mp4"}'`
2. Translate the text (by hand or with an LLM).
3. Make speech: `belt app run falai/kokoro-tts --input '{"prompt": "<translated-text>"}'`
4. Lipsync:
   ```bash
   belt app run infsh/latentsync-1-6 --input '{
     "video_path": "https://original-video.mp4",
     "audio_path": "<new-audio-url>"
   }'
   ```

## Reference

### Portrait requirements
| Requirement | Spec | Reason |
|---|---|---|
| Center framed | Face in center | App expects the face position |
| Head and shoulders | Crop below chest | Natural gestures |
| Eyes to camera | Direct frontal gaze | Viewer connection |
| Neutral expression | Slight smile OK; no laugh or frown | Animation start point |
| Clear face | No sunglasses, heavy shadows or obstructions | Feature detection |
| Resolution | Face region min 512x512, 1024x1024+ preferred | Detail |

Framing: minimal headroom, eyes on the top 1/3 line, head and shoulders visible, crop below chest.

Backgrounds: solid color (clean, easy to composite), soft bokeh (lifestyle), office/studio (business), dynamic (P-Video-Avatar `video_prompt`).

### Apps
| App | App id | Built-in TTS | Use for |
|---|---|---|---|
| P-Video-Avatar | `pruna/p-video-avatar` | Yes, 30 voices, 10 languages | Default: speed, cost, quality |
| OmniHuman 1.5 | `bytedance/omnihuman-1-5` | No | Multi-character, gestures |
| OmniHuman 1.0 | `bytedance/omnihuman-1-0` | No | Single character |
| Fabric 1.0 | `falai/fabric-1-0` | Yes | Talking image with lipsync |
| PixVerse Lipsync | `falai/pixverse-lipsync` | Yes | Lipsync an existing video |

P-Video-Avatar is 18x faster and 6x cheaper than the alternatives.

| App | Time per 1 s of video | Price per second |
|---|---|---|
| P-Video-Avatar | approx. 1.83 s | $0.025 |
| OmniHuman 1.5 | approx. 28 s (15x slower) | $0.16 (6.4x more) |
| Fabric 1.0 | approx. 34 s (18x slower) | $0.14 (5.6x more) |

### P-Video-Avatar voices
- Female: Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina, Erinome, Laomedeia, Achernar, Gacrux, Pulcherrima, Vindemiatrix, Sulafat
- Male: Puck, Charon, Fenrir, Orus, Enceladus, Iapetus, Umbriel, Algenib, Algieba, Schedar, Achird, Zubenelgenubi, Sadachbia, Sadaltager, Alnilam, Rasalgethi
- Languages: English (US), English (UK), Spanish, French, German, Italian, Portuguese (Brazil), Japanese, Korean, Hindi

### Own audio quality
Audio quality controls lipsync accuracy.
| Property | Target | Reason |
|---|---|---|
| Background noise | None or minimal | Noise breaks lipsync timing |
| Volume | Constant | Prevents sync drift |
| Sample rate | 44.1kHz or 48kHz | Standard |
| Format | MP3 128kbps+ or WAV | All apps accept it |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Blurry face, poor lipsync | Low-res portrait | Face region 1024x1024+ |
| Mouth not tracked | Profile or side angle | Frontal or near-frontal portrait |
| Lipsync drifts | Noisy audio | Built-in TTS or clean recording |
| Quality drops over time | Clip too long | Split into segments and merge |
| Face features hidden | Sunglasses or obstruction | Clear face |
| Uncanny animation | Uneven lighting | Even, soft lighting |

## Related skills

```bash
npx skills add spirit-sh/superpowers@p-video-avatar-maker
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@ai-image-generator
```

List all apps: `belt app list`
