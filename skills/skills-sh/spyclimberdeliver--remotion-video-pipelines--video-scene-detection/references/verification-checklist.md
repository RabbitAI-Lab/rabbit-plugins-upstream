# Video Scene Detection — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] FFmpeg and `ffprobe` execute with `shell=False`, `-nostdin`, explicit timeouts, and validated `(0.0, 1.0)` threshold bounds.
- [ ] Analysis filtergraph downscales high-resolution frames prior to `select='gt(scene,...)'` and strips audio (`-an`).
- [ ] Debounce logic enforces `min_scene_sec` and produces contiguous, monotonic `[start_sec, end_sec)` segments covering full duration.

## 2. Runtime & Reliability Verification

- [ ] Synthetic multi-color test video produces exact expected cut timestamps within one frame interval.
- [ ] Corrupt or unreadable media files raise explicit `RuntimeError` with bounded stderr context rather than empty lists.
- [ ] Memory footprint stays flat on long 1080p/4K streams because decoded frames never accumulate in Python heap.
