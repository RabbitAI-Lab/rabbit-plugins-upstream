# Batch Video Rendering — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Worker pool enforces `max_workers * ffmpeg_threads <= available_cores` with explicit `-threads` per FFmpeg command.
- [ ] Every encode writes to a unique `.tmp.mp4` file with `-movflags +faststart` and promotes via atomic `os.replace()`.
- [ ] All FFmpeg invocations run with `shell=False`, `-nostdin`, per-job timeouts, and deterministic `yuv420p` output.

## 2. Runtime & Reliability Verification

- [ ] Re-running an already completed batch skips verified outputs cleanly (`skipped_existing`) with zero re-encoding.
- [ ] Injecting one corrupt source file records a single `failed` outcome while remaining valid jobs finish cleanly.
- [ ] Killed or timed-out renders leave zero orphaned `.tmp.mp4` files on disk.
