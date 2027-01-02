# Video — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] All ABR tiers lock identical `-g` / `-keyint_min` GOP intervals with `-sc_threshold 0` and `-hls_flags independent_segments`.
- [ ] Video outputs explicitly specify `format=yuv420p`, `setsar=1`, and BT.709 color primaries, transfer, and matrix tags.
- [ ] Audio pipeline applies EBU R128 `loudnorm` at 48 kHz stereo and writes staged outputs atomically on success.

## 2. Runtime & Reliability Verification

- [ ] `ffprobe` confirms aligned 4-second IDR keyframes and non-empty `init.mp4` + `.m4s` segments across every rendition.
- [ ] Both `v0/playlist.m3u8` and `v1/playlist.m3u8` terminate with `#EXT-X-ENDLIST` and play seamlessly in HLS.js and Safari.
- [ ] Simulated mid-run failure leaves the destination directory untouched and cleans up `${OUTPUT_DIR}.staging.*`.
