# Remotion Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Composition frame total deducts `(scenes.length - 1) * transitionFrames` to match `TransitionSeries` overlap semantics exactly.
- [ ] Caption highlighting computes purely from `(frame / fps) * 1000` and clamps all `interpolate()` calls.
- [ ] Safe-zone padding reserves top and bottom vertical margins for 9:16 mobile overlays with zero CSS transitions.

## 2. Runtime & Reliability Verification

- [ ] Still renders at transition midpoint frames verify clean cross-fade alpha blending without clipped text.
- [ ] Word timestamp boundary test verifies exact active switchover at `startMs` and deactivation at `endMs`.
- [ ] Exported MP4 contains zero trailing black frames and matches `yuv420p` / exact FPS metadata in `ffprobe`.
