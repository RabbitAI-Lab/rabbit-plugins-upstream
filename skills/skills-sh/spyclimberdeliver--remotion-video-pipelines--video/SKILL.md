---
name: video
description: "Production FFmpeg video transcoding and streaming packaging covering GOP-aligned ABR ladders, explicit BT.709 color-space signaling, EBU R128 loudness normalization, and fragmented MP4 HLS output."
license: MIT
metadata:
  category: "Video Generation And Editing"
  version: "2.4.0"
---

# Video

Production FFmpeg video transcoding and streaming packaging covering GOP-aligned ABR ladders, explicit BT.709 color-space signaling, EBU R128 loudness normalization, and fragmented MP4 HLS output.

## When to Use

Apply this skill when working on tasks involving:

- Building multi-rendition HLS or DASH adaptive bitrate ladders with aligned IDR keyframes across tiers
- Preventing color shift and washed-out gamma across browsers by tagging BT.709 primaries, transfer, and matrix
- Normalizing dialogue and video audio tracks to broadcast/web loudness targets with FFmpeg `loudnorm`
- Packaging CMAF fragmented MP4 (`fmp4`) HLS playlists safely with `ffprobe` preflight validation and atomic publishes

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-video.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/video/scripts/check-video.mjs --json || node .claude/skills/video/scripts/check-video.mjs --json || node .cursor/skills/video/scripts/check-video.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/video/scripts/check-video.mjs`, `.claude/skills/video/scripts/check-video.mjs`, or `.cursor/skills/video/scripts/check-video.mjs`.)*

## Architecture & Implementation Rules

### 1. Closed GOP Alignment, Even Dimensions & Explicit Color Metadata
- Disable scene-cut keyframe insertion (`-sc_threshold 0`) and lock identical `-g` and `-keyint_min` values (exact integer multiples of frame rate, e.g. `48` for 24 fps or `60` for 30 fps) across all ABR renditions so HLS players switch bitrates cleanly on segment boundaries.
- Force `yuv420p` pixel format and even width/height (`scale=-2:720`) while explicitly tagging `-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv` to prevent Safari/Chrome gamma drift.
- Cap VBV rate control with `-maxrate` and `-bufsize` (`2x maxrate`) alongside CRF so sudden high-motion spikes never stall mobile streaming buffers.

### 2. Broadcast Loudness Normalization & Atomic fMP4 HLS Publishing
- Normalize stereo AAC audio with `loudnorm=I=-16:TP=-1.5:LRA=11` at `48000 Hz` so playback loudness remains consistent across web, mobile, and connected-TV players.
- Package segments as CMAF-compatible fragmented MP4 (`-hls_segment_type fmp4`, `-hls_flags independent_segments`) with explicit `-var_stream_map` and `-master_pl_name master.m3u8`.
- Write transcodes into a sibling staging directory and atomically swap into the publish directory only after FFmpeg exits zero and `master.m3u8` validates non-empty.

### 3. Reference Pattern (`scripts/media/package-hls-abr.sh`)

```console
#!/usr/bin/env bash
set -Eeuo pipefail

if [[ $# -ne 2 ]]; then
  printf 'usage: %s <input-video> <output-dir>\n' "$0" >&2
  exit 64
fi

INPUT_FILE="$1"
OUTPUT_DIR="$2"
STAGE_DIR="${OUTPUT_DIR}.staging.$$"

cleanup() {
  rm -rf -- "$STAGE_DIR"
}
trap cleanup EXIT

command -v ffmpeg >/dev/null 2>&1 || { echo "ffmpeg not installed" >&2; exit 127; }
command -v ffprobe >/dev/null 2>&1 || { echo "ffprobe not installed" >&2; exit 127; }
[[ -r "$INPUT_FILE" ]] || { echo "unreadable input: $INPUT_FILE" >&2; exit 66; }

DURATION="$(ffprobe -v error -show_entries format=duration -of csv=p=0 -- "$INPUT_FILE")"
[[ -n "$DURATION" ]] || { echo "ffprobe failed to determine duration" >&2; exit 65; }

mkdir -p -- "$STAGE_DIR/v0" "$STAGE_DIR/v1"

ffmpeg -nostdin -hide_banner -loglevel error -y \
  -i "$INPUT_FILE" \
  -filter_complex "\
[0:v]split=2[v1080_in][v720_in];\
[v1080_in]scale=-2:1080:flags=lanczos,setsar=1,format=yuv420p[v1080];\
[v720_in]scale=-2:720:flags=lanczos,setsar=1,format=yuv420p[v720];\
[0:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a0];\
[a0]asplit=2[a1080][a720]" \
  -map "[v1080]" -map "[a1080]" \
  -map "[v720]" -map "[a720]" \
  -c:v libx264 -preset medium -profile:v high -level:v 4.1 \
  -g 48 -keyint_min 48 -sc_threshold 0 -r 24 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -b:v:0 5000k -maxrate:v:0 5350k -bufsize:v:0 10000k \
  -b:v:1 2600k -maxrate:v:1 2800k -bufsize:v:1 5200k \
  -c:a aac -b:a:0 160k -b:a:1 128k -ac 2 \
  -f hls -hls_time 4 -hls_playlist_type vod \
  -hls_segment_type fmp4 -hls_flags independent_segments \
  -hls_fmp4_init_filename "init.mp4" \
  -hls_segment_filename "${STAGE_DIR}/v%v/seg_%04d.m4s" \
  -master_pl_name "master.m3u8" \
  -var_stream_map "v:0,a:0 v:1,a:1" \
  "${STAGE_DIR}/v%v/playlist.m3u8"

test -s "${STAGE_DIR}/master.m3u8"
rm -rf -- "$OUTPUT_DIR"
mv -- "$STAGE_DIR" "$OUTPUT_DIR"
trap - EXIT
printf 'packaged HLS ABR ladder into %s (source %.2fs)\n' "$OUTPUT_DIR" "$DURATION"
```

## Video Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Video modules, use the bundled read-only workspace inspector to inspect `scripts/media/package-hls-abr.sh`, `.gitattributes`, target `*.sh` files, and Video architectural gates (`alignedGopAndBt709ColorTags`, `loudnormAndLanczosYuv420p`, `fmp4IndependentSegmentsAndAtomicStage`, `noUnalignedSceneCutKeyframesInAbrHygiene`) before modifying files:

```console
node .agents/skills/video/scripts/check-video.mjs --json
```

*(If loaded from `.cursor/skills/video` or `.claude/skills/video`, run the corresponding `scripts/check-video.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`hlsPackagingScriptReady`, `targetFilesFound`, `alignedGopAndBt709ColorTags`, `loudnormAndLanczosYuv420p`, `fmp4IndependentSegmentsAndAtomicStage`, `noUnalignedSceneCutKeyframesInAbrHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `hlsPackagingScriptReady`, `targetFilesFound`, `alignedGopAndBt709ColorTags`, `loudnormAndLanczosYuv420p`, `fmp4IndependentSegmentsAndAtomicStage`, or `noUnalignedSceneCutKeyframesInAbrHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Video manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Probe source codecs, pixel format, frame rate, rotation tags, and audio layout with `ffprobe` before configuring FFmpeg filtergraphs. Run `node .agents/skills/video/scripts/check-video.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/video/scripts/check-video.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
