# Batch Video Rendering — Detailed Architecture Guide (Python 3.12 / FFmpeg Bounded Parallel Batch Transcode & Atomic Checkpointing)

## 1. Bounded Concurrency, Thread Budgeting & Atomic Artifact Promotion

- Cap `ThreadPoolExecutor(max_workers=...)` and set explicit `-threads` per FFmpeg invocation so `max_workers * ffmpeg_threads <= physical_cores` and encoders never thrash CPU caches.
- Write every render to a sibling temporary path (`*.tmp.mp4`) with `-movflags +faststart` and promote via atomic `os.replace()` only after FFmpeg exits zero and output size is verified.
- Make batch runs idempotently resumable by skipping jobs whose verified final output (and optional parameter-digest sidecar) already exists on disk.
- Unlink failed `.tmp.mp4` artifacts in `finally` blocks so partial broken outputs never masquerade as valid renders or fill scratch volumes.
- Pin deterministic encoding parameters (`-pix_fmt yuv420p`, `-r`, `-crf`, `-preset`, `-c:a aac`) across workers so mixed-source batches play reliably on every browser and mobile decoder.

## 2. Failure Isolation, Per-Job Timeouts & Structured Batch Telemetry

- Isolate failures per job inside `Future` collection so a single malformed source asset records a structured error outcome without aborting the remaining batch queue.
- Enforce hard per-job wall-clock timeouts (`timeout=job.timeout_sec`) and `-nostdin` on every `subprocess.run(..., shell=False)` call so hung demuxers terminate cleanly.
- Emit machine-readable per-job summary records (job ID, status, elapsed seconds, output bytes, bounded stderr tail) to drive retry queues and alerting.
- Validate output paths against a canonical output root (`resolved.is_relative_to(output_root)`) when job manifests originate from external APIs or CSV files.
- Verify final MP4 playability via a lightweight `ffprobe` stream check when shipping client-facing master exports.
