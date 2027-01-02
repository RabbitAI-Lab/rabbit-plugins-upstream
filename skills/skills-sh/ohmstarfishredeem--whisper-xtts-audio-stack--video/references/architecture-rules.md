# Video — Detailed Architecture Guide (FFmpeg / Multi-Rendition fMP4 HLS ABR Ladder, BT.709 Color & EBU R128 Loudness)

## 1. Closed GOP Alignment, Even Dimensions & Explicit Color Metadata

- Disable scene-cut keyframe insertion (`-sc_threshold 0`) and lock identical `-g` and `-keyint_min` values (exact integer multiples of frame rate, e.g. `48` for 24 fps or `60` for 30 fps) across all ABR renditions so HLS players switch bitrates cleanly on segment boundaries.
- Force `yuv420p` pixel format and even width/height (`scale=-2:720`) while explicitly tagging `-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv` to prevent Safari/Chrome gamma drift.
- Cap VBV rate control with `-maxrate` and `-bufsize` (`2x maxrate`) alongside CRF so sudden high-motion spikes never stall mobile streaming buffers.
- Always run `ffprobe` preflight inspection to verify source video stream presence, frame rate, and non-zero duration before spawning multi-pass transcodes.
- Use `setsar=1` after scaling filters so anamorphic or mobile-rotated inputs normalize to square pixels across every downstream player.

## 2. Broadcast Loudness Normalization & Atomic fMP4 HLS Publishing

- Normalize stereo AAC audio with `loudnorm=I=-16:TP=-1.5:LRA=11` at `48000 Hz` so playback loudness remains consistent across web, mobile, and connected-TV players.
- Package segments as CMAF-compatible fragmented MP4 (`-hls_segment_type fmp4`, `-hls_flags independent_segments`) with explicit `-var_stream_map` and `-master_pl_name master.m3u8`.
- Write transcodes into a sibling staging directory and atomically swap into the publish directory only after FFmpeg exits zero and `master.m3u8` validates non-empty.
- Invoke FFmpeg with `-nostdin -hide_banner -loglevel error` inside shell pipelines so background jobs never block waiting on terminal TTY input.
- Set `-hls_playlist_type vod` for static assets so every variant playlist ends with `#EXT-X-ENDLIST` and CDNs can cache immutable segments aggressively.
