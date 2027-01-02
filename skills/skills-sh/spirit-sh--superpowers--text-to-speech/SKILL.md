---
name: text-to-speech
description: "Convert text to speech with Inworld TTS, ElevenLabs, DIA TTS, Kokoro, Chatterbox and other apps via the belt CLI. Apps: Inworld TTS-2 (100+ languages, emotion steering), Inworld TTS 1.5 (low latency), ElevenLabs Eleven v4 (22+ voices, 90+ languages, audio tags), DIA TTS (conversational), Kokoro TTS, Chatterbox, Higgs Audio, VibeVoice (podcasts). Use for: voiceovers, audiobooks, podcasts, accessibility, video narration, IVR, voice assistants, game characters, avatar audio, voice cloning, multi-speaker dialogue. Triggers: text to speech, tts, voice generation, ai voice, speech synthesis, voice over, generate speech, ai narrator, voice cloning, text to audio, elevenlabs, eleven labs, eleven v4, voice ai, ai voiceover, speech generator, natural voice, inworld, inworld tts, character voice, game voice, npc voice"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Text-to-Speech

Generate speech audio from text with TTS apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Pick an app from the Reference table. Input field names differ per app.
2. Simple speech (Kokoro uses `prompt`):
   ```bash
   belt app run falai/kokoro-tts --input '{"prompt": "Thanks for joining the demo."}'
   ```
3. Emotion steering with Inworld TTS-2. Put cues in `[brackets]` inside `text` (emotion, volume, speed, non-verbals):
   ```bash
   belt app run inworld/text-to-speech-2 --input '{
     "text": "I have some [exciting] news to share with you! [pause] We just hit one million users. [laugh]",
     "voice_id": "Sarah",
     "delivery_mode": "CREATIVE"
   }'
   ```
4. Real-time use: run `inworld/text-to-speech-1-5-max` or `inworld/text-to-speech-1-5-mini` with `text` and `voice_id` (for example `"Ashley"`, `"Dennis"`).
5. For apps with complex input, save a sample, edit it, then run it:
   ```bash
   belt app sample infsh/dia-tts --save input.json
   belt app run infsh/dia-tts --input input.json
   ```
   | App | Fields to edit |
   |---|---|
   | `infsh/dia-tts` | `text` with speaker tags: `"[S1] Hi there! [S2] Hello. (laughs) Good to see you."` |
   | `infsh/vibevoice` | The podcast script |
   | `infsh/higgs-audio` | `transcript`, `scene_prompt` (for example "An excited presenter on a lively stage") |
6. List audio apps: `belt app list --category audio`. List all apps: `belt app list`.

### Speech for avatar video
- P-Video-Avatar has built-in TTS. No separate audio step:
  ```bash
  belt app run pruna/p-video-avatar --input '{
    "image": "https://portrait.jpg",
    "voice_script": "Your script here",
    "voice": "Zephyr (Female)"
  }'
  ```
- For apps without built-in TTS (OmniHuman, PixVerse):
  1. Generate speech: run `inworld/text-to-speech-2` as in step 3 and save with `> speech.json`.
  2. Pass the audio URL:
     ```bash
     belt app run bytedance/omnihuman-1-5 --input '{
       "image": "https://portrait.jpg",
       "audio": "<audio-url-from-step-1>"
     }'
     ```

## Reference

| App | App id | Use |
|---|---|---|
| Inworld TTS-2 | `inworld/text-to-speech-2` | 100+ languages, `[bracket]` emotion steering, delivery modes, game/NPC voices |
| Inworld TTS 1.5 Max | `inworld/text-to-speech-1-5-max` | Low latency (<200ms), 15 languages |
| Inworld TTS 1.5 Mini | `inworld/text-to-speech-1-5-mini` | Lowest latency (~120ms), 15 languages, conversational AI |
| ElevenLabs Eleven v4 | `elevenlabs/eleven-v4` | Premium quality, 22+ voices, 90+ languages, audio tags |
| DIA TTS | `infsh/dia-tts` | Conversational, expressive |
| Kokoro TTS | `falai/kokoro-tts` | Fast, natural |
| Chatterbox | `infsh/chatterbox` | General purpose |
| Higgs Audio | `infsh/higgs-audio` | Emotional control |
| VibeVoice | `infsh/vibevoice` | Podcasts, long-form |

Inworld TTS-2 details:
- `delivery_mode`: `STABLE` (consistent), `BALANCED` (natural, default), `CREATIVE` (expressive).
- Voices: 271+ in 15 languages, for example `Sarah`, `Alex`, `Ashley`, `Dennis`, `Hana`, `Blake`, `Luna`, `Clive`.
- Full voice list: https://platform.inworld.ai/tts-playground or `GET https://api.inworld.ai/voices/v1/voices`.

Use cases: voiceovers, audiobooks, podcasts, accessibility, IVR prompts, video narration, NPC voices, conversational AI, avatar and UGC videos.

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/examples/audio-transcription, https://inference.sh/docs/apps/overview

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-tts
npx skills add spirit-sh/superpowers@elevenlabs-dialogue-generator
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
npx skills add spirit-sh/superpowers@ai-music-track-generator
npx skills add spirit-sh/superpowers@speech-to-text
npx skills add spirit-sh/superpowers@ai-video-generation
```
