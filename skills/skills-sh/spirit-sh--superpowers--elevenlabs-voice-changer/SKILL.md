---
name: elevenlabs-voice-changer
description: "Convert a recording to a different ElevenLabs voice with the belt CLI. Speech content and emotion stay the same. Models: eleven_multilingual_sts_v2 (70+ languages), eleven_english_sts_v2. Use for: speech-to-speech, voice transformation, accent change, voice disguise, content creation, voice acting, privacy, dubbing, character voices. Triggers: voice changer, speech to speech, voice transformation, change voice, voice swap, voice conversion, voice disguise, eleven labs voice changer, elevenlabs sts, transform voice, ai voice changer, voice modifier"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# ElevenLabs Voice Changer

Replace the voice in an audio file with an ElevenLabs voice on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Set `audio` to the recording URL and `voice` to a voice id:
   ```bash
   belt app run elevenlabs/voice-changer --input '{"audio": "https://take1.mp3", "voice": "aria"}'
   ```
2. Optional: set `output_format` (example `mp3_44100_192`).
3. For English-only audio, set `model` to `eleven_english_sts_v2`:
   ```bash
   belt app run elevenlabs/voice-changer --input '{
     "audio": "https://english-take.mp3",
     "voice": "brian",
     "model": "eleven_english_sts_v2",
     "output_format": "mp3_44100_192"
   }'
   ```

### Replace a voice-over
1. Record the script with any microphone.
2. Convert it: run step 1 with `"voice": "george"` and save output with `> professional.json`.
3. Merge the new audio into the video:
   ```bash
   belt app run infsh/video-audio-merger --input '{
     "video_file": "video.mp4",
     "audio_file": "<professional-audio-url>"
   }'
   ```

### Several characters from one actor
Run one job per line, each with a different voice. Example: line 1 `george` (British narrator), line 2 `lily` (young female), line 3 `charlie` (casual male). Save each result to its own file (`> char1.json`).

## Reference

| Model | Id | Use |
|---|---|---|
| Multilingual STS v2 | `eleven_multilingual_sts_v2` | 70+ languages (default) |
| English STS v2 | `eleven_english_sts_v2` | English-optimized |

Voices: the same 22+ voices as ElevenLabs TTS.

| Voice | Style |
|---|---|
| `george` | British, authoritative (default) |
| `aria`, `brian` | American, conversational |
| `alice` | British, confident |
| `charlie` | Australian, natural |
| `daniel` | British, commanding |
| `jessica` | American, expressive |
| `sarah` | American, friendly |
| `adam`, `bella`, `bill`, `callum`, `chris`, `eric`, `harry`, `laura`, `liam`, `lily`, `matilda`, `river`, `roger`, `will` | Various |

Use cases: content creation, voice acting, voice anonymization, dubbing, accessibility, voice prototyping before hiring talent.

List audio apps: `belt app list --category audio`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-tts             # speech from text
npx skills add spirit-sh/superpowers@elevenlabs-voice-isolator  # clean audio first
npx skills add spirit-sh/superpowers@elevenlabs-video-dubbing         # translate
npx skills add spirit-sh/superpowers@inference-cli                  # all apps
```
