---
name: image
description: "Production image processing and media pipeline patterns covering magic-byte validation, decompression-bomb pixel caps, EXIF stripping, and bounded libvips streaming. Includes bundled read-only workspace baseline inspector (`node .agents/skills/image/scripts/check-image.mjs --json`)."
license: MIT
metadata:
  category: "AI Image Generation"
  version: "2.4.1"
---

# Image

Production image processing and media pipeline patterns covering magic-byte validation, decompression-bomb pixel caps, EXIF stripping, and bounded libvips streaming.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add Polygonouresurrect/flux-comfyui-video-prompts@image -y && node .agents/skills/image/scripts/check-image.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/image/scripts/check-image.mjs --json` (or `node .cursor/skills/image/scripts/check-image.mjs --json` / `node .claude/skills/image/scripts/check-image.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/image/scripts/check-image.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building server-side image ingestion, resizing, and AVIF/WebP transcoding pipelines
- Hardening upload endpoints against decompression bombs, SVG script payloads, and polyglot files
- Eliminating libvips native memory bloat and unbounded decode buffers under concurrent load
- Preserving sRGB/Display-P3 color accuracy while stripping GPS and camera EXIF metadata

## Architecture & Implementation Rules

### 1. Magic-Byte Verification, Pixel Caps & Streaming Backpressure
- Sniff leading file signatures (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF..WEBP`, AVIF `ftypavif`) before handing any stream to native decoders; never trust HTTP `Content-Type` or filename extensions.
- Enforce hard pixel-count ceilings (`limitInputPixels`, e.g., 40 megapixels) and byte-size caps before full-frame decode to neutralize zip/PNG decompression bombs.
- Stream uploads through `stream/promises.pipeline` into bounded transform stages instead of buffering multi-megabyte originals in V8 heap arrays.

### 2. Color-Space Fidelity, Metadata Stripping & libvips Memory Hygiene
- Apply `.rotate()` prior to stripping metadata so EXIF orientation tags are baked into pixel coordinates before GPS, serial numbers, and camera tags are discarded.
- Convert wide-gamut inputs explicitly to `srgb` (or retain explicit Display-P3 ICC profiles when required) so thumbnails never wash out across browsers.
- Disable unbounded libvips operation caches (`sharp.cache(false)`) and cap worker thread concurrency (`sharp.concurrency`) in containerized workloads to prevent RSS creep.

### 3. Reference Pattern (`src/media/imagePipeline.ts`)

```typescript
import { createHash } from 'node:crypto';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import sharp from 'sharp';

sharp.cache(false);
sharp.concurrency(2);

export type SupportedCodec = 'jpeg' | 'png' | 'webp' | 'avif';

export interface TranscodeSpec {
  readonly maxInputBytes: number;
  readonly maxInputPixels: number;
  readonly targetWidth: number;
  readonly outputFormat: 'avif' | 'webp';
  readonly quality: number;
}

export interface TranscodeArtifact {
  readonly format: 'avif' | 'webp';
  readonly width: number;
  readonly height: number;
  readonly bytes: Buffer;
  readonly sha256: string;
}

export function detectImageMagic(header: Buffer): SupportedCodec | null {
  if (header.length < 12) return null;
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return 'jpeg';
  if (
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47
  ) {
    return 'png';
  }
  if (
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  if (
    header.subarray(4, 8).toString('ascii') === 'ftyp' &&
    ['avif', 'avis', 'mif1'].includes(header.subarray(8, 12).toString('ascii'))
  ) {
    return 'avif';
  }
  return null;
}

export async function transcodeImageStream(
  source: Readable,
  spec: TranscodeSpec,
): Promise<TranscodeArtifact> {
  let seenBytes = 0;
  let inspectedHeader = false;
  const headerChunks: Buffer[] = [];

  const guard = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      seenBytes += chunk.length;
      if (seenBytes > spec.maxInputBytes) {
        cb(new Error(`Input exceeds byte cap of ${spec.maxInputBytes}`));
        return;
      }
      if (!inspectedHeader) {
        headerChunks.push(chunk);
        const prefix = Buffer.concat(headerChunks);
        if (prefix.length < 12) {
          cb();
          return;
        }
        inspectedHeader = true;
        headerChunks.length = 0;
        if (detectImageMagic(prefix) === null) {
          cb(new Error('Unsupported or spoofed image magic signature'));
          return;
        }
        cb(null, prefix);
        return;
      }
      cb(null, chunk);
    },
    flush(cb) {
      if (!inspectedHeader) {
        cb(new Error('Truncated image stream (< 12 bytes)'));
        return;
      }
      cb();
    },
  });

  const transformer = sharp({
    limitInputPixels: spec.maxInputPixels,
    failOn: 'error',
    sequentialRead: true,
  })
    .rotate()
    .resize({ width: spec.targetWidth, withoutEnlargement: true })
    .toColorspace('srgb')
    .toFormat(spec.outputFormat, { quality: spec.quality, effort: 4 });

  const chunks: Buffer[] = [];
  const sink = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      chunks.push(chunk);
      cb();
    },
  });

  await pipeline(source, guard, transformer, sink);
  if (!inspectedHeader) {
    throw new Error('Truncated image payload (< 12 bytes)');
  }

  const outBytes = Buffer.concat(chunks);
  const meta = await sharp(outBytes).metadata();
  const sha256 = createHash('sha256').update(outBytes).digest('hex');

  return {
    format: spec.outputFormat,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    bytes: outBytes,
    sha256,
  };
}
```

## Image Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Image modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Image architectural gates (`magicByteAndPixelCapGuard`, `sharpCacheAndConcurrencyBounds`, `streamingRotateAndColorSpace`, `noUnboundedSharpCacheHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/image/scripts/check-image.mjs --json
```

*(If this skill was loaded from `.cursor/skills/image`, `.claude/skills/image`, `.windsurf/skills/image`, or `skills/image`, replace `.agents/skills/image` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`sharpMediaConfigReady`, `targetFilesFound`, `magicByteAndPixelCapGuard`, `sharpCacheAndConcurrencyBounds`, `streamingRotateAndColorSpace`, `noUnboundedSharpCacheHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `sharpMediaConfigReady`, `targetFilesFound`, `magicByteAndPixelCapGuard`, `sharpCacheAndConcurrencyBounds`, `streamingRotateAndColorSpace`, or `noUnboundedSharpCacheHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Image manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/image/scripts/check-image.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect media ingestion routes, decode pixel/byte limits, codec output targets, and container memory quotas before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/image/scripts/check-image.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
