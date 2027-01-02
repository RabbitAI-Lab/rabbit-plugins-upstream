# AI Shorts Pipeline — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Beat clip durations derive strictly from validated positive voiceover timings and normalize to `1080x1920`, `30 fps`, `yuv420p` prior to `concat`.
- [ ] Audio graph applies `sidechaincompress` music ducking driven by voiceover plus EBU R128 `loudnorm`.
- [ ] FFmpeg runs via argument-array process invocation with `AbortSignal.timeout` and atomic `.tmp.mp4` rename/cleanup.

## 2. Runtime & Reliability Verification

- [ ] Re-running with unchanged inputs hits the identical SHA-256 timeline digest and skips redundant generation stages.
- [ ] Voiceover remains clear and intelligible over music swells with zero clipping above `-1.5 dBTP`.
- [ ] Aborting or failing mid-encode removes `.tmp.mp4` without corrupting any previously published short.
