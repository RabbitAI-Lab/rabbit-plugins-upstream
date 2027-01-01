# Markdown — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `remark-rehype` enforces `allowDangerousHtml: false` across every user-facing Markdown compilation path.
- [ ] `rehype-sanitize` explicitly constrains `href` and `src` protocols to `https`/`http` and strips inline event handlers.
- [ ] Input size caps (`MAX_MARKDOWN_BYTES`) reject oversized payloads before AST tokenization starts.
- [ ] Heading slug generation uses a per-document collision map so duplicate headings never share identical `id` attributes.
- [ ] Fenced code blocks declare explicit language tags and markdownlint rules pass with zero warnings in CI.

## 2. Runtime & Reliability Verification

- [ ] XSS corpus vectors (`<script>`, `<img onerror>`, `javascript:` links, HTML entities inside autolinks) render inert without executable markup.
- [ ] TOC extraction ignores `#` lines inside fenced code blocks and matches every generated heading `id` anchor 1-to-1.
- [ ] Documents with mixed CRLF/LF endings and repeated section headings produce byte-identical HTML across repeated renders.
