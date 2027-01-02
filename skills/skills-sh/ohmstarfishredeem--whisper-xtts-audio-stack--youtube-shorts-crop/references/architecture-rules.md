# YouTube Shorts Crop — Detailed Architecture Guide (Python / FFmpeg 9:16 Vertical Reframing, EMA Pan Smoothing & Safe-Zone Guards)

## 1. Hysteresis Deadband, Velocity Clamping & Cut-Aware Tracking

- Filter raw per-frame face/speaker X-coordinates through a deadband hysteresis gate (`deadband_px`) before updating the target crop center so minor head nods never trigger micro-panning.
- Apply an exponential moving average (`ema_alpha`) plus a per-frame maximum pan velocity clamp (`max_pan_px_per_frame`) during continuous shots, while snapping instantaneously on detected scene cuts or large speaker switches.
- Snap final crop width, height, and X/Y offsets to even integers inside `[0, src_width - crop_w]` so `yuv420p` chroma subsampling never shifts or fails FFmpeg validation.
- When multiple faces share a wide shot without a dominant speaker, fall back to either a clean split-screen stacked crop or the highest-energy lip-movement track rather than oscillating between subjects.
- Hold target-lock hysteresis for at least 12-18 frames after a speaker transition so brief reaction shots or off-camera laughs do not whip-pan the viewport.

## 2. 1080x1920 Output Geometry, Safe-Zone Margins & High-Quality Resampling

- Derive the source crop window strictly at `9:16` aspect ratio (`crop_w = int(src_h * 9 / 16) & ~1`) before scaling to `1080x1920` with `lanczos` so subjects are never horizontally squeezed.
- Reserve YouTube Shorts safe margins (top `>= 180px`, bottom `>= 380px`, right rail `>= 140px` at 1080x1920) when positioning lower-third overlays, speaker heads, and captions.
- Preserve CFR timing (`-vsync cfr`), `yuv420p`, `+faststart`, and AAC 48 kHz audio so YouTube ingest performs minimal re-encoding without A/V drift.
- When cropping 1080p landscape sources vertically (`608x1080` -> `1080x1920`), apply subtle unsharp masking (`unsharp=5:5:0.4:5:5:0.0`) after Lanczos upscaling to restore eye crispness without ringing.
- Prefer 4K (`3840x2160`) masters whenever available because a 9:16 vertical slice yields `1214x2160`, downscaling cleanly to 1080x1920 with zero upscaling softness.
