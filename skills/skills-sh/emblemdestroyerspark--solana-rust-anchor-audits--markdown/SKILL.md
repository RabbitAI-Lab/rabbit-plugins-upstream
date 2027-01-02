---
name: markdown
description: "Production Markdown parsing and rendering architecture enforcing CommonMark/GFM AST compilation, strict HTML sanitization with protocol allowlists, deterministic heading anchors, and bounded input caps. Includes bundled read-only workspace baseline inspector (`node .agents/skills/markdown/scripts/check-markdown.mjs --json`)."
license: MIT
metadata:
  category: "Docs And Knowledge Workspaces"
  version: "2.4.1"
---

# Markdown

Production Markdown parsing and rendering architecture enforcing CommonMark/GFM AST compilation, strict HTML sanitization with protocol allowlists, deterministic heading anchors, and bounded input caps.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add EmblemDestroyerSpark/solana-rust-anchor-audits@markdown -y && node .agents/skills/markdown/scripts/check-markdown.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/markdown/scripts/check-markdown.mjs --json` (or `node .cursor/skills/markdown/scripts/check-markdown.mjs --json` / `node .claude/skills/markdown/scripts/check-markdown.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/markdown/scripts/check-markdown.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building unified/remark/rehype pipelines that compile user-authored CommonMark and GFM into safe HTML
- Eliminating XSS vectors in Markdown renderers by disabling raw HTML passthrough and unsafe URI schemes
- Extracting deterministic table-of-contents trees and deduplicated heading slug anchors during AST traversal
- Enforcing byte-size ceilings and parser depth budgets to prevent ReDoS or quadratic table backtracking
- Normalizing CRLF line endings, YAML frontmatter boundaries, and relative asset links in static build pipelines
- Validating Markdownlint style contracts and broken internal anchor checks inside pull-request CI gates

## Architecture & Implementation Rules

### 1. AST-Only Compilation, Sanitization Allowlists & URI Protocol Guards
- Compile Markdown strictly through a typed AST pipeline (`remark-parse` -> `remark-gfm` -> `remark-rehype` -> `rehype-sanitize` -> `rehype-stringify`); never transform Markdown with ad-hoc regex replacements.
- Set `allowDangerousHtml: false` on `remark-rehype` and pair it with an explicit `rehype-sanitize` schema restricting tags, attributes, and `href`/`src` URL schemes solely to `https` and `http`.
- Reject or strip `javascript:`, `vbscript:`, and raw `data:text/html` links at the HAST layer before HTML serialization so nested reference-style link definitions cannot bypass regex filters.
- Enforce a hard UTF-8 byte ceiling (e.g., `256 KiB` for user comments, `2 MiB` for long-form guides) before invoking the parser to neutralize deeply nested bracket/table CPU spikes.

### 2. Deterministic Heading Anchors, TOC Extraction & Round-Trip Hygiene
- Generate heading `id` slugs deterministically via ASCII-normalized lowercase kebab-case with an in-memory collision counter (`heading`, `heading-1`, `heading-2`) scoped per document render.
- Extract Table-of-Contents outlines directly from HAST heading nodes (`h2`-`h4`) during the same AST pass rather than regex-scanning raw Markdown text that may include headings inside code blocks.
- Require fenced code blocks to declare explicit language identifiers (`ts`, `python`, `bash`, `json`) and verify every relative document link resolves to an existing workspace target in CI.
- Separate document metadata into validated YAML frontmatter parsed independently from body prose so serialization changes never silently drop metadata fields.

### 3. Reference Pattern (`src/markdown/safeMarkdownPipeline.ts`)

```typescript
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import { toString as hastToString } from 'hast-util-to-string';
import type { Element, Root } from 'hast';

export interface TocHeading {
  readonly depth: 2 | 3 | 4;
  readonly id: string;
  readonly text: string;
}

export interface CompiledMarkdown {
  readonly html: string;
  readonly headings: readonly TocHeading[];
  readonly byteLength: number;
}

const MAX_MARKDOWN_BYTES = 512 * 1024;
const SANITIZE_SCHEMA = {
  ...defaultSchema,
  attributes: { ...defaultSchema.attributes, h2: ['id'], h3: ['id'], h4: ['id'] },
  protocols: { ...defaultSchema.protocols, href: ['https', 'http'], src: ['https'] },
};

function slugifyHeading(text: string, counts: Map<string, number>): string {
  const base = text.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-') || 'section';
  const seen = counts.get(base) ?? 0;
  counts.set(base, seen + 1);
  return seen === 0 ? base : `${base}-${seen}`;
}

export async function compileSafeMarkdown(rawInput: string): Promise<CompiledMarkdown> {
  const normalized = rawInput.replace(/\r\n?/g, '\n');
  const byteLength = Buffer.byteLength(normalized, 'utf8');
  if (byteLength > MAX_MARKDOWN_BYTES) {
    throw new RangeError(`Markdown input exceeds ${MAX_MARKDOWN_BYTES} byte limit`);
  }
  const headings: TocHeading[] = [];
  const slugCounts = new Map<string, number>();

  const collectHeadings = () => (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName === 'h2' || node.tagName === 'h3' || node.tagName === 'h4') {
        const text = hastToString(node).trim();
        const id = slugifyHeading(text, slugCounts);
        node.properties = { ...node.properties, id };
        headings.push({ depth: Number(node.tagName[1]) as 2 | 3 | 4, id, text });
      }
    });
  };

  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm, { singleTilde: false })
    .use(remarkRehype, { allowDangerousHtml: false })
    .use(collectHeadings)
    .use(rehypeSanitize, SANITIZE_SCHEMA)
    .use(rehypeStringify)
    .process(normalized);

  return { html: String(file), headings, byteLength };
}
```

## Markdown Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Markdown modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Markdown architectural gates (`byteCapAndSanitizeProtocolAllowlist`, `collisionSafeHeadingSlugger`, `remarkRehypeNoDangerousHtmlAndSanitize`, `noAllowDangerousHtmlTrueInMarkdownHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/markdown/scripts/check-markdown.mjs --json
```

*(If this skill was loaded from `.cursor/skills/markdown`, `.claude/skills/markdown`, `.windsurf/skills/markdown`, or `skills/markdown`, replace `.agents/skills/markdown` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`unifiedMarkdownPackagesReady`, `targetFilesFound`, `byteCapAndSanitizeProtocolAllowlist`, `collisionSafeHeadingSlugger`, `remarkRehypeNoDangerousHtmlAndSanitize`, `noAllowDangerousHtmlTrueInMarkdownHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `unifiedMarkdownPackagesReady`, `targetFilesFound`, `byteCapAndSanitizeProtocolAllowlist`, `collisionSafeHeadingSlugger`, `remarkRehypeNoDangerousHtmlAndSanitize`, or `noAllowDangerousHtmlTrueInMarkdownHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Markdown manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/markdown/scripts/check-markdown.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect the existing Markdown parser plugins, sanitization schema, and input size caps before modifying AST transforms.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/markdown/scripts/check-markdown.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
