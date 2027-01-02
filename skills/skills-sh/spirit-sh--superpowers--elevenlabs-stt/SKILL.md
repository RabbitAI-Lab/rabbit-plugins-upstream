---
name: elevenlabs-stt
description: "Transcribe audio with ElevenLabs Scribe v1/v2 (98%+ accuracy, 90+ languages) and align known text to audio on inference.sh (belt CLI). Features: transcription, speaker diarization, audio event tagging, word-level timestamps, forced alignment, subtitle generation. Use for: meeting transcription, subtitles, podcast transcripts, lip-sync timing, karaoke. Triggers: elevenlabs stt, elevenlabs transcription, scribe, elevenlabs speech to text, forced alignment, word alignment, subtitle timing, diarization, speaker identification, audio event detection, eleven labs transcribe"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# ElevenLabs Speech-to-Text

Transcribe audio and time known text with ElevenLabs apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. `elevenlabs/stt` takes audio only. For a video, extract the audio first.

## Procedure

### Transcribe
1. Run with `audio` and the options you need:
   ```bash
   belt app run elevenlabs/stt --input '{
     "audio": "https://example.com/panel.mp3",
     "model": "scribe_v2",
     "diarize": true,
     "tag_audio_events": true,
     "language_code": "eng"
   }'
   ```
2. `diarize` labels speakers. `tag_audio_events` marks laughter, applause, music. Empty `language_code` (for example `"spa"`) means auto-detect.

### Forced alignment
If the spoken text is known, get word and character timestamps:
```bash
belt app run elevenlabs/forced-alignment --input '{
  "audio": "https://example.com/voiceover.mp3",
  "text": "This is the exact text spoken in the audio file."
}'
```
Output:
```json
{
  "words": [
    {"text": "This", "start": 0.0, "end": 0.3},
    {"text": "is", "start": 0.35, "end": 0.5},
    {"text": "the", "start": 0.55, "end": 0.65}
  ],
  "text": "This is the exact text spoken in the audio file."
}
```

### Subtitles for a video
1. Extract the audio track:
   ```bash
   belt app run infsh/video-audio-extractor --input '{"video_file": "https://example.com/clip.mp4"}' > audio.json
   ```
2. Transcribe the `audio_file` from step 1:
   ```bash
   belt app run elevenlabs/stt --input '{"audio": "<audio_file-from-step-1>", "diarize": true}' > transcript.json
   ```
3. Make segments (`start`, `end`, `text`) from the step 2 word timestamps. Burn them in:
   ```bash
   belt app run infsh/caption-videos --input '{
     "video_file": "https://example.com/clip.mp4",
     "segments": [{"start": 0.0, "end": 2.5, "text": "<text-from-step-2>"}]
   }'
   ```

## Reference

### Scribe models (`model` field)

| Model | ID | Use for |
|---|---|---|
| Scribe v2 | `scribe_v2` | Default. Latest, highest accuracy |
| Scribe v1 | `scribe_v1` | Stable, older |

- Accuracy: 98%+.
- Languages: 90+, auto-detected. For example English, Spanish, French, German, Italian, Portuguese, Chinese, Japanese, Korean, Arabic, Hindi, Russian, Turkish, Dutch, Swedish.

Use cases: meetings and interviews (`diarize`), podcasts (`tag_audio_events`), subtitles, lip-sync and karaoke (forced alignment), accessible transcripts.

All audio apps: `belt app list --category audio`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-tts # text to speech
npx skills add spirit-sh/superpowers@elevenlabs-video-dubbing # translate audio
npx skills add spirit-sh/superpowers@speech-to-text # other STT models (GPT Transcribe)
npx skills add spirit-sh/superpowers@inference-cli # all apps
```
