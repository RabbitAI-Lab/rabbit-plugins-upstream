---
name: elevenlabs-music-generator
description: "Generate original music from text prompts with the ElevenLabs music app on the inference.sh belt CLI. Duration 5 s to 10 min, genre, mood and instrument control, royalty-free commercial use. Use for: background music, soundtracks, jingles, podcasts, video scores, game audio. Triggers: elevenlabs music, eleven labs music, ai music, generate music, music generation, compose music, ai composer, create song, soundtrack, background music, jingle, elevenlabs compose, music ai"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# ElevenLabs Music Generation

Create a music track from a text prompt with `elevenlabs/music` on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Write a prompt from the keyword table. Name genre, mood, instruments and tempo.
2. Run the app. If you omit `duration_seconds`, the track is 30 s.
   ```bash
   belt app run elevenlabs/music --input '{"prompt": "Driving electronic dance track, bright synths"}'
   belt app run elevenlabs/music --input '{
     "prompt": "Techno beat, 128 BPM, driving bass, atmospheric synths",
     "duration_seconds": 120
   }'
   ```
3. Optional, music under a voiceover. No inference.sh app mixes audio. Mix with ffmpeg on the local machine:
   ```bash
   belt app run elevenlabs/music --input '{"prompt": "Soft ambient bed for narration", "duration_seconds": 60}' > music.json
   belt app run elevenlabs/eleven-v4 --input '{"text": "Here is a short tour of the dashboard.", "voice": "george"}' > voice.json
   curl -L -o music.mp3 "<music-url>"
   curl -L -o voice.mp3 "<voice-url>"
   ffmpeg -i voice.mp3 -i music.mp3 -filter_complex \
     "[1]volume=0.2[bg];[0][bg]amix=inputs=2:duration=first" mixed.mp3
   ```
4. List audio apps: `belt app list --category audio`

## Reference

| Field | Type | Default | Value |
|---|---|---|---|
| `prompt` | string | required | Music description, max 2000 characters |
| `duration_seconds` | number | 30 | 5 to 600 (max 10 min) |

Example durations:

| Content | `duration_seconds` |
|---|---|
| Notification sound | 5 |
| Podcast intro | 10 |
| Social media clip | 15 |
| Trailer | 45 |
| Corporate or menu background | 60 |
| Jazz piece | 90 |
| Study beat, battle theme | 120 |
| Exploration theme | 180 |

Prompt keywords:

| Type | Keywords |
|---|---|
| Genre | pop, rock, electronic, jazz, classical, hip-hop, lo-fi, ambient, orchestral, folk, R&B, metal, country |
| Mood | happy, sad, energetic, calm, dramatic, epic, mysterious, uplifting, dark, romantic, tense |
| Instrument | piano, guitar, synth, drums, bass, strings, brass, choir, saxophone, violin, flute, harp |
| Tempo | slow, moderate, fast, 80 BPM, 120 BPM, 140 BPM |
| Style | cinematic, minimal, layered, atmospheric, rhythmic, melodic, ambient |

Use cases: video scores and transitions, podcast intros and segment breaks, game soundtracks, ad jingles, short-form social audio, presentations, film scoring.

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-sfx-generator
npx skills add spirit-sh/superpowers@elevenlabs-tts
npx skills add spirit-sh/superpowers@ai-music-track-generator
npx skills add spirit-sh/superpowers@inference-cli
```
