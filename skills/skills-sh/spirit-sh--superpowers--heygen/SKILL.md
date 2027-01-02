---
name: heygen
description: "Make HeyGen avatar videos, talking photos, lipsync, video translation, TTS and voice clones with the inference.sh belt CLI. Apps: heygen/avatar-video (Avatar IV/V engines, up to 4K), heygen/create-avatar (digital twin, photo or prompt avatars), heygen/photo-video, heygen/lipsync, heygen/video-agent (prompt to finished video), heygen/video-translate (30+ languages, voice cloning, lip-sync), heygen/text-to-speech (Starfish), heygen/voice-clone (instant clone). Use for: AI presenters, digital twins, talking photos, dubbing and localizing videos, new audio on existing lips, custom voices, prompt-to-video explainers. Triggers: heygen, heygen avatar, heygen api, digital twin, avatar iv, avatar v, photo avatar, talking photo, video translate, video translation, translate video, dub video, heygen lipsync, lip sync, heygen tts, starfish tts, voice clone, instant voice clone, video agent, ai spokesperson, ai presenter"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# HeyGen

Make avatar videos, talking photos, translations, lipsync, speech and voice clones with HeyGen apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Before long or 4K renders, check cost: `belt app pricing heygen/<app>`, with `--estimate`.
2. `precision` mode in lipsync and video-translate costs about 2x `speed` mode.
3. Lipsync inputs MUST be public URLs.

## Procedure

Select the app from the table in Reference. To reuse an avatar, run `heygen/create-avatar` first.

### Avatar video
```bash
belt app run heygen/avatar-video --input '{"avatar_id": "<avatar-look-id>", "script": "Our Q3 update: three changes.", "engine": "avatar_iv", "resolution": "1080p", "aspect_ratio": "16:9"}'
belt app run heygen/avatar-video --function list_resources --input '{"resource_type": "both", "limit": 10}'
```
| Field | Values |
|---|---|
| `engine` | `avatar_iv` (default), `avatar_v`. Avatar V has more natural motion and lip-sync; the avatar look must be eligible. |
| `resolution` / `aspect_ratio` | `720p`, `1080p`, `4k` / `16:9`, `9:16` |
| `voice_id` | Optional. If omitted, the avatar default voice is used. |
| `expressiveness`, `motion_prompt` | Photo avatars only. `high`, `medium`, `low`. |
| `remove_background`, `output_format` | `output_format`: `mp4`, `webm` |
| `resource_type` (list_resources) | `avatars`, `voices`, `both` |

### Talking photo
```bash
belt app run heygen/photo-video --input '{"image": "https://face.jpg", "audio_url": "https://voice.mp3"}'
belt app run heygen/photo-video --input '{"image": "https://face.jpg", "script": "Let me show you our new build.", "voice_id": "<voice-id>", "expressiveness": "medium", "motion_prompt": "slow nod", "aspect_ratio": "9:16"}'
```
If `script` is set, `voice_id` is required. For your own audio, give `audio_url` instead of `script` + `voice_id`.

### Create an avatar
```bash
belt app run heygen/create-avatar --input '{"type": "photo", "name": "Host", "file": "https://face.jpg"}'
belt app run heygen/create-avatar --input '{"type": "prompt", "name": "Teacher", "prompt": "middle-aged teacher in a bright classroom, warm smile"}'
belt app run heygen/create-avatar --input '{"type": "digital_twin", "name": "Twin", "file": "https://me.mp4"}'
```
- Output: `avatar.id` (the look ID; give it as `avatar_id` to `heygen/avatar-video`), `avatar.supported_engines`, `group.id`.
- To add a look to an existing character, give `avatar_group_id`.
- If digital twin consent is pending, the output can contain `group.consent_status` and `group.consent_url`.
- Before you set `"engine": "avatar_v"`, check `avatar.supported_engines`. Reuse one `avatar_id` for all later videos.

### Video agent
```bash
belt app run heygen/video-agent --input '{"prompt": "45-second explainer: how solar panels make electricity, friendly presenter, simple diagrams", "orientation": "landscape"}'
```
`orientation`: `landscape` or `portrait`; auto-detected if omitted. Optional `avatar_id`, `voice_id`, `style_id` fix those choices.

### Lipsync
```bash
belt app run heygen/lipsync --input '{"video": "https://clip.mp4", "audio": "https://new-vo.mp3", "mode": "precision"}'
```
`mode`: `speed` (default) or `precision`. Optional: `enable_caption`, `enable_dynamic_duration` (default true), `disable_music_track`, `start_time`/`end_time` for part of the video.

### Text to speech
```bash
belt app run heygen/text-to-speech --input '{"text": "See you next week.", "voice_id": "<voice-id>", "speed": 1.1, "locale": "en-US"}'
```
- `text`: 1-5000 characters. `input_type`: `text` or `ssml`. `speed`: 0.5-2.0.
- `language` (ISO code, for example `es`) or `locale` (BCP-47, for example `pt-BR`).
- The voice MUST support the Starfish engine.

### Voice clone
```bash
belt app run heygen/voice-clone --input '{"audio": "https://me-60s.mp3", "text": "Spoken in my cloned voice.", "voice_name": "Me", "keep_voice": true}'
belt app run heygen/voice-clone --function list_voices --input '{"voice_type": "private", "limit": 20}'
belt app run heygen/voice-clone --function delete_voice --input '{"voice_id": "<voice-id>"}'
```
- Use 30-60 s of clean speech from one speaker. `remove_background_noise` default: true.
- `keep_voice` default: false. The clone is deleted after the audio is made, because the account has limited clone slots. If there is no `text`, `keep_voice` is forced on and only `voice_id` is returned.
- Output fields: `audio`, `voice_id`, `kept`, `preview_audio_url`. A kept `voice_id` works in `heygen/text-to-speech` and avatar videos.
- `voice_type`: `private` (clones in this workspace) or `public` (the HeyGen catalog).

### Video translate
```bash
belt app run heygen/video-translate --input '{"video": "https://talk-en.mp4", "output_language": "Spanish (Spain)", "mode": "precision", "speaker_num": 2, "enable_caption": true}'
```
- `output_language`: names such as `Spanish (Spain)`, `Chinese (Mandarin, Simplified)`, `French`. If `input_language` is omitted, it is auto-detected.
- `translate_audio_only: true` translates the audio and keeps the original frames.
- `speaker_num` gives better speaker separation in multi-speaker videos. `start_time`/`end_time` translate part of the video.

### Chains
Save step output with `-o <file>.json`, then give the returned value to the next app.
1. Avatar: `heygen/create-avatar` (one time, $1.00) `-o avatar.json` -> `avatar.id` -> `heygen/avatar-video` `avatar_id`.
2. Own voice: `heygen/voice-clone` with `audio`, `voice_name`, no `text` `-o voice.json` -> `voice_id` -> `heygen/avatar-video` `voice_id`.
3. New voiceover: `heygen/text-to-speech` `-o speech.json` -> audio URL -> `heygen/lipsync` `audio`, `mode: precision`.

## Reference

| App | App ID | Function | Price |
|---|---|---|---|
| Avatar Video | `heygen/avatar-video` | Avatar ID + script | Photo avatar $0.05/s (720p/1080p), $0.067/s (4K); digital twin $0.067/s (720p/1080p), $0.083/s (4K) |
| Create Avatar | `heygen/create-avatar` | Avatar from video, photo or prompt | $1.00/call |
| Photo Video | `heygen/photo-video` | Talking portrait photo | $0.05/s (720p/1080p), $0.067/s (4K) |
| Lip Sync | `heygen/lipsync` | New audio on existing video lips | $0.033/s speed, $0.067/s precision |
| Video Agent | `heygen/video-agent` | Prompt to full video; agent selects avatar, script | $0.033/s |
| Video Translate | `heygen/video-translate` | 30+ languages, voice cloning, lip-sync | $0.033/s speed or audio-only, $0.067/s precision |
| Text to Speech | `heygen/text-to-speech` | Starfish TTS | $0.0007/s |
| Voice Clone | `heygen/voice-clone` | Instant clone from one recording | $0.0007/s of audio; clone-only runs free |

All HeyGen apps: `belt app search "heygen"`.

Docs: [Running apps](https://inference.sh/docs/apps/running), [Content pipeline example](https://inference.sh/docs/examples/content-pipeline), [Streaming results](https://inference.sh/docs/api/sdk/streaming).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
npx skills add spirit-sh/superpowers@talking-head-video-production
npx skills add spirit-sh/superpowers@elevenlabs-video-dubbing
npx skills add spirit-sh/superpowers@ai-voice-clone
npx skills add spirit-sh/superpowers@ai-video-generation
```
