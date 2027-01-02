---
name: ai-podcast-producer
description: "Make AI podcasts with text-to-speech, music and audio editing. Apps and tools: Kokoro TTS, DIA TTS, Chatterbox, AI music generation, ffmpeg for audio assembly. Output: multi-voice conversations, background music, intro/outro, full episodes. Use for: podcast production, audiobooks, voice content, audio newsletters. Triggers: podcast, ai podcast, text to speech podcast, audio content, voice over, ai audiobook, multi voice, conversation ai, notebooklm alternative, audio generation, podcast automation, ai narrator, voice content, audio newsletter, podcast maker"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Podcast Creation

Make podcast and audiobook audio from scripts with [inference.sh](https://inference.sh) apps and local ffmpeg.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.
- Local `ffmpeg` and `curl`. No inference.sh app joins or mixes audio.

## Rules

1. Use commas and periods to control pacing.
2. Write short sentences. They are easier to speak and to hear.
3. Use different voices for different speakers.
4. Keep background music subtle, at 10-15% volume.
5. Join segments with crossfades.
6. Edit the script and remove filler before you generate audio.

## Procedure

### Full episode
1. Write the script:
   ```bash
   belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Write a 5-minute podcast script on how AI changes creative work. Two-person dialogue, HOST and GUEST, with natural talk, questions and insights."}' > script.json
   ```
   Script prompt checklist: topic; duration (5 minutes = about 750 words); two hosts (HOST_A, HOST_B); conversational, informative tone; hook intro, 3 main points, call to action; clear speaker marks; natural sound with occasional fillers such as "you know", "I mean".
2. Make intro and outro music:
   ```bash
   belt app run elevenlabs/music --input '{"prompt": "upbeat modern podcast intro music, tech feel", "duration_seconds": 15}' > intro_music.json
   belt app run elevenlabs/music --input '{"prompt": "podcast outro music, same style as the intro, fade out", "duration_seconds": 10}' > outro_music.json
   ```
3. Make one TTS file per speaker:
   ```bash
   belt app run falai/kokoro-tts --input '{"prompt": "<host-lines>", "voice": "am_michael"}' > host.json
   belt app run falai/kokoro-tts --input '{"prompt": "<guest-lines>", "voice": "af_sarah"}' > guest.json
   ```
4. Download the output URLs and join with ffmpeg:
   ```bash
   curl -L -o intro.mp3 "<intro-music>"
   curl -L -o host.mp3 "<host>"
   curl -L -o guest.mp3 "<guest>"
   curl -L -o outro.mp3 "<outro-music>"
   ffmpeg -i intro.mp3 -i host.mp3 -i guest.mp3 -i outro.mp3 -filter_complex \
     "[0][1]acrossfade=d=1[a];[a][2]acrossfade=d=1[b];[b][3]acrossfade=d=1" episode.mp3
   ```
   For two clips only: `ffmpeg -i host.mp3 -i guest.mp3 -filter_complex "acrossfade=d=0.5" conversation.mp3`

### Discussion from a document (NotebookLM style)
1. Make the script:
   ```bash
   belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Turn this document into a podcast script in which two hosts discuss its key points, with questions, insights and natural dialogue.\n\nDocument:\n<your-document-content>"}' > discussion_script.json
   ```
2. Make Host A (`am_michael`) and Host B (`af_sarah`) lines with `falai/kokoro-tts`, as in the full episode.
3. Interleave the lines with short crossfades:
   ```bash
   curl -L -o a1.mp3 "<host-a-1>"; curl -L -o b1.mp3 "<host-b-1>"
   curl -L -o a2.mp3 "<host-a-2>"; curl -L -o b2.mp3 "<host-b-2>"
   ffmpeg -i a1.mp3 -i b1.mp3 -i a2.mp3 -i b2.mp3 -filter_complex \
     "[0][1]acrossfade=d=0.3[a];[a][2]acrossfade=d=0.3[b];[b][3]acrossfade=d=0.3" conversation.mp3
   ```

### Audiobook chapter
```bash
belt app run falai/kokoro-tts --input '{"prompt": "Chapter One. The storm was loud on the night the first AI woke up...", "voice": "bf_emma", "language": "british-english", "speed": 0.9}'
```

### Background music
1. Make the speech with `falai/kokoro-tts` (`> podcast.json`).
2. Make loopable music:
   ```bash
   belt app run elevenlabs/music --input '{"prompt": "soft ambient podcast background music, subtle, loopable", "duration_seconds": 60}' > background.json
   ```
3. Mix at low volume:
   ```bash
   curl -L -o podcast.mp3 "<podcast-url>"
   curl -L -o background.mp3 "<background-url>"
   ffmpeg -i podcast.mp3 -stream_loop -1 -i background.mp3 -filter_complex \
     "[1]volume=0.15[bg];[0][bg]amix=inputs=2:duration=first" mixed.mp3
   ```

### Sound effects
```bash
belt app run elevenlabs/sound-effects --input '{"text": "short whoosh podcast transition", "duration_seconds": 2}' > transition.json
```

## Reference

### Kokoro voices (`falai/kokoro-tts`, field `voice`)
| Voice | Description | Use |
|---|---|---|
| `af_sarah` | US female, warm | Host, narrator |
| `af_nicole` | US female, professional | News, business |
| `am_michael` | US male, authoritative | Documentary, tech |
| `am_adam` | US male, conversational | Casual podcast |
| `bf_emma` | UK female, refined | Audiobooks |
| `bm_george` | UK male, classic | Formal content |

### Other TTS apps
| App | Inputs | Use |
|---|---|---|
| `falai/dia-tts` | `text` with speaker tags `[S1]`, `[S2]` and nonverbals such as `(laughs)`; `ref_audio` clones a voice. No voice presets. | Dialogue, interviews |
| `infsh/chatterbox` | `text`; optional `voice_reference` audio clones a voice; `exaggeration` sets expressiveness | Casual, entertainment |

### Episode templates
| Format | Order |
|---|---|
| Interview | HOST intro and welcome -> GUEST thanks -> HOST background question -> GUEST story -> HOST follow-up -> GUEST deeper insight -> (repeat) -> HOST closing question -> GUEST final thoughts -> HOST thanks and outro |
| Solo | Hook intro -> topic overview -> points 1, 2, 3 with examples -> summary and takeaways -> call to action -> outro |
| News roundup | Intro music -> welcome and date -> stories 1, 2, 3 (headline + details) -> analysis/opinion -> outro |

## Related skills

```bash
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@ai-music-track-generator
npx skills add spirit-sh/superpowers@llm-model-guide
npx skills add spirit-sh/superpowers@ai-content-pipeline-builder
npx skills add spirit-sh/superpowers@inference-cli
```

Audio apps: `belt app list --category audio`
