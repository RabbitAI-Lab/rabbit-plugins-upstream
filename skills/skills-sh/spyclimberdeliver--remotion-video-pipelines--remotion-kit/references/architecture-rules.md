# Remotion Kit — Detailed Architecture Guide (TypeScript / Remotion 4 TransitionSeries, Word-Synced Captions & Render Delays)

## 1. TransitionSeries Overlap Math & Deterministic Caption Sync

- Account for transition overlap duration when computing total composition frames: `totalFrames = sum(sceneDurations) - sum(transitionDurations)` so exported videos never pad trailing black frames.
- Derive active caption word highlights purely from `currentMs = (frame / fps) * 1000` compared against immutable ASR `[startMs, endMs)` intervals rather than stateful timers.
- Clamp every `interpolate()` input/output window with `{ extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }` so fade-ins and scale pops remain deterministic under out-of-order headless frame seeks.
- Keep caption lines under 3-5 words per visual chunk inside the central vertical safe zone (leaving top 14% and bottom 22% clear of mobile platform chrome).
- Validate incoming caption timestamps are monotonically non-decreasing (`endMs >= startMs`) before registering the Remotion composition.

## 2. Asset Preloading, Color Consistency & Headless CI Encoding

- Preload custom display fonts via `@remotion/google-fonts` or `delayRender()` / `continueRender()` so headless Chromium never captures fallback system font metrics on frame 0.
- Keep heavy per-frame SVG filters and dynamic blur radii bounded to avoid Chromium software-compositor stalls on multi-core CI render workers.
- Standardize CLI renders on `--codec=h264`, `--pixel-format=yuv420p`, and explicit `--crf=18` with deterministic audio sample rate (`48000 Hz`).
- Add automated visual regression stills (`npx remotion still`) at scene midpoints and transition overlap frames to catch overlap clipping early.
- Pass all scene data via schema-validated `defaultProps` so batch render runners can override scripts without touching TSX templates.
