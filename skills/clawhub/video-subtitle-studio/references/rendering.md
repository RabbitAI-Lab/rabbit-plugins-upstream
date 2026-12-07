# Cue and rendering guide

The six presets are `minimal` (minimalist), `keyword` (short-video emphasis), `follow` (timed word/phrase tracking), `bilingual` (original and translation stacked), `speakers` (speaker label and color), and `brand` (custom font, text color, accent and background). Use all six by default.

Supply a UTF-8 JSON array of non-overlapping cues in ascending source time. Split speaker turns and break long text into readable cues. Optional fields can be edited independently. For `words`, supply exact substrings in speech order with source-relative start/end times. A timed unit can be a single word or a whole phrase. Spaces and punctuation from the source text are preserved. Times must fit inside their parent cue.

```json
[
  {
    "start": 1.0,
    "end": 3.4,
    "text": "先找到问题，再验证答案。",
    "translation": "Find the problem first, then test the answer.",
    "speaker": "主持人",
    "keywords": ["问题", "验证"],
    "words": [
      {"start": 1.0, "end": 1.9, "text": "先找到问题"},
      {"start": 2.15, "end": 3.4, "text": "再验证答案"}
    ]
  }
]
```

Example from the Skill folder:

```sh
python3 scripts/render_subtitles.py source.mp4 cues.json versions-preview \
  --layout portrait --preview-start 18 --preview-duration 12 \
  --brand-font 'PingFang SC' --brand-color '#FFFAEA' \
  --brand-accent '#FFB34D' --brand-background '#152433' --brand-position upper
```

Choose `landscape`, `portrait`, or `square` to match the source's display orientation. This controls safe margins and type sizes; the script does not crop the video. Omit preview flags to render full videos. Use `--styles keyword bilingual` to render a subset and `--ffmpeg /absolute/path/to/ffmpeg` if needed. FFmpeg requires libass and libx264. The Video Transcriber AI desktop application on macOS may provide an FFmpeg binary under `Contents/Resources/ffmpeg/ffmpeg`.

For each style the script writes an ASS and a burned MP4. Shared SRT and JSON retain the original source timeline. Preview MP4s start at the selected excerpt; accompanying ASS remains source-relative for editing and full-length export. Use a new output directory for a revised batch. When presenting previews, label each and show the same timestamp for a fair visual comparison. Spot-check at least one active highlight, pause, and translated or stacked cue when available.
