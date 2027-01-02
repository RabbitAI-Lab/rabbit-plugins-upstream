---
name: ai-shorts-pipeline
description: "Production end-to-end AI short-form video orchestration linking script beats, voiceover durations, visual B-roll assets, content-addressed stage caching, music sidechain ducking, and atomic FFmpeg assembly. Includes bundled read-only workspace baseline inspector (`node .agents/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --json`)."
license: MIT
metadata:
  category: "Short Form Video Pipelines"
  version: "2.4.1"
---

# AI Shorts Pipeline

Production end-to-end AI short-form video orchestration linking script beats, voiceover durations, visual B-roll assets, content-addressed stage caching, music sidechain ducking, and atomic FFmpeg assembly.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add AgentCarrierTrolley/flux-prompt-cinema-lab@ai-shorts-pipeline -y && node .agents/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --json` (or `node .cursor/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --json` / `node .claude/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Orchestrating multi-stage AI Shorts pipelines (script -> TTS -> visual assets -> captions -> FFmpeg burn-in)
- Keeping B-roll clip durations locked to measured voiceover audio lengths rather than guessed word counts
- Implementing content-addressed SHA-256 stage caching so re-renders skip unchanged TTS and diffusion steps
- Mixing voiceover and background music automatically with FFmpeg `sidechaincompress` ducking and timeout guards

## Architecture & Implementation Rules

### 1. Voiceover-First Timing Truth & Content-Addressed Stage Caching
- Treat measured TTS audio duration per beat (probed via `ffprobe`) as the single source of timeline truth; trim or loop B-roll segments to match exact spoken durations so narration never clips or drifts.
- Hash each stage's canonical inputs (beat text, voice preset, visual prompt, seed, render profile) with SHA-256 into deterministic cache keys so caption or music tweaks never re-bill upstream generation APIs.
- Validate every beat asset exists, is non-empty, and matches positive finite duration before invoking the final FFmpeg assembly graph.

### 2. Audio Sidechain Ducking, Single-Pass Burn-In & Atomic Publication
- Mix narration and background bed in a single FFmpeg filtergraph using `sidechaincompress` (ducking music 8-12 dB whenever voiceover is active) followed by `loudnorm` so speech remains intelligible on phone speakers.
- Concatenate normalized 1080x1920 30 fps beat segments, apply `.ass` subtitle burn-in, and write into a `.tmp.mp4` file before atomic rename to the final deliverable path.
- Pass all file paths as explicit argument-array items to `execFile` (never shell-interpolated strings) to eliminate command-injection and whitespace-quoting bugs.

### 3. Reference Pattern (`src/pipeline/shortsDagOrchestrator.ts`)

```typescript
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, rename, unlink } from 'node:fs/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface BeatAsset {
  readonly id: string;
  readonly visualPath: string;
  readonly durationSec: number;
}

export interface ShortAssemblySpec {
  readonly beats: readonly BeatAsset[];
  readonly voiceoverPath: string;
  readonly musicBedPath: string;
  readonly captionsAssPath: string;
  readonly outputPath: string;
  readonly timeoutMs?: number;
}

export function computeTimelineDigest(spec: ShortAssemblySpec): string {
  const payload = JSON.stringify([
    spec.beats.map((b) => [b.id, b.visualPath, Number(b.durationSec.toFixed(3))]),
    spec.voiceoverPath, spec.musicBedPath, spec.captionsAssPath,
  ]);
  return createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

export async function assembleShort(spec: ShortAssemblySpec): Promise<{ outputPath: string; digest: string }> {
  if (spec.beats.length === 0) throw new Error('ShortAssemblySpec requires at least one beat');
  for (const beat of spec.beats) {
    if (!Number.isFinite(beat.durationSec) || beat.durationSec <= 0.2) {
      throw new Error(`Invalid beat duration for ${beat.id}: ${beat.durationSec}`);
    }
    await access(beat.visualPath);
  }
  await Promise.all([access(spec.voiceoverPath), access(spec.musicBedPath), access(spec.captionsAssPath)]);

  const inputs: string[] = [];
  const normNodes: string[] = [];
  spec.beats.forEach((beat, idx) => {
    inputs.push('-stream_loop', '-1', '-t', beat.durationSec.toFixed(3), '-i', beat.visualPath);
    normNodes.push(`[${idx}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,format=yuv420p[v${idx}]`);
  });
  const voIdx = spec.beats.length;
  const bgmIdx = voIdx + 1;
  inputs.push('-i', spec.voiceoverPath, '-stream_loop', '-1', '-i', spec.musicBedPath);

  const concatInputs = spec.beats.map((_, i) => `[v${i}]`).join('');
  const filterGraph = [
    ...normNodes,
    `${concatInputs}concat=n=${spec.beats.length}:v=1:a=0,ass=${spec.captionsAssPath}[vout]`,
    `[${bgmIdx}:a]volume=0.22[${bgmIdx}low];[${bgmIdx}low][${voIdx}:a]sidechaincompress=threshold=0.03:ratio=8:attack=15:release=220[ducked]`,
    `[${voIdx}:a][ducked]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]`,
  ].join(';');

  const tmpPath = `${spec.outputPath}.tmp.mp4`;
  try {
    const args = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', filterGraph,
      '-map', '[vout]', '-map', '[aout]', '-c:v', 'libx264', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', tmpPath];
    await execFileAsync('ffmpeg', args, { signal: AbortSignal.timeout(spec.timeoutMs ?? 180_000) });
    await rename(tmpPath, spec.outputPath);
    return { outputPath: spec.outputPath, digest: computeTimelineDigest(spec) };
  } catch (err) {
    await unlink(tmpPath).catch(() => undefined);
    throw err;
  }
}
```

## AI Shorts Pipeline Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing AI Shorts Pipeline modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and AI Shorts Pipeline architectural gates (`contentAddressedTimelineDigest`, `verticalScaleSidechainAndLoudnormGraph`, `execFileTimeoutAndAtomicTmpMp4Rename`, `noShellInterpolatedFfmpegCommandHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --json
```

*(If this skill was loaded from `.cursor/skills/ai-shorts-pipeline`, `.claude/skills/ai-shorts-pipeline`, `.windsurf/skills/ai-shorts-pipeline`, or `skills/ai-shorts-pipeline`, replace `.agents/skills/ai-shorts-pipeline` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`shortsDagPipelineConfigReady`, `targetFilesFound`, `contentAddressedTimelineDigest`, `verticalScaleSidechainAndLoudnormGraph`, `execFileTimeoutAndAtomicTmpMp4Rename`, `noShellInterpolatedFfmpegCommandHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `shortsDagPipelineConfigReady`, `targetFilesFound`, `contentAddressedTimelineDigest`, `verticalScaleSidechainAndLoudnormGraph`, `execFileTimeoutAndAtomicTmpMp4Rename`, or `noShellInterpolatedFfmpegCommandHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved AI Shorts Pipeline manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect beat manifest contracts, cached stage digests, and voiceover-to-B-roll duration mapping before modifying the Shorts assembly DAG.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/ai-shorts-pipeline/scripts/check-ai-shorts-pipeline.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
