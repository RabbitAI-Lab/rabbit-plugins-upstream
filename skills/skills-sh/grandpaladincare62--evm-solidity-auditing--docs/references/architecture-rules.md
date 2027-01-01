# Docs — Detailed Architecture Guide (Markdown / Diataxis Architecture, Frontmatter Contracts & Docs-as-Code Gates)

## 1. Diataxis Content Separation & Machine-Validated Metadata

- Classify every documentation page into exactly one Diataxis quadrant (`tutorial`, `how-to`, `reference`, or `explanation`) via YAML frontmatter so procedural recipes never drown in architectural essays.
- Require explicit frontmatter ownership fields (`title`, `diataxis_type`, `owner_team`, `last_reviewed`, `canonical_slug`, `sidebar_position`) validated by CI schema checks on every pull request.
- State exact version constraints, required permissions, and preconditions in a dedicated `## Prerequisites` section before the first shell or API command.
- Keep reference documentation strictly factual and structurally consistent — listing request parameters, status codes, defaults, and failure-mode tables without editorial commentary.
- Set automated freshness reminders (`last_reviewed` > 90 days for active operational runbooks) that open review issues rather than letting stale procedures silently mislead engineers.
- Prefer explicit environment-variable placeholders (`$API_BASE_URL`, `$API_TOKEN`) rather than hardcoded hosts or credentials so copy-pasted commands never leak real credentials or internal hostnames.
- Maintain a single authoritative source per concept and link to it via relative paths instead of duplicating configuration matrices across multiple guides.

## 2. Docs-as-Code Drift Prevention, Runnable Snippets & Link Integrity

- Run automated link checkers (`lychee` or equivalent workspace resolver) in CI to fail builds on broken relative links, missing anchor fragments, or orphan images.
- Generate API endpoint tables, CLI flag references, and environment-variable glossaries directly from typed source schemas (OpenAPI 3.1, Zod, or CLI `--help` output) rather than hand-transcribing them.
- Pair every multi-step guide with a deterministic `## Verification` step specifying the exact command and expected output proving the procedure succeeded.
- Include a concrete `## Failure Modes & Recovery` table mapping observed HTTP/CLI error codes to root causes and immediate operator remediation steps.
- Extract and smoke-test documentation code snippets inside CI sandboxes (or compile-check typed examples) whenever SDK major/minor versions bump.
- Publish permanent `301` redirect maps whenever a page slug moves so bookmarked external references and search engine indexes never land on `404` pages.
- Constrain top-level sidebar depth to three hierarchy levels so developers locate any endpoint or guide in three clicks or fewer.
