---
name: elevenlabs-voice-isolator
description: "Remove background noise and isolate voices or vocals from audio with the ElevenLabs voice isolator app on the inference.sh belt CLI. Use for: podcast cleanup, interview audio, music vocals, noisy recordings, audio restoration. Triggers: voice isolator, noise removal, background removal, isolate voice, clean audio, remove background noise, audio cleanup, voice extraction, elevenlabs isolator, eleven labs noise, vocal isolation, denoise, audio restoration, voice separation"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# ElevenLabs Voice Isolator

Remove non-voice sound from an audio file with `elevenlabs/voice-isolator` on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Isolate the voice. The same command works for podcasts, interviews and vocals in songs:
   ```bash
   belt app run elevenlabs/voice-isolator --input '{"audio": "https://example.com/noisy-take.mp3"}'
   ```
2. Optional: send the cleaned audio URL to a second app.

   Transcribe:
   ```bash
   belt app run elevenlabs/voice-isolator --input '{"audio": "https://example.com/standup.mp3"}' > cleaned.json
   belt app run elevenlabs/stt --input '{"audio": "<cleaned-audio-url>", "diarize": true}'
   ```
   Change the voice:
   ```bash
   belt app run elevenlabs/voice-changer --input '{"audio": "<cleaned-audio-url>", "voice": "george"}'
   ```
   Merge with a video:
   ```bash
   belt app run infsh/video-audio-merger --input '{"video_file": "video.mp4", "audio_file": "<cleaned-audio-url>"}'
   ```
3. List all audio apps: `belt app list --category audio`

## Reference

| Format | Max size | Max duration |
|---|---|---|
| WAV, MP3, FLAC, OGG, AAC | 500 MB | 1 h |

Removed sounds: ambient noise, background music, reverb and echo, wind, traffic and crowd, electrical hum or buzz, other non-voice sound.

Use cases: podcasts, interviews in cafes or offices, vocals for remix or karaoke, video dialogue, archival restoration, meetings, source audio for voice cloning.

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-voice-changer
npx skills add spirit-sh/superpowers@elevenlabs-stt
npx skills add spirit-sh/superpowers@elevenlabs-tts
npx skills add spirit-sh/superpowers@inference-cli
```
