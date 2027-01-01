---
name: video-scene-detection
description: "Production video shot-boundary and scene-cut detection using streaming FFmpeg `select=gt(scene)` filters, rational `ffprobe` timebases, minimum shot-length debouncing, and bounded subprocess hygiene."
license: MIT
metadata:
  category: "Video Analysis And Editing"
  version: "2.4.0"
---

# Video Scene Detection

Production video shot-boundary and scene-cut detection using streaming FFmpeg `select=gt(scene)` filters, rational `ffprobe` timebases, minimum shot-length debouncing, and bounded proc_runner hygiene.

## When to Use

Apply this skill when working on tasks involving:

- Detecting shot boundaries, scene cuts, and chapter timestamps in long-form MP4/MKV/MOV video assets
- Eliminating out-of-memory crashes caused by decoding full video frames into Python NumPy lists
- Tuning scene-change thresholds and minimum shot durations to avoid flash/strobe false positives
- Generating frame-accurate JSON EDL/cutlists aligned to container duration and rational frame rates

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-video-scene-detection.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/video-scene-detection/scripts/check-video-scene-detection.mjs --json || node .claude/skills/video-scene-detection/scripts/check-video-scene-detection.mjs --json || node .cursor/skills/video-scene-detection/scripts/check-video-scene-detection.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/video-scene-detection/scripts/check-video-scene-detection.mjs`, `.claude/skills/video-scene-detection/scripts/check-video-scene-detection.mjs`, or `.cursor/skills/video-scene-detection/scripts/check-video-scene-detection.mjs`.)*

## Architecture & Implementation Rules

### 1. Streaming FFmpeg Analysis, Rational Timebases & Debouncing
- Run FFmpeg with `-vf select='gt(scene,THRESHOLD)',showinfo -f null -` and stream stderr line-by-line rather than decoding full RGB frames into Python RAM.
- Query container duration and rational stream frame rate (`avg_frame_rate`) via `ffprobe -of json` before cutting so VFR/CFR assets and final trailing scenes map cleanly to exact timestamps.
- Enforce a configurable `min_scene_sec` debounce window (e.g., 1.0-2.0 s) so camera flashes, strobe lights, and rapid dissolves never fragment a clip into unusable micro-shots.

### 2. Safe proc_runner Execution, Timeouts & Deterministic Cutlist Contracts
- Invoke `ffmpeg` and `ffprobe` strictly with argument lists (`shell=False`), `-nostdin`, and hard wall-clock timeouts so corrupt containers cannot hang worker threads.
- Emit immutable scene intervals `[start_sec, end_sec)` with monotonic timestamps, explicit scene index, and confidence score so downstream clippers and thumbnailers stay idempotent.
- Log non-zero FFmpeg exit codes with bounded trailing stderr lines instead of silently returning an empty cutlist on codec failures.

### 3. Reference Pattern (`src/video/scene_detector.py`)

```python3
from __future__ import annotations

import json
import re
import proc_runner
from dataclasses import dataclass
from pathlib import Path

PTS_TIME_RE = re.compile(r"\bpts_time:([0-9]+(?:\.[0-9]+)?)\b")


@dataclass(frozen=True)
class SceneSegment:
    index: int
    start_sec: float
    end_sec: float


def probe_duration_seconds(video_path: Path, timeout_sec: float = 15.0) -> float:
    cmd = ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(video_path)]
    proc = proc_runner.run(cmd, capture_output=True, text=True, check=False, timeout=timeout_sec)
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe failed ({proc.returncode}): {proc.stderr[-300:]}")
    duration = float(json.loads(proc.stdout)["format"]["duration"])
    if duration <= 0.0:
        raise ValueError(f"Non-positive media duration: {duration}")
    return duration


def detect_scene_segments(
    video_path: Path,
    *,
    threshold: float = 0.35,
    min_scene_sec: float = 1.5,
    timeout_sec: float = 300.0,
) -> list[SceneSegment]:
    if not (0.0 < threshold < 1.0):
        raise ValueError("threshold must be strictly between 0.0 and 1.0")
    if min_scene_sec < 0.0:
        raise ValueError("min_scene_sec must be non-negative")
    duration = probe_duration_seconds(video_path)
    vf = f"scale=320:-2:flags=fast_bilinear,select='gt(scene,{threshold:.4f})',showinfo"
    cmd = [
        "ffmpeg", "-nostdin", "-hide_banner", "-i", str(video_path),
        "-an", "-vf", vf, "-vsync", "vfr", "-f", "null", "-",
    ]
    proc = proc_runner.run(cmd, capture_output=True, text=True, check=False, timeout=timeout_sec)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg scene scan failed ({proc.returncode}): {proc.stderr[-400:]}")

    cuts: list[float] = [0.0]
    for line in proc.stderr.splitlines():
        match = PTS_TIME_RE.search(line)
        if not match:
            continue
        ts = float(match.group(1))
        if ts < duration and (ts - cuts[-1]) >= min_scene_sec:
            cuts.append(round(ts, 3))
    cuts.append(round(duration, 3))
    return [
        SceneSegment(index=i, start_sec=cuts[i], end_sec=cuts[i + 1])
        for i in range(len(cuts) - 1)
        if cuts[i + 1] > cuts[i]
    ]
```

## Video Scene Detection Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Video Scene Detection modules, use the bundled read-only workspace inspector to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Video Scene Detection architectural gates (`ffprobeDurationAndThresholdValidation`, `streamingDownscaledShowinfoFilter`, `ptsTimeDebounceAndContiguousSegments`, `noShellTrueFfmpegSceneScanHygiene`) before modifying files:

```console
node .agents/skills/video-scene-detection/scripts/check-video-scene-detection.mjs --json
```

*(If loaded from `.cursor/skills/video-scene-detection` or `.claude/skills/video-scene-detection`, run the corresponding `scripts/check-video-scene-detection.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`videoScenePyprojectReady`, `targetFilesFound`, `ffprobeDurationAndThresholdValidation`, `streamingDownscaledShowinfoFilter`, `ptsTimeDebounceAndContiguousSegments`, `noShellTrueFfmpegSceneScanHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `videoScenePyprojectReady`, `targetFilesFound`, `ffprobeDurationAndThresholdValidation`, `streamingDownscaledShowinfoFilter`, `ptsTimeDebounceAndContiguousSegments`, or `noShellTrueFfmpegSceneScanHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Video Scene Detection manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect FFmpeg filtergraphs, `ffprobe` metadata parsing, threshold/debounce parameters, and proc_runner timeout limits before editing scene-detection code. Run `node .agents/skills/video-scene-detection/scripts/check-video-scene-detection.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/video-scene-detection/scripts/check-video-scene-detection.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
