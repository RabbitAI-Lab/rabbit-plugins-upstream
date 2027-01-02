---
name: ai-music-suno-prompts
description: "Production Suno AI music prompt engineering covering strict 200-character style-prompt budgeting, canonical `[Intro]`/`[Verse]`/`[Chorus]` metatag compilation, syllable-per-bar cadence checks, and artist-name stripping. Includes bundled read-only workspace baseline inspector (`node .agents/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --json`)."
license: MIT
metadata:
  category: "Audio Speech And Music AI"
  version: "2.4.1"
---

# AI Music Suno Prompts

Production Suno AI music prompt engineering covering strict 200-character style-prompt budgeting, canonical `[Intro]`/`[Verse]`/`[Chorus]` metatag compilation, syllable-per-bar cadence checks, and artist-name stripping.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add WaveMidwifeReactor/xtts-whisper-podcast-kit@ai-music-suno-prompts -y && node .agents/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --json` (or `node .cursor/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --json` / `node .claude/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Compiling structured Suno v4/v4.5 style prompts and lyric sheets programmatically without hitting truncation limits
- Enforcing clean arrangement progression via canonical bracketed metatags (`[Intro]`, `[Pre-Chorus]`, `[Chorus]`, `[Bridge]`, `[Outro]`)
- Preventing vocal muddiness and rushed phrasing by validating syllable-per-bar density against target BPM
- Stripping blocked artist names, contradictory genre pairings, and unclosed brackets before Suno API submission

## Architecture & Implementation Rules

### 1. Strict 200-Character Style Budgeting & Acoustic Tag Priority
- Pack the Suno `style` field in deterministic acoustic priority order—primary genre, tempo (`NNN BPM`), musical key, vocal timbre, lead instrumentation, and mix texture—capped strictly at `<= 200` characters.
- Strip real artist names, copyrighted song titles, and mutually exclusive genre contradictions (e.g. pairing `lo-fi ambient` with `death metal blast beats`) so generation stays faithful and policy-clean.
- Keep `instrumental: true` tracks free of lyric lines while still emitting structural section cues (`[Intro - Sparse Rhodes]`, `[Drop - Analog Bass]`, `[Outro - Fade Out]`) to guide arrangement dynamics.

### 2. Canonical Section Metatags & Syllable-Per-Bar Cadence Validation
- Structure lyric prompts with balanced, concise square-bracket metatags (`[Intro]`, `[Verse 1]`, `[Pre-Chorus]`, `[Chorus]`, `[Bridge]`, `[Outro]`, `[End]`) and place backing harmonies or ad-libs inside parentheses `(ooh, stay right here)`.
- Enforce syllable-per-line budgets tuned to BPM (typically 6-12 syllables per line at 95-128 BPM) so synthesized vocalists breathe naturally instead of speed-rapping across bar lines.
- Insert blank lines between sections and reject unclosed `[` brackets or lines exceeding `85` characters before sending payloads to generation workers.

### 3. Reference Pattern (`src/music/sunoPromptCompiler.ts`)

```typescript
export const MAX_STYLE_CHARS = 200;

export type SectionKind = 'Intro' | 'Verse 1' | 'Pre-Chorus' | 'Chorus' | 'Verse 2' | 'Bridge' | 'Outro';

export interface SongSection {
  readonly kind: SectionKind;
  readonly cue?: string;
  readonly lines: readonly string[];
}

export interface SunoTrackSpec {
  readonly title: string;
  readonly genre: string;
  readonly bpm: number;
  readonly keySignature: string;
  readonly vocalProfile: string;
  readonly instruments: readonly string[];
  readonly mixTexture: string;
  readonly sections: readonly SongSection[];
}

export interface CompiledSunoPrompt {
  readonly title: string;
  readonly style: string;
  readonly lyrics: string;
  readonly warnings: readonly string[];
}

function estimateSyllables(line: string): number {
  const words = line.toLowerCase().replace(/[^a-z\s']/g, ' ').split(/\s+/).filter(Boolean);
  return words.reduce((total, word) => {
    const groups = word.replace(/(?:e)$/, '').match(/[aeiouy]+/g);
    return total + Math.max(1, groups ? groups.length : 1);
  }, 0);
}

export function compileSunoTrack(spec: SunoTrackSpec): CompiledSunoPrompt {
  if (spec.bpm < 55 || spec.bpm > 200) {
    throw new RangeError(`BPM must be within 55..200, received ${spec.bpm}`);
  }
  const style = [
    spec.genre, `${Math.round(spec.bpm)} BPM`, spec.keySignature,
    spec.vocalProfile, ...spec.instruments, spec.mixTexture,
  ]
    .map((t) => t.replace(/[\[\]\r\n]/g, '').trim())
    .filter(Boolean)
    .join(', ');

  if (style.length > MAX_STYLE_CHARS) {
    throw new Error(`Compiled style prompt (${style.length} chars) exceeds ${MAX_STYLE_CHARS}-char limit`);
  }

  const warnings: string[] = [];
  const maxSyllables = spec.bpm >= 135 ? 10 : 13;
  const blocks = spec.sections.map((sec) => {
    const header = sec.cue ? `[${sec.kind} - ${sec.cue.replace(/[\[\]]/g, '')}]` : `[${sec.kind}]`;
    const body = sec.lines.map((line, idx) => {
      const clean = line.replace(/[\[\]]/g, '').trim();
      const syllablesPerBar = estimateSyllables(clean);
      if (syllablesPerBar > maxSyllables) {
        warnings.push(`${sec.kind} line ${idx + 1} has ~${syllablesPerBar} syllables (target <= ${maxSyllables})`);
      }
      return clean;
    });
    return [header, ...body].join('\n');
  });

  return { title: spec.title.trim(), style, lyrics: `${blocks.join('\n\n')}\n\n[End]`, warnings };
}
```

## AI Music Suno Prompts Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing AI Music Suno Prompts modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and AI Music Suno Prompts architectural gates (`maxStyleChars200AndBpmRange`, `syllablePerBarMeterLinter`, `canonicalSectionMetatagsAndEndMarker`, `noArtistCopyrightNameInStylePromptHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --json
```

*(If this skill was loaded from `.cursor/skills/ai-music-suno-prompts`, `.claude/skills/ai-music-suno-prompts`, `.windsurf/skills/ai-music-suno-prompts`, or `skills/ai-music-suno-prompts`, replace `.agents/skills/ai-music-suno-prompts` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`sunoCompilerTsConfigReady`, `targetFilesFound`, `maxStyleChars200AndBpmRange`, `syllablePerBarMeterLinter`, `canonicalSectionMetatagsAndEndMarker`, `noArtistCopyrightNameInStylePromptHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `sunoCompilerTsConfigReady`, `targetFilesFound`, `maxStyleChars200AndBpmRange`, `syllablePerBarMeterLinter`, `canonicalSectionMetatagsAndEndMarker`, or `noArtistCopyrightNameInStylePromptHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved AI Music Suno Prompts manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Review target BPM, vocal profile, acoustic instrumentation priority, and lyric meter constraints before compiling Suno prompts.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/ai-music-suno-prompts/scripts/check-ai-music-suno-prompts.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
