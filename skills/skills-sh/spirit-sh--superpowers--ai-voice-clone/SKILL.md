---
name: ai-voice-clone
description: "Generate speech and synthesize voices with the inference.sh belt CLI. Models: Inworld TTS-2 (100+ languages, emotion/non-verbal steering), Inworld TTS 1.5 (low latency), ElevenLabs Eleven v4 (22+ voices, 90+ languages, audio tags), Kokoro TTS, DIA, Chatterbox, Higgs, VibeVoice. Capabilities: multiple voices, emotions, accents, long-form narration, conversation, voice transformation, delivery mode control, character voices. Use for: voiceovers, audiobooks, podcasts, video narration, accessibility, gaming NPCs, avatar audio, UGC. Triggers: voice cloning, tts, text to speech, ai voice, voice generation, voice synthesis, voice over, narration, speech synthesis, ai narrator, elevenlabs, eleven labs, eleven v4, natural voice, realistic speech, voice ai, voice changer, inworld, inworld tts, character voice, npc voice"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Voice Generation

Convert text to speech with TTS apps on [inference.sh](https://inference.sh).

![AI Voice Generation](https://cloud.inference.sh/u/4mg21r6ta37mpaz6ktzwtt8krr/01jz00krptarq4bwm89g539aea.png)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Kokoro takes the text in `prompt`. Inworld and DIA take it in `text`.
2. If the text is longer than 5000 characters, split it into chunks. Use the same voice for all chunks.
3. No inference.sh app concatenates audio. Merge clips locally with ffmpeg.
4. Select a voice that matches the content: professional for business, casual for social.
5. Write short sentences. Control pacing with punctuation and `speed`.

## Procedure

1. Select the app in the Reference table.
2. Kokoro:
   ```bash
   belt app run falai/kokoro-tts --input '{
     "prompt": "Chapter One. The mist hung low over the valley.",
     "voice": "bf_emma",
     "language": "british-english",
     "speed": 0.9
   }'
   ```
3. Inworld TTS-2 with inline `[brackets]` for emotion, non-verbals and delivery:
   ```bash
   belt app run inworld/text-to-speech-2 --input '{
     "text": "[excited] You found the artifact! [gasp] Unbelievable... [whisper] Keep this between us.",
     "voice_id": "Sarah",
     "delivery_mode": "CREATIVE"
   }'
   ```
4. Real-time chatbots and game NPCs (~120ms):
   ```bash
   belt app run inworld/text-to-speech-1-5-mini --input '{
     "text": "Welcome, traveler. What brings you here?",
     "voice_id": "Clive",
     "speaking_rate": 0.9
   }'
   ```
5. DIA conversational line with speaker tag:
   ```bash
   belt app run infsh/dia-tts --input '{"text": "[S1] What if we tried a different approach?"}'
   ```
6. Multi-voice conversation or long text: generate each line or chunk, then merge:
   ```bash
   belt app run falai/kokoro-tts --input '{"prompt": "Have you seen the new release?", "voice": "am_michael"}' > speaker1.json
   belt app run falai/kokoro-tts --input '{"prompt": "Yes, I tried it last week.", "voice": "af_sarah"}' > speaker2.json
   curl -L -o speaker1.mp3 "<speaker1-url>"
   curl -L -o speaker2.mp3 "<speaker2-url>"
   ffmpeg -i speaker1.mp3 -i speaker2.mp3 -filter_complex "acrossfade=d=0.3" conversation.mp3
   ```
   For narration chunks, use `acrossfade=d=0.1`.
7. Add the voiceover to a video:
   ```bash
   belt app run infsh/video-audio-merger --input '{
     "video_file": "https://your-video.mp4",
     "audio_file": "<voiceover-url>"
   }'
   ```
8. Make a talking head from the speech:
   ```bash
   belt app run bytedance/omnihuman-1-5 --input '{
     "image": "https://portrait.jpg",
     "audio": "<speech-url>"
   }'
   ```

## Reference

### Apps
| App | Use for |
|---|---|
| `inworld/text-to-speech-2` (Inworld TTS-2) | 100+ languages, emotion/non-verbal steering, delivery modes |
| `inworld/text-to-speech-1-5-max` | Low latency (<200ms), 15 languages |
| `inworld/text-to-speech-1-5-mini` | ~120ms latency, 15 languages, real-time |
| `elevenlabs/eleven-v4` | 22+ voices, 90+ languages, audio tags |
| `elevenlabs/voice-changer` | Transform existing recordings |
| `falai/kokoro-tts` (Kokoro) | Natural speech, multiple voices |
| `infsh/dia-tts` (DIA) | Conversational, expressive |
| `infsh/chatterbox` (Chatterbox) | Casual, entertainment |
| `infsh/higgs-audio` (Higgs) | Professional narration |
| `infsh/vibevoice` (VibeVoice) | Emotional range |

### Kokoro voices
| Voice | Gender | Style |
|---|---|---|
| `af_sarah` | F | Warm, friendly (American) |
| `af_nicole` | F | Professional (American) |
| `af_sky` | F | Youthful (American) |
| `am_michael` | M | Authoritative (American) |
| `am_adam` | M | Conversational (American) |
| `am_echo` | M | Clear, neutral (American) |
| `bf_emma` | F | Refined (British) |
| `bf_isabella` | F | Warm (British) |
| `bm_george` | M | Classic (British) |
| `bm_lewis` | M | Modern (British) |

### Inworld options
| Item | Values |
|---|---|
| `delivery_mode` | `STABLE` (consistent, narration), `BALANCED` (natural, default), `CREATIVE` (expressive, characters) |
| Steering tags | `[laugh]`, `[sigh]`, `[whisper]`, `[excited]`, `[sad]`, `[angry]`, `[pause]`, `[gasp]` |
| `voice_id` | 271+ voices in 15 languages, for example `Sarah`, `Alex`, `Ashley`, `Dennis`, `Hana`, `Blake`, `Luna`, `Clive`. List: [Inworld TTS Playground](https://platform.inworld.ai/tts-playground) |
| `speaking_rate` | Speech rate, for example 0.9 |

### Kokoro `speed`
| Value | Effect | Use for |
|---|---|---|
| 0.8 | Slow | Audiobooks, meditation |
| 0.9 | Slightly slow | Education, tutorials |
| 1.0 | Normal | General |
| 1.1 | Slightly fast | Commercials |
| 1.2 | Fast | Short announcements |

A slightly slow speed often sounds more natural.

### Punctuation
| Mark | Effect |
|---|---|
| `.` | Full pause |
| `,` | Short pause |
| `...` | Long pause |
| `!` | Emphasis |
| `?` | Question intonation |
| `-` | Quick break |

Use cases: voiceovers, audiobooks, podcasts, e-learning, accessibility, IVR, content localization.

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-tts            # ElevenLabs, 22+ voices
npx skills add spirit-sh/superpowers@elevenlabs-voice-changer  # transform recordings
npx skills add spirit-sh/superpowers@text-to-speech            # all TTS models
npx skills add spirit-sh/superpowers@ai-podcast-producer
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@inference-cli
```

List audio apps: `belt app list --category audio`
