# YouTube Shorts Crop — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Crop width and height compute strictly as even integers inside source dimensions with exact 9:16 ratio before scaling.
- [ ] Pan smoother enforces both `deadband_px` hysteresis and `max_pan_px_per_frame` clamps with instant reset on `is_scene_cut`.
- [ ] Output profile pins `1080x1920`, `yuv420p`, `setsar=1`, `+faststart`, and safe-zone overlays clear of Shorts chrome.

## 2. Runtime & Reliability Verification

- [ ] Unit test verifies noisy +/-15px jitter produces a rock-steady crop offset while a cut snaps within 1 frame.
- [ ] `ffprobe` confirms exact `1080x1920` display aspect ratio (`9:16`) and zero stretched SAR metadata.
- [ ] Visual overlay check with Shorts safe-zone mask confirms speaker eyes and subtitles stay unobstructed.
