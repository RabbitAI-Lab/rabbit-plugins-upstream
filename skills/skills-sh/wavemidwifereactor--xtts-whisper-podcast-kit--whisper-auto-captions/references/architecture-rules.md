# Whisper Auto Captions — Detailed Architecture Guide (Python / Faster-Whisper VAD Word Timestamps & ASS Karaoke Subtitle Builder)

## 1. VAD Hallucination Suppression & Monotonic Word Alignment

- Run `faster-whisper` with `vad_filter=True`, `word_timestamps=True`, and `condition_on_previous_text=False` so music breaks and silent gaps never trigger repeated phantom transcripts.
- Clamp every word's `end` timestamp to at least `start + 0.04s` and enforce monotonic non-overlapping cue boundaries (`next.start >= prev.end`) before rendering `.ass` or `.srt` files.
- Extract normalized 16 kHz mono PCM WAV audio via FFmpeg before transcription so variable-frame-rate or exotic container streams never drift Whisper timestamps.
- Use `compute_type='float16'` on CUDA GPUs or `'int8'` on CPU workers with `beam_size=5` and an optional domain `initial_prompt` carrying proper nouns and technical acronyms.
- Reject or flag low-confidence words (`probability < 0.35`) in review metadata so brand names and numbers get human verification before burn-in.

## 2. Mobile-Safe Cue Grouping, ASS Escaping & Karaoke Tag Precision

- Group words into compact cues capped at `<= 28` visible characters and `<= 2.2s` duration (or hard-break on terminal punctuation and pauses `> 0.35s`) so captions stay scannable on phone screens.
- Sanitize raw transcript text by escaping or stripping `{`, `}`, and `\` characters so arbitrary spoken punctuation cannot inject malformed ASS override tags.
- Declare explicit `PlayResX: 1080` and `PlayResY: 1920` headers plus `MarginV` inside `[V4+ Styles]` so libass renders identical font scale and safe-zone placement across every FFmpeg build.
- Compute each word's `{\kf<cs>}` karaoke fill duration in centiseconds from `(word.end - word.start) * 100` so highlight sweeps track spoken cadence cleanly.
- Bundle explicit font files via FFmpeg `ass=captions.ass:fontsdir=./fonts` so headless Linux renderers never substitute unexpected fallback fonts.
