---
name: remotion-kit
description: "Production Remotion 4 video kit combining `@remotion/transitions` `TransitionSeries` pacing, word-level active caption highlighting, safe-zone framing, and deterministic frame-clamped kinematics."
license: MIT
metadata:
  category: "Programmatic Video Production"
  version: "2.4.0"
---

# Remotion Kit

Production Remotion 4 video kit combining `@remotion/transitions` `TransitionSeries` pacing, word-level active caption highlighting, safe-zone framing, and deterministic frame-clamped kinematics.

## When to Use

Apply this skill when working on tasks involving:

- Sequencing multi-scene Remotion 4 videos with `@remotion/transitions` `TransitionSeries` and `linearTiming` overlaps
- Rendering frame-accurate kinetic word-by-word subtitles synced to millisecond ASR word timestamps
- Calculating exact total composition frames accounting for transition overlap deductions in Remotion
- Enforcing vertical 9:16 mobile safe zones and deterministic zero-jitter frame rendering across headless workers

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-remotion-kit.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/remotion-kit/scripts/check-remotion-kit.mjs --json || node .claude/skills/remotion-kit/scripts/check-remotion-kit.mjs --json || node .cursor/skills/remotion-kit/scripts/check-remotion-kit.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/remotion-kit/scripts/check-remotion-kit.mjs`, `.claude/skills/remotion-kit/scripts/check-remotion-kit.mjs`, or `.cursor/skills/remotion-kit/scripts/check-remotion-kit.mjs`.)*

## Architecture & Implementation Rules

### 1. TransitionSeries Overlap Math & Deterministic Caption Sync
- Account for transition overlap duration when computing total composition frames: `totalFrames = sum(sceneDurations) - sum(transitionDurations)` so exported videos never pad trailing black frames.
- Derive active caption word highlights purely from `currentMs = (frame / fps) * 1000` compared against immutable ASR `[startMs, endMs)` intervals rather than stateful timers.
- Clamp every `interpolate()` input/output window with `{ extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }` so fade-ins and scale pops remain deterministic under out-of-order headless frame seeks.

### 2. Asset Preloading, Color Consistency & Headless CI Encoding
- Preload custom display fonts via `@remotion/google-fonts` or `delayRender()` / `continueRender()` so headless Chromium never captures fallback system font metrics on frame 0.
- Keep heavy per-frame SVG filters and dynamic blur radii bounded to avoid Chromium software-compositor stalls on multi-core CI render workers.
- Standardize CLI renders on `--codec=h264`, `--pixel-format=yuv420p`, and explicit `--crf=18` with deterministic audio sample rate (`48000 Hz`).

### 3. Reference Pattern (`src/video/KineticCaptionTimeline.tsx`)

```tsx
import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";

export interface TimedWord {
  readonly word: string;
  readonly startMs: number;
  readonly endMs: number;
}

export interface CaptionScene {
  readonly id: string;
  readonly backgroundHex: string;
  readonly durationInFrames: number;
  readonly words: readonly TimedWord[];
}

export interface KineticCaptionProps {
  readonly scenes: readonly CaptionScene[];
  readonly transitionFrames: number;
}

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

const SceneCaptionLayer: React.FC<{ readonly scene: CaptionScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentMs = (frame / fps) * 1000;
  const enterOpacity = interpolate(frame, [0, 8], [0, 1], CLAMP);

  return (
    <AbsoluteFill
      style={{ backgroundColor: scene.backgroundHex, justifyContent: "center", alignItems: "center", padding: "260px 84px 420px" }}
    >
      <div style={{ opacity: enterOpacity, display: "flex", flexWrap: "wrap", gap: 18, justifyContent: "center" }}>
        {scene.words.map((item, idx) => {
          const active = currentMs >= item.startMs && currentMs < item.endMs;
          return (
            <span
              key={`${scene.id}-${idx}`}
              style={{ fontSize: 76, fontWeight: 800, color: active ? "#facc15" : "#f8fafc", transform: `scale(${active ? 1.08 : 1.0})` }}
            >
              {item.word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const KineticCaptionTimeline: React.FC<KineticCaptionProps> = ({ scenes, transitionFrames }) => (
  <TransitionSeries>
    {scenes.map((scene, index) => (
      <React.Fragment key={scene.id}>
        <TransitionSeries.Sequence durationInFrames={scene.durationInFrames}>
          <SceneCaptionLayer scene={scene} />
        </TransitionSeries.Sequence>
        {index < scenes.length - 1 ? (
          <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: transitionFrames })} />
        ) : null}
      </React.Fragment>
    ))}
  </TransitionSeries>
);
```

## Remotion Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Remotion Kit modules, use the bundled read-only workspace inspector to inspect `remotion.config.ts`, `package.json`, `tsconfig.json`, target `*.tsx, *.ts` files, and Remotion Kit architectural gates (`frameToMillisWordSyncAndClampedInterpolate`, `mobileSafeZonePaddingAndScaleTransform`, `transitionSeriesWithFadeAndLinearTiming`, `noCssTransitionInRemotionKitCaptionsHygiene`) before modifying files:

```console
node .agents/skills/remotion-kit/scripts/check-remotion-kit.mjs --json
```

*(If loaded from `.cursor/skills/remotion-kit` or `.claude/skills/remotion-kit`, run the corresponding `scripts/check-remotion-kit.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`remotionKitPackagesReady`, `targetFilesFound`, `frameToMillisWordSyncAndClampedInterpolate`, `mobileSafeZonePaddingAndScaleTransform`, `transitionSeriesWithFadeAndLinearTiming`, `noCssTransitionInRemotionKitCaptionsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `remotionKitPackagesReady`, `targetFilesFound`, `frameToMillisWordSyncAndClampedInterpolate`, `mobileSafeZonePaddingAndScaleTransform`, `transitionSeriesWithFadeAndLinearTiming`, or `noCssTransitionInRemotionKitCaptionsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Remotion Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Verify scene durations, `TransitionSeries` overlap subtraction, mobile safe-zone padding, and word-level millisecond timestamps before rendering. Run `node .agents/skills/remotion-kit/scripts/check-remotion-kit.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/remotion-kit/scripts/check-remotion-kit.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
