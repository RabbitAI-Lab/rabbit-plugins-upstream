# Video Scene Detection — Detailed Architecture Guide (Python 3.12 / FFmpeg (`showinfo` + `ffprobe`) Streaming Shot-Boundary Detection)

## 1. Streaming FFmpeg Analysis, Rational Timebases & Debouncing

- Run FFmpeg with `-vf select='gt(scene,THRESHOLD)',showinfo -f null -` and stream stderr line-by-line rather than decoding full RGB frames into Python RAM.
- Query container duration and rational stream frame rate (`avg_frame_rate`) via `ffprobe -of json` before cutting so VFR/CFR assets and final trailing scenes map cleanly to exact timestamps.
- Enforce a configurable `min_scene_sec` debounce window (e.g., 1.0-2.0 s) so camera flashes, strobe lights, and rapid dissolves never fragment a clip into unusable micro-shots.
- Downscale analysis frames inline (`scale=320:-2:flags=fast_bilinear,select=...`) for 4K/8K masters to cut decode CPU by 4x-8x while preserving scene-score accuracy.
- Clamp scene thresholds strictly to `(0.0, 1.0)` and validate input file readability before spawning any native media process.

## 2. Safe Subprocess Execution, Timeouts & Deterministic Cutlist Contracts

- Invoke `ffmpeg` and `ffprobe` strictly with argument lists (`shell=False`), `-nostdin`, and hard wall-clock timeouts so corrupt containers cannot hang worker threads.
- Emit immutable scene intervals `[start_sec, end_sec)` with monotonic timestamps, explicit scene index, and confidence score so downstream clippers and thumbnailers stay idempotent.
- Log non-zero FFmpeg exit codes with bounded trailing stderr lines instead of silently returning an empty cutlist on codec failures.
- When seeking or splitting clips downstream from detected cuts, snap split points to nearest IDR keyframes (`-show_frames` / `key_frame=1`) if using stream copy (`-c copy`), or re-encode cleanly on exact PTS.
- Cache computed cutlists keyed by input SHA-256 plus `(threshold, min_scene_sec)` parameters to avoid redundant decodes on retries.
