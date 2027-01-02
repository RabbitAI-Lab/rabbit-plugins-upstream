---
name: ai-music-track-generator
description: "Generate music and songs from text with the inference.sh belt CLI. Apps: MiniMax Music 3.0 (max 5 min, vocals or instrumental), ElevenLabs Music (max 10 min, commercial license), Diffrythm (fast song generation), Tencent Song Generation (full songs with vocals). Use for: background music, social media content, game soundtracks, podcasts, royalty-free music. Triggers: music generation, ai music, generate song, ai composer, text to music, song generator, create music with ai, suno alternative, udio alternative, ai song, ai soundtrack, generate soundtrack, ai jingle, music ai, beat generator, elevenlabs music, eleven labs music, minimax music"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Music Generation

Create music and songs from text with apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Instrumental (MiniMax):
   ```bash
   belt app run minimax/music-3-0 --input '{"prompt": "cinematic orchestral score, epic", "is_instrumental": true}'
   ```
2. Song with vocals (Tencent). Save a sample input, then edit `descriptions` and `lyrics`:
   ```bash
   belt app sample infsh/tencent-song-generation --save input.json
   # {"descriptions": "pop song about a road trip", "lyrics": "Windows down, the sun is high..."}
   belt app run infsh/tencent-song-generation --input input.json
   ```
3. Fixed duration in seconds (ElevenLabs):
   ```bash
   belt app run elevenlabs/music --input '{"prompt": "calm lo-fi study beat", "duration_seconds": 60}'
   ```
4. Song from LRC lyrics (Diffrythm):
   ```bash
   belt app run infsh/diffrythm --input '{
     "style_prompt": "retro 8-bit chiptune, adventure theme",
     "lyrics": "[00:00.00]Press start, the quest begins\n[00:05.00]Pixel heroes, let the journey in"
   }'
   ```
5. List audio apps: `belt app list --category audio`. List all apps: `belt app list`.

## Reference

| App | App ID | Input fields | Use |
|---|---|---|---|
| MiniMax Music 3.0 | `minimax/music-3-0` | `prompt`, `is_instrumental` | Max 5 min, vocals or instrumental |
| ElevenLabs Music | `elevenlabs/music` | `prompt`, `duration_seconds` | Max 10 min, commercial license |
| Diffrythm | `infsh/diffrythm` | `style_prompt`, `lyrics` (LRC) | Fast song generation |
| Tencent Song | `infsh/tencent-song-generation` | `descriptions`, `lyrics` | Full songs with vocals |

Prompt keywords:
- Genre: pop, rock, electronic, jazz, classical, hip-hop, lo-fi, ambient, orchestral.
- Mood: happy, sad, energetic, calm, dramatic, epic, mysterious, uplifting.
- Instrument: piano, guitar, synth, drums, strings, brass, choir.
- Structure: intro, verse, chorus, bridge, outro, loop.

Docs:
- https://inference.sh/docs/apps/running
- https://inference.sh/docs/examples/content-pipeline
- https://inference.sh/docs/apps/overview

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-music-generator
npx skills add spirit-sh/superpowers@elevenlabs-sfx-generator
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@speech-to-text
```
