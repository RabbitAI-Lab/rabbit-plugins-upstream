---
name: batch-video-rendering
description: "Production batch video rendering worker patterns using bounded concurrency, per-job FFmpeg thread caps, atomic temp-file replacement, idempotent resume checkpoints, and hard timeout isolation."
license: MIT
metadata:
  category: "Programmatic Video Rendering"
  version: "2.4.0"
---

# Batch Video Rendering

Production batch video rendering worker patterns using bounded concurrency, per-job FFmpeg thread caps, atomic temp-file replacement, idempotent resume checkpoints, and hard timeout isolation.

## When to Use

Apply this skill when working on tasks involving:

- Building Python batch FFmpeg video rendering queues for multi-variant transcoding, overlays, or social exports
- Preventing CPU oversubscription (`workers * -threads`) and OOM kills during parallel video encodes
- Making long-running render batches resumable and crash-safe using atomic temp files and manifest checkpoints
- Hardening programmatic video pipelines against corrupted partial MP4s, hung encodes, and unescaped filenames

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-batch-video-rendering.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs --json || node .claude/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs --json || node .cursor/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs`, `.claude/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs`, or `.cursor/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs`.)*

## Architecture & Implementation Rules

### 1. Bounded Concurrency, Thread Budgeting & Atomic Artifact Promotion
- Cap `ThreadPoolExecutor(max_workers=...)` and set explicit `-threads` per FFmpeg invocation so `max_workers * ffmpeg_threads <= physical_cores` and encoders never thrash CPU caches.
- Write every render to a sibling temporary path (`*.tmp.mp4`) with `-movflags +faststart` and promote via atomic `os.replace()` only after FFmpeg exits zero and output size is verified.
- Make batch runs idempotently resumable by skipping jobs whose verified final output (and optional parameter-digest sidecar) already exists on disk.

### 2. Failure Isolation, Per-Job Timeouts & Structured Batch Telemetry
- Isolate failures per job inside `Future` collection so a single malformed source asset records a structured error outcome without aborting the remaining batch queue.
- Enforce hard per-job wall-clock timeouts (`timeout=job.timeout_sec`) and `-nostdin` on every `proc_runner.run(..., shell=False)` call so hung demuxers terminate cleanly.
- Emit machine-readable per-job summary records (job ID, status, elapsed seconds, output bytes, bounded stderr tail) to drive retry queues and alerting.

### 3. Reference Pattern (`src/video/batch_render_worker.py`)

```python3
from __future__ import annotations

import os
import proc_runner
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class RenderJob:
    job_id: str
    input_path: Path
    output_path: Path
    width: int = 1920
    crf: int = 20
    timeout_sec: float = 600.0


@dataclass(frozen=True)
class RenderOutcome:
    job_id: str
    status: str
    elapsed_sec: float
    output_bytes: int
    error: str | None = None


def render_single_job(job: RenderJob, *, ffmpeg_threads: int = 2) -> RenderOutcome:
    started = time.monotonic()
    if job.output_path.exists() and job.output_path.stat().st_size > 0:
        return RenderOutcome(job.job_id, "skipped_existing", 0.0, job.output_path.stat().st_size)

    job.output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = job.output_path.with_name(f".{job.output_path.stem}.{os.getpid()}.{threading.get_ident()}.tmp.mp4")
    cmd = [
        "ffmpeg", "-nostdin", "-hide_banner", "-y", "-i", str(job.input_path),
        "-threads", str(ffmpeg_threads), "-vf", f"scale={job.width}:-2:flags=lanczos",
        "-c:v", "libx264", "-preset", "medium", "-crf", str(job.crf),
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
        "-movflags", "+faststart", str(tmp_path),
    ]
    try:
        proc = proc_runner.run(cmd, capture_output=True, text=True, check=False, timeout=job.timeout_sec)
        elapsed = round(time.monotonic() - started, 2)
        if proc.returncode != 0 or not tmp_path.exists() or tmp_path.stat().st_size == 0:
            err = proc.stderr[-300:] or f"ffmpeg exited with {proc.returncode}"
            return RenderOutcome(job.job_id, "failed", elapsed, 0, error=err)
        os.replace(tmp_path, job.output_path)
        return RenderOutcome(job.job_id, "completed", elapsed, job.output_path.stat().st_size)
    except proc_runner.TimeoutExpired:
        return RenderOutcome(job.job_id, "timeout", round(time.monotonic() - started, 2), 0, "render timed out")
    finally:
        tmp_path.unlink(missing_ok=True)


def run_render_batch(
    jobs: list[RenderJob], *, max_workers: int = 2, ffmpeg_threads: int = 2
) -> list[RenderOutcome]:
    outcomes: list[RenderOutcome] = []
    with ThreadPoolExecutor(max_workers=max(1, max_workers)) as pool:
        future_map = {pool.submit(render_single_job, j, ffmpeg_threads=ffmpeg_threads): j for j in jobs}
        for fut in as_completed(future_map):
            try:
                outcomes.append(fut.result())
            except Exception as exc:
                outcomes.append(RenderOutcome(future_map[fut].job_id, "failed", 0.0, 0, error=str(exc)))
    return sorted(outcomes, key=lambda item: item.job_id)
```

## Batch Video Rendering Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Batch Video Rendering modules, use the bundled read-only workspace inspector to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Batch Video Rendering architectural gates (`idempotentSkipAndPidTempPath`, `boundedFfmpegThreadsAndFaststart`, `atomicReplaceAndThreadPoolBatch`, `noDirectInplaceOutputMp4WriteHygiene`) before modifying files:

```console
node .agents/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs --json
```

*(If loaded from `.cursor/skills/batch-video-rendering` or `.claude/skills/batch-video-rendering`, run the corresponding `scripts/check-batch-video-rendering.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`batchVideoRenderPyprojectReady`, `targetFilesFound`, `idempotentSkipAndPidTempPath`, `boundedFfmpegThreadsAndFaststart`, `atomicReplaceAndThreadPoolBatch`, `noDirectInplaceOutputMp4WriteHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `batchVideoRenderPyprojectReady`, `targetFilesFound`, `idempotentSkipAndPidTempPath`, `boundedFfmpegThreadsAndFaststart`, `atomicReplaceAndThreadPoolBatch`, or `noDirectInplaceOutputMp4WriteHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Batch Video Rendering manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect batch render concurrency limits, FFmpeg codec flags, temp-file promotion logic, and job manifest validation before editing worker queues. Run `node .agents/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/batch-video-rendering/scripts/check-batch-video-rendering.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
