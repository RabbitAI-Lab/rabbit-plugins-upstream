---
name: video-subtitle-studio
description: Use when a single video needs several visually distinct caption versions, including minimalist interview, keyword emphasis, word-following, bilingual, speaker-labeled, or branded subtitles.
---

# Video Subtitle Studio

Transcribe a video once and turn the same editable subtitle timeline into six distinct styles. Preview the same excerpt in each style, then export your picks as captioned MP4s and editable ASS files, with one shared SRT. Preserve the source video, audio, and aspect ratio unless the user requests edits.

## Subtitle styles

| Style | What it looks like |
| --- | --- |
| **Minimal Interview** | White captions with a subtle outline and readable phrase breaks. |
| **Keyword Highlight** | Bold captions on a dark backing, with selected keywords in an accent color. |
| **Word Follow** | The active word lights up as it is spoken. Uses phrase highlighting when only phrase timing is available; untimed cues stay static. |
| **Bilingual** | Original text above its translation, aligned to the same cue. |
| **Speaker Labels** | Colored name, role, or numbered labels distinguish speaker turns. |
| **Branded** | Custom font, text color, accent color, background, and top or bottom positioning. |

## Speaker labels

- Use reliable speaker diarization or time-aligned source evidence to separate turns. Keep a stable label and color for each verified speaker across the video. Diarization distinguishes voices; it does not establish names or roles.
- Use names or roles such as **Host** and **Guest** only when the user supplies the mapping or the source clearly establishes it, for example through an explicit introduction tied to the correct speaker. Otherwise use **Speaker 1**, **Speaker 2**, and similar numbered labels. Never infer identity or role from a voice alone.
- Leave individual turns unlabeled where the speaker is uncertain. If reliable separation is unavailable across the video, deliver regular captions and explain why speaker labels could not be added.

## Prepare the shared transcript

1. For a supported public URL, use Video Transcriber AI. Follow the installed `transcribe-media` workflow when present, disclose basic API Quota use, and reuse the job ID and result across revisions. For a local video, use a supplied timed transcript or an available local transcriber. Do not upload local or private media to obtain a URL.
2. Prepare one verified cue file using [the cue and rendering guide](references/rendering.md). Each cue carries original text and timing. Add editable keyword phrases, translations, speaker labels and word timing to that same record. Translate into the requested language, or use Chinese for non-Chinese originals and English for Chinese originals in the bilingual style unless the user specifies otherwise. Preserve original wording across styles unless the user approves an edit.
3. Prefer actual word timestamps or media alignment. Tell the user when Word Follow uses phrase timing. Prepare missing translations from the available text before claiming bilingual delivery.

## Preview and deliver

Default to all six on a request for a multi-style set. If the user requests a preview, or has not selected a style or asked to export all, use the same representative 10–15 seconds for each preview. Show all requested styles together and ask which to export. When the user requests full exports of specified styles or of all six, render those directly. Keep source timecodes in the shared cue file even when generating preview clips.

Use the bundled renderer for consistent ASS and MP4 output. Verify rendered subtitle timings, accents and glyphs, safe margins, pause behavior, speaker changes, and any watermark or face overlaps that affect legibility. Adjust cue line breaks and position as needed. Deliver the MP4 and editable ASS for each rendered style plus one shared SRT and cue JSON. Identify any features that could only be demonstrated with fallback data. Public sharing or publishing requires a separate request.
