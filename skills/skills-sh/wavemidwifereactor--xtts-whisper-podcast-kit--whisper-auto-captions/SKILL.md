---
name: whisper-auto-captions
description: "Production automatic speech captioning using Faster-Whisper Silero VAD, word-level timestamp alignment, mobile-safe line-wrap grouping, ASS override sanitization, and karaoke `\\kf` subtitle generation. Includes bundled read-only workspace baseline inspector (`node .agents/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --json`)."
license: MIT
metadata:
  category: "Audio Speech And Music AI"
  version: "2.4.1"
---

# Whisper Auto Captions

Production automatic speech captioning using Faster-Whisper Silero VAD, word-level timestamp alignment, mobile-safe line-wrap grouping, ASS override sanitization, and karaoke `\kf` subtitle generation.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add WaveMidwifeReactor/xtts-whisper-podcast-kit@whisper-auto-captions -y && node .agents/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --json` (or `node .cursor/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --json` / `node .claude/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Generating word-synced viral or accessibility captions for vertical and landscape video with `faster-whisper`
- Preventing Whisper silence hallucinations using Silero `vad_filter=True` and minimum speech duration thresholds
- Formatting word-level timestamps into styled Advanced SubStation Alpha (`.ass`) files with karaoke highlight tags
- Enforcing mobile-readable caption line lengths, monotonic non-overlapping timings, and ASS escape hygiene

## Architecture & Implementation Rules

### 1. VAD Hallucination Suppression & Monotonic Word Alignment
- Run `faster-whisper` with `vad_filter=True`, `word_timestamps=True`, and `condition_on_previous_text=False` so music breaks and silent gaps never trigger repeated phantom transcripts.
- Clamp every word's `end` timestamp to at least `start + 0.04s` and enforce monotonic non-overlapping cue boundaries (`next.start >= prev.end`) before rendering `.ass` or `.srt` files.
- Extract normalized 16 kHz mono PCM WAV audio via FFmpeg before transcription so variable-frame-rate or exotic container streams never drift Whisper timestamps.

### 2. Mobile-Safe Cue Grouping, ASS Escaping & Karaoke Tag Precision
- Group words into compact cues capped at `<= 28` visible characters and `<= 2.2s` duration (or hard-break on terminal punctuation and pauses `> 0.35s`) so captions stay scannable on phone screens.
- Sanitize raw transcript text by escaping or stripping `{`, `}`, and `\` characters so arbitrary spoken punctuation cannot inject malformed ASS override tags.
- Declare explicit `PlayResX: 1080` and `PlayResY: 1920` headers plus `MarginV` inside `[V4+ Styles]` so libass renders identical font scale and safe-zone placement across every FFmpeg build.

### 3. Reference Pattern (`src/captions/whisper_ass_builder.py`)

```python3
from __future__ import annotations

from dataclasses import dataclass

ASS_HEADER = "\n".join([
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "WrapStyle: 2",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
    "Style: Viral,Inter,74,&H0000E5FF,&H00FFFFFF,&H000B0F19,&H80000000,-1,0,0,0,100,100,0,0,1,6,2,2,90,90,420,1",
    "",
    "[Events]",
    "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
])


@dataclass(frozen=True)
class TimedWord:
    text: str
    start: float
    end: float


def format_ass_time(seconds: float) -> str:
    cs_total = max(0, int(round(seconds * 100)))
    hours, rem = divmod(cs_total, 360000)
    minutes, rem = divmod(rem, 6000)
    secs, cs = divmod(rem, 100)
    return f"{hours}:{minutes:02d}:{secs:02d}.{cs:02d}"


def sanitize_ass_word(token: str) -> str:
    return token.replace("\\", "").replace("{", "(").replace("}", ")").strip()


def group_caption_cues(
    words: list[TimedWord], max_chars: int = 26, max_duration: float = 2.2, pause_gap: float = 0.35
) -> list[list[TimedWord]]:
    cues: list[list[TimedWord]] = []
    bucket: list[TimedWord] = []
    for raw in words:
        clean = sanitize_ass_word(raw.text)
        if not clean:
            continue
        word = TimedWord(clean, max(0.0, raw.start), max(raw.start + 0.04, raw.end))
        chars = sum(len(w.text) + 1 for w in bucket) + len(word.text)
        if bucket and (chars > max_chars or (word.end - bucket[0].start) > max_duration or (word.start - bucket[-1].end) > pause_gap):
            cues.append(bucket)
            bucket = []
        bucket.append(word)
    if bucket:
        cues.append(bucket)
    return cues


def build_karaoke_ass(words: list[TimedWord]) -> str:
    # Consumes faster-whisper word timestamps generated with vad_filter=True, word_timestamps=True.
    lines, prev_end = [ASS_HEADER], 0.0
    for cue in group_caption_cues(words):
        start = max(prev_end, cue[0].start)
        end = max(start + 0.10, cue[-1].end)
        prev_end = end
        tokens = [f"{{\\kf{max(4, int(round((w.end - w.start) * 100)))}}}{w.text}" for w in cue]
        lines.append(f"Dialogue: 0,{format_ass_time(start)},{format_ass_time(end)},Viral,,0,0,0,,{' '.join(tokens)}")
    return "\n".join(lines) + "\n"
```

## Whisper Auto Captions Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Whisper Auto Captions modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Whisper Auto Captions architectural gates (`assHeader1080x1920AndTagSanitizer`, `monotonicCueGrouperBounds`, `karaokeCentisecondDialogueBuilder`, `noUnsanitizedRawAssBracesHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --json
```

*(If this skill was loaded from `.cursor/skills/whisper-auto-captions`, `.claude/skills/whisper-auto-captions`, `.windsurf/skills/whisper-auto-captions`, or `skills/whisper-auto-captions`, replace `.agents/skills/whisper-auto-captions` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`whisperCaptionsPyprojectReady`, `targetFilesFound`, `assHeader1080x1920AndTagSanitizer`, `monotonicCueGrouperBounds`, `karaokeCentisecondDialogueBuilder`, `noUnsanitizedRawAssBracesHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `whisperCaptionsPyprojectReady`, `targetFilesFound`, `assHeader1080x1920AndTagSanitizer`, `monotonicCueGrouperBounds`, `karaokeCentisecondDialogueBuilder`, or `noUnsanitizedRawAssBracesHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Whisper Auto Captions manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Verify 16 kHz mono audio extraction, Faster-Whisper VAD parameters, and target `PlayResX`/`PlayResY` safe-zone margins before editing subtitle generation.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/whisper-auto-captions/scripts/check-whisper-auto-captions.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
