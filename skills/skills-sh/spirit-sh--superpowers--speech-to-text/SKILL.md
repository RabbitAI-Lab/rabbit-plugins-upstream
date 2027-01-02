---
name: speech-to-text
description: "Convert audio to text with ElevenLabs Scribe and OpenAI GPT Transcribe through the inference.sh belt CLI. Apps: ElevenLabs Scribe v2 (98%+ accuracy, diarization, word timestamps), GPT Transcribe (fast, low cost, key-term hints). Features: multi-language, timestamps, speaker diarization, audio event tagging, realtime microphone transcription. Use for: meeting transcription, subtitles, podcast transcripts, voice notes. Triggers: speech to text, transcription, gpt transcribe, openai transcribe, audio to text, transcribe audio, voice to text, stt, automatic transcription, subtitles generation, transcribe meeting, audio transcription, whisper, elevenlabs stt, scribe, eleven labs transcribe"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Speech-to-Text

Transcribe audio with apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

### Transcribe audio
1. Fast, low cost:
   ```bash
   belt app run openai/gpt-transcribe --input '{"audio": "https://meeting.mp3"}'
   ```
2. Known language or terms: set `languages` and `keyterms`, for example `"languages": ["fr"], "keyterms": ["inference.sh", "Seedance"]`.
3. Word timestamps and speakers: `elevenlabs/stt` with `diarize`:
   ```bash
   belt app sample elevenlabs/stt --save input.json
   # set: {"audio": "https://podcast.mp3", "diarize": true}
   belt app run elevenlabs/stt --input input.json
   ```
   Read them from the `words` array.

### Make subtitles for a video
Scribe takes audio only. Extract it first.
1. Extract the audio track:
   ```bash
   belt app run infsh/video-audio-extractor --input '{"video_file": "https://video.mp4"}' > audio.json
   ```
2. Transcribe the extracted file:
   ```bash
   belt app run elevenlabs/stt --input '{"audio": "<audio_file-from-step-1>"}' > transcript.json
   ```
3. Group the word timestamps into caption segments and burn them in:
   ```bash
   belt app run infsh/caption-videos --input '{"video_file": "https://video.mp4", "segments": [{"start": 0.0, "end": 2.5, "text": "<segments-from-step-2>"}]}'
   ```

## Reference

| App | App ID | Use |
|---|---|---|
| ElevenLabs Scribe v2 | `elevenlabs/stt` | 98%+ accuracy, diarization, 90+ languages |
| GPT Transcribe | `openai/gpt-transcribe` | Fast, low cost, key-term hints |

| Output field | Content |
|---|---|
| `text` | Full transcript |
| `words` | Word timestamps and speakers (`elevenlabs/stt` only) |
| `language_code` / `languages` | Detected language |

- Both apps: 90+ languages, for example English, Spanish, French, German, Italian, Portuguese, Chinese, Japanese, Korean, Arabic, Hindi, Russian.
- All audio apps: `belt app list --category audio`.
- Docs: [Running Apps](https://inference.sh/docs/apps/running), [Audio Transcription Example](https://inference.sh/docs/examples/audio-transcription), [Apps Overview](https://inference.sh/docs/apps/overview).

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-stt
npx skills add spirit-sh/superpowers@elevenlabs-tts
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
```
