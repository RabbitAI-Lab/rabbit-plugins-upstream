---
name: youtube-shorts-crop
description: "Production 16:9-to-9:16 vertical video reframing for YouTube Shorts, Reels, and TikTok covering hysteresis-smoothed active-speaker tracking, velocity-clamped panning, even-pixel crop bounds, and UI safe zones. Includes bundled read-only workspace baseline inspector (`node .agents/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --json`)."
license: MIT
metadata:
  category: "Short Form Video Pipelines"
  version: "2.4.1"
---

# YouTube Shorts Crop

Production 16:9-to-9:16 vertical video reframing for YouTube Shorts, Reels, and TikTok covering hysteresis-smoothed active-speaker tracking, velocity-clamped panning, even-pixel crop bounds, and UI safe zones.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add WaveMidwifeReactor/xtts-whisper-podcast-kit@youtube-shorts-crop -y && node .agents/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --json` (or `node .cursor/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --json` / `node .claude/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Converting landscape 16:9 podcasts, interviews, or gaming videos into crisp 1080x1920 9:16 vertical Shorts
- Eliminating nauseating camera jitter in face-tracking crop pipelines via EMA smoothing and deadband hysteresis
- Computing hard-cut pan jumps vs smooth pan trajectories when active speakers switch across opposite sides of frame
- Ensuring captions and subject framing stay clear of YouTube Shorts right-rail buttons and bottom metadata chrome

## Architecture & Implementation Rules

### 1. Hysteresis Deadband, Velocity Clamping & Cut-Aware Tracking
- Filter raw per-frame face/speaker X-coordinates through a deadband hysteresis gate (`deadband_px`) before updating the target crop center so minor head nods never trigger micro-panning.
- Apply an exponential moving average (`ema_alpha`) plus a per-frame maximum pan velocity clamp (`max_pan_px_per_frame`) during continuous shots, while snapping instantaneously on detected scene cuts or large speaker switches.
- Snap final crop width, height, and X/Y offsets to even integers inside `[0, src_width - crop_w]` so `yuv420p` chroma subsampling never shifts or fails FFmpeg validation.

### 2. 1080x1920 Output Geometry, Safe-Zone Margins & High-Quality Resampling
- Derive the source crop window strictly at `9:16` aspect ratio (`crop_w = int(src_h * 9 / 16) & ~1`) before scaling to `1080x1920` with `lanczos` so subjects are never horizontally squeezed.
- Reserve YouTube Shorts safe margins (top `>= 180px`, bottom `>= 380px`, right rail `>= 140px` at 1080x1920) when positioning lower-third overlays, speaker heads, and captions.
- Preserve CFR timing (`-vsync cfr`), `yuv420p`, `+faststart`, and AAC 48 kHz audio so YouTube ingest performs minimal re-encoding without A/V drift.

### 3. Reference Pattern (`src/shorts/vertical_reframer.py`)

```python3
from __future__ import annotations
from dataclasses import dataclass
from pathlib import Path
import subprocess

@dataclass(frozen=True)
class TrackSample:
    frame_idx: int
    speaker_x: float | None
    is_scene_cut: bool = False

@dataclass(frozen=True)
class ReframeConfig:
    src_width: int = 1920
    src_height: int = 1080
    out_width: int = 1080
    out_height: int = 1920
    ema_alpha: float = 0.18
    deadband_px: float = 28.0
    max_pan_px_per_frame: float = 18.0

def compute_crop_x_trajectory(samples: list[TrackSample], cfg: ReframeConfig) -> tuple[int, int, list[int]]:
    crop_h = cfg.src_height & ~1
    crop_w = min(cfg.src_width, int(crop_h * 9 / 16)) & ~1
    max_x, center_x = max(0, cfg.src_width - crop_w), cfg.src_width / 2.0
    smoothed, offsets = center_x, []
    for sample in samples:
        target = center_x if sample.speaker_x is None else sample.speaker_x
        if sample.is_scene_cut:
            smoothed = target
        elif abs(target - smoothed) > cfg.deadband_px:
            step = (target - smoothed) * cfg.ema_alpha
            smoothed += max(-cfg.max_pan_px_per_frame, min(cfg.max_pan_px_per_frame, step))
        raw_x = int(round(smoothed - crop_w / 2.0))
        offsets.append(max(0, min(max_x, raw_x)) & ~1)
    return crop_w, crop_h, offsets

def build_crop_x_expr(offsets: list[int], fallback_x: int) -> str:
    if not offsets:
        return str(fallback_x)
    runs: list[tuple[int, int, int]] = []
    for idx, x in enumerate(offsets):
        if runs and runs[-1][2] == x:
            runs[-1] = (runs[-1][0], idx, x)
        else:
            runs.append((idx, idx, x))
    terms = "+".join(f"{x}*between(n,{s},{e})" for s, e, x in runs)
    return f"({terms}+{runs[-1][2]}*gt(n,{runs[-1][1]}))"

def render_vertical_short(source: Path, dest: Path, samples: list[TrackSample], cfg: ReframeConfig) -> None:
    crop_w, crop_h, offsets = compute_crop_x_trajectory(samples, cfg)
    x_expr = build_crop_x_expr(offsets, ((cfg.src_width - crop_w) // 2) & ~1)
    vf = (
        f"crop={crop_w}:{crop_h}:'{x_expr}':0,"
        f"scale={cfg.out_width}:{cfg.out_height}:flags=lanczos,setsar=1,format=yuv420p"
    )
    cmd = [
        "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
        "-i", str(source), "-vf", vf, "-vsync", "cfr",
        "-c:v", "libx264", "-crf", "18", "-preset", "medium",
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", str(dest),
    ]
    subprocess.run(cmd, check=True, timeout=600)
```

## YouTube Shorts Crop Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing YouTube Shorts Crop modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and YouTube Shorts Crop architectural gates (`evenInteger9x16CropGeometry`, `deadbandEmaAndSceneCutReset`, `lanczos1080x1920FaststartEncode`, `noOddPixelCropOrShellTrueHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --json
```

*(If this skill was loaded from `.cursor/skills/youtube-shorts-crop`, `.claude/skills/youtube-shorts-crop`, `.windsurf/skills/youtube-shorts-crop`, or `skills/youtube-shorts-crop`, replace `.agents/skills/youtube-shorts-crop` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`shortsReframerPyprojectReady`, `targetFilesFound`, `evenInteger9x16CropGeometry`, `deadbandEmaAndSceneCutReset`, `lanczos1080x1920FaststartEncode`, `noOddPixelCropOrShellTrueHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `shortsReframerPyprojectReady`, `targetFilesFound`, `evenInteger9x16CropGeometry`, `deadbandEmaAndSceneCutReset`, `lanczos1080x1920FaststartEncode`, or `noOddPixelCropOrShellTrueHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved YouTube Shorts Crop manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect source aspect ratio, shot cut timestamps, and speaker bounding-box tracks before tuning deadband and pan-speed limits.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/youtube-shorts-crop/scripts/check-youtube-shorts-crop.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
