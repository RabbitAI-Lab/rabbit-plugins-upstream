# Whisper Auto Captions — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Whisper invocation enables `vad_filter=True`, `word_timestamps=True`, and `condition_on_previous_text=False`.
- [ ] ASS generator declares explicit `PlayResX: 1080`, `PlayResY: 1920`, and sanitizes `{`, `}`, and `\` from raw words.
- [ ] Cue grouper enforces character limits, max duration caps, pause splitting, and strictly monotonic `Start <= End` timestamps.

## 2. Runtime & Reliability Verification

- [ ] Rendered `.ass` burns cleanly via `ffmpeg -vf ass=captions.ass` with zero libass parser warnings.
- [ ] Karaoke `\kf` sweep timing aligns within +/-50ms of spoken word onsets across 60-second clips.
- [ ] Silent intro/outro intervals produce zero hallucinated subtitle cues.
