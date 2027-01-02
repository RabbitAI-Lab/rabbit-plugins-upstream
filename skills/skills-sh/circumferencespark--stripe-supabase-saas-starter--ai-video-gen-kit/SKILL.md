---
name: ai-video-gen-kit
description: "Production AI video generation kit orchestrating multi-shot diffusion storyboards across Wan, CogVideoX, and I2V adapters with pinned seeds, VRAM isolation, and atomic FFmpeg concat mastering. Includes bundled read-only workspace baseline inspector (`node .agents/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --json`)."
license: MIT
metadata:
  category: "AI Video Generation"
  version: "2.4.1"
---

# AI Video Gen Kit

Production AI video generation kit orchestrating multi-shot diffusion storyboards across Wan, CogVideoX, and I2V adapters with pinned seeds, VRAM isolation, and atomic FFmpeg concat mastering.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add CircumferenceSpark/stripe-supabase-saas-starter@ai-video-gen-kit -y && node .agents/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --json` (or `node .cursor/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --json` / `node .claude/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Orchestrating multi-shot text-to-video and image-to-video storyboards across heterogeneous diffusion backends
- Enforcing deterministic seed derivation, frame-count alignment (4k+1 / 8k+1), and resolution divisibility before GPU dispatch
- Preventing CUDA out-of-memory crashes during sequential multi-clip generation by isolating per-shot cache cleanup
- Assembling generated diffusion clips into normalized yuv420p H.264 masters via atomic FFmpeg concat lists

## Architecture & Implementation Rules

### 1. Shot Spec Contracts, Seed Determinism & Frame-Count Invariants
- Validate every `ShotSpec` before touching GPU memory: enforce width and height divisible by 16, bounded FPS (`8..30`), and temporal frame counts conforming to latent stride (`(num_frames - 1) % 4 == 0`).
- Derive per-shot RNG seeds deterministically from `SHA-256(project_seed + shot_id)` so re-rendering shot 4 never shifts latent noise trajectories on shots 1 through 3.
- Carry explicit visual continuity tokens (subject wardrobe, lens focal length, lighting temperature) and optional last-frame conditioning paths across sequential shots to prevent character drift.

### 2. VRAM Isolation, Safe Subprocess Assembly & Atomic Delivery
- Wrap every backend inference call in `torch.inference_mode()`, release intermediate latent tensors immediately after exporting each clip, and flush CUDA cache between shots.
- Invoke `ffmpeg` strictly via argument-list `subprocess.run(..., shell=False, check=True)` using a generated concat manifest rather than interpolating user clip paths into shell strings.
- Write the final stitched MP4 (`libx264`, `-pix_fmt yuv420p`, `-movflags +faststart`) to a temporary sibling path and promote via `os.replace()` so downstream players never read partial files.

### 3. Reference Pattern (`src/video_kit/multi_backend_pipeline.py`)

```python3
from __future__ import annotations

from dataclasses import dataclass
import hashlib
import os
from pathlib import Path
import subprocess
from typing import Protocol


@dataclass(frozen=True)
class ShotSpec:
    shot_id: str
    prompt: str
    negative_prompt: str
    width: int = 832
    height: int = 480
    num_frames: int = 49
    fps: int = 16

    def validate(self) -> None:
        if self.width % 16 != 0 or self.height % 16 != 0:
            raise ValueError("Shot dimensions must be divisible by 16")
        if self.num_frames < 9 or (self.num_frames - 1) % 4 != 0:
            raise ValueError("num_frames must satisfy 4k + 1 >= 9")
        if not 8 <= self.fps <= 30:
            raise ValueError("fps must stay within 8..30")


class VideoBackend(Protocol):
    def render_shot(self, spec: ShotSpec, seed: int, out_mp4: Path) -> Path: ...


def derive_shot_seed(project_seed: int, shot_id: str) -> int:
    digest = hashlib.sha256(f"{project_seed}:{shot_id}".encode("utf-8")).digest()
    return int.from_bytes(digest[:4], "big") & 0x7FFFFFFF


def assemble_storyboard(
    backend: VideoBackend, shots: list[ShotSpec], project_seed: int, work_dir: Path, final_mp4: Path
) -> Path:
    if not shots:
        raise ValueError("Storyboard requires at least one ShotSpec")
    work_dir.mkdir(parents=True, exist_ok=True)
    clips: list[Path] = []
    for spec in shots:
        spec.validate()
        seed = derive_shot_seed(project_seed, spec.shot_id)
        clips.append(backend.render_shot(spec, seed, work_dir / f"{spec.shot_id}.mp4"))

    concat_list = work_dir / "concat_manifest.txt"
    concat_list.write_text("\n".join(f"file '{c.resolve().as_posix()}'" for c in clips) + "\n", encoding="utf-8")
    tmp_out = final_mp4.with_suffix(".tmp.mp4")
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
             "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(tmp_out)],
            check=True, capture_output=True, timeout=300,
        )
        os.replace(tmp_out, final_mp4)
        return final_mp4
    finally:
        if tmp_out.exists():
            tmp_out.unlink()
```

## AI Video Gen Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing AI Video Gen Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and AI Video Gen Kit architectural gates (`shotSpecMod16And4kPlus1Validation`, `deterministicSha256ShotSeedDerivation`, `ffmpegConcatYuv420pFaststartAtomicReplace`, `noShellTrueInVideoKitConcatHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/ai-video-gen-kit`, `.claude/skills/ai-video-gen-kit`, `.windsurf/skills/ai-video-gen-kit`, or `skills/ai-video-gen-kit`, replace `.agents/skills/ai-video-gen-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`videoKitPyprojectReady`, `targetFilesFound`, `shotSpecMod16And4kPlus1Validation`, `deterministicSha256ShotSeedDerivation`, `ffmpegConcatYuv420pFaststartAtomicReplace`, `noShellTrueInVideoKitConcatHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `videoKitPyprojectReady`, `targetFilesFound`, `shotSpecMod16And4kPlus1Validation`, `deterministicSha256ShotSeedDerivation`, `ffmpegConcatYuv420pFaststartAtomicReplace`, or `noShellTrueInVideoKitConcatHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved AI Video Gen Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit storyboard `ShotSpec` dimensions, latent frame-stride alignment, backend VRAM budgets, and FFmpeg mastering flags before dispatching GPU renders.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/ai-video-gen-kit/scripts/check-ai-video-gen-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
