---
name: ai-avatar-video-maker
description: "Create AI avatar and talking head videos with the inference.sh belt CLI. Default: P-Video-Avatar (fastest, cheapest, built-in TTS). Also: OmniHuman, Fabric, PixVerse. Audio: Inworld TTS-2 (100+ languages, emotion steering for characters), ElevenLabs, Kokoro. Capabilities: audio-driven avatars, text-to-avatar, lipsync videos, talking head generation, virtual presenters, UGC content. Use for: AI presenters, explainer videos, virtual influencers, dubbing, marketing videos, UGC ads, gaming avatars, NPC dialogue. Triggers: ai avatar, talking head, lipsync, avatar video, virtual presenter, ai spokesperson, audio driven video, heygen alternative, synthesia alternative, talking avatar, lip sync, video avatar, ai presenter, digital human, ugc, ugc video, ugc ad, avatar ugc"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Avatar & Talking Head Videos

Make a portrait speak a script or an audio file with avatar apps on [inference.sh](https://inference.sh).

![AI Avatar & Talking Head Videos](https://cloud.inference.sh/app/files/u/4mg21r6ta37mpaz6ktzwtt8krr/01kg0tszs96s0n8z5gy8y5mbg7.jpeg)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Use `pruna/p-video-avatar` by default. It has built-in TTS, so no audio step is needed.
2. Use OmniHuman only for multi-character images. Use PixVerse or LatentSync only to lipsync an existing video.
3. Use a front-facing, well-lit portrait. Use clear audio with low background noise.
4. The P-Video-Avatar output aspect ratio is the input image aspect ratio. For vertical video, use a `9:16` portrait.

## Procedure

### Script to avatar (default)
1. Optional: generate a portrait with `pruna/p-image`:
   ```bash
   belt app run pruna/p-image --input '{
     "prompt": "professional headshot portrait of a young woman, neutral background, looking at camera, studio lighting, photorealistic",
     "aspect_ratio": "9:16"
   }'
   ```
   For UGC, describe a casual selfie in a home setting with natural light.
2. Run P-Video-Avatar:
   ```bash
   belt app run pruna/p-video-avatar --input '{
     "image": "<image-url-from-step-1>",
     "voice_script": "Welcome. Today I will show you three key features.",
     "voice": "Puck (Male)",
     "voice_language": "English (US)",
     "voice_prompt": "Enthusiastic and energetic tone",
     "video_prompt": "The person is presenting on stage with dramatic lighting",
     "resolution": "1080p"
   }'
   ```
3. To use an audio file instead of TTS, pass `audio` and omit `voice_script`:
   ```bash
   belt app run pruna/p-video-avatar --input '{"image": "https://portrait.jpg", "audio": "https://speech.mp3"}'
   ```

### Batch: one script, several presenters
```bash
for voice in "Zephyr (Female)" "Puck (Male)" "Aoede (Female)"; do
  belt app run pruna/p-video-avatar --input "{
    \"image\": \"https://portrait.jpg\",
    \"voice_script\": \"Five minutes and my morning routine is done.\",
    \"voice\": \"$voice\",
    \"voice_prompt\": \"Casual, authentic, like a real testimonial\",
    \"video_prompt\": \"Person talking to camera in a bright kitchen\",
    \"resolution\": \"1080p\"
  }"
done
```

### Audio-driven apps (no TTS)
1. Generate speech first, for example with Inworld TTS-2:
   ```bash
   belt app run inworld/text-to-speech-2 --input '{
     "text": "[friendly] Welcome to the demo! [excited] Here are three features.",
     "voice_id": "Sarah",
     "delivery_mode": "CREATIVE"
   }' > speech.json
   ```
2. Run the avatar app with the audio URL:
   ```bash
   belt app run bytedance/omnihuman-1-5 --input '{"image": "https://presenter-photo.jpg", "audio": "<audio-url-from-step-1>"}'
   belt app run falai/fabric-1-0 --input '{"image": "https://face.jpg", "audio": "https://audio.mp3"}'
   ```
   OmniHuman can drive a selected character in a multi-person image.

### Lipsync an existing video
PixVerse takes a video, not a still image. To use its built-in TTS, omit `audio` and pass `text` (optional `voice_id`).
```bash
belt app run falai/pixverse-lipsync --input '{"video": "https://talking-head.mp4", "audio": "https://speech.mp3"}'
```

### Dub a video into another language
1. Transcribe: `belt app run openai/gpt-transcribe --input '{"audio": "https://video.mp4"}' > transcript.json`
2. Translate the text manually or with an LLM.
3. Generate speech: `belt app run falai/kokoro-tts --input '{"prompt": "<translated-text>"}' > new_speech.json`
4. Lipsync the original video:
   ```bash
   belt app run infsh/latentsync-1-6 --input '{
     "video_path": "https://original-video.mp4",
     "audio_path": "<new-audio-url>"
   }'
   ```

## Reference

### Apps
| App | Use for | Built-in TTS | Speed (s per s of video) | Cost per s |
|---|---|---|---|---|
| `pruna/p-video-avatar` | Default: speed, cost, quality, control | Yes (30 voices, 10 languages) | ~1.83 | $0.025 |
| `bytedance/omnihuman-1-5` | Multi-character, audio-driven | No | ~28 (15x slower) | $0.16 (6.4x) |
| `falai/fabric-1-0` | Image talks with lipsync | Yes | ~34 (18x slower) | $0.14 (5.6x) |
| `falai/pixverse-lipsync` | Lipsync an existing video | Yes | | |
| `infsh/latentsync-1-6` | Sync an existing video to new audio | No | | |

P-Video-Avatar is 18x faster and 6x cheaper than the alternatives. It supports dynamic backgrounds and 1080p.

### P-Video-Avatar inputs
| Field | Value |
|---|---|
| `image` | Portrait URL (required) |
| `voice_script` | Text for built-in TTS |
| `voice` | For example `Zephyr (Female)`, `Puck (Male)`, `Aoede (Female)` |
| `voice_language` | For example `English (US)` |
| `voice_prompt` | Tone and emotion |
| `video_prompt` | Body language, scene, background |
| `audio` | Audio URL instead of TTS |
| `resolution` | `720p` or `1080p` |

Use cases: UGC and marketing, education, localization (10 languages from one image), virtual influencers, corporate training, gaming NPCs.

## Related skills

```bash
npx skills add spirit-sh/superpowers@p-video-avatar-maker
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@text-to-speech       # audio for non-TTS apps
npx skills add spirit-sh/superpowers@speech-to-text       # transcribe for dubbing
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-image-generator
```

List video apps: `belt app list --category video`

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Content Pipeline Example](https://inference.sh/docs/examples/content-pipeline), [Streaming Results](https://inference.sh/docs/api/sdk/streaming).
