# Markdown — Detailed Architecture Guide (TypeScript / unified, remark-gfm, rehype-sanitize & Deterministic AST Compilation)

## 1. AST-Only Compilation, Sanitization Allowlists & URI Protocol Guards

- Compile Markdown strictly through a typed AST pipeline (`remark-parse` -> `remark-gfm` -> `remark-rehype` -> `rehype-sanitize` -> `rehype-stringify`); never transform Markdown with ad-hoc regex replacements.
- Set `allowDangerousHtml: false` on `remark-rehype` and pair it with an explicit `rehype-sanitize` schema restricting tags, attributes, and `href`/`src` URL schemes solely to `https` and `http`.
- Reject or strip `javascript:`, `vbscript:`, and raw `data:text/html` links at the HAST layer before HTML serialization so nested reference-style link definitions cannot bypass regex filters.
- Enforce a hard UTF-8 byte ceiling (e.g., `256 KiB` for user comments, `2 MiB` for long-form guides) before invoking the parser to neutralize deeply nested bracket/table CPU spikes.
- Pin deterministic GFM extensions (`singleTilde: false` when strikethrough clashes with numeric ranges) so rendered prose does not mutate across library minor upgrades.
- Normalize incoming documents to LF (`\n`) and strip BOM (`\uFEFF`) prior to frontmatter extraction so byte hashes and diff snapshots remain OS-independent.
- Compile external links with `rel="noopener noreferrer nofollow"` on untrusted UGC surfaces while keeping same-origin documentation anchors clean and crawlable.

## 2. Deterministic Heading Anchors, TOC Extraction & Round-Trip Hygiene

- Generate heading `id` slugs deterministically via ASCII-normalized lowercase kebab-case with an in-memory collision counter (`heading`, `heading-1`, `heading-2`) scoped per document render.
- Extract Table-of-Contents outlines directly from HAST heading nodes (`h2`-`h4`) during the same AST pass rather than regex-scanning raw Markdown text that may include headings inside code blocks.
- Require fenced code blocks to declare explicit language identifiers (`ts`, `python`, `bash`, `json`) and verify every relative document link resolves to an existing workspace target in CI.
- Separate document metadata into validated YAML frontmatter parsed independently from body prose so serialization changes never silently drop metadata fields.
- Cache compiled HTML + TOC artifacts keyed by SHA-256 of `(normalizedSource, sanitizerSchemaVersion)` so documentation rebuilds skip unchanged pages without stale sanitizer rules.
- Test edge-case CommonMark constructs (nested blockquotes, indented lists, escaped pipes inside GFM tables, and duplicate heading titles) in golden snapshot unit suites.
- Emit structured warnings for skipped heading levels (e.g., `h2` jumping directly to `h4`) to preserve screen-reader landmark navigation and clean outline hierarchy.
