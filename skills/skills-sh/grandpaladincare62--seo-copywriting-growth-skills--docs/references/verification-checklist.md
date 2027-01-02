# Docs — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Frontmatter includes valid `title`, `canonical_slug`, `diataxis_type`, `owner_team`, and ISO `last_reviewed` fields.
- [ ] Document adheres strictly to a single Diataxis type without mixing reference dumps into beginner tutorials.
- [ ] All prerequisites, environment variables, and minimum runtime versions are tabulated prior to procedural steps.
- [ ] All example commands use explicit environment-variable placeholders (`$WEBHOOK_BASE_URL`, `$WEBHOOK_ADMIN_TOKEN`) rather than hardcoded hosts or live secrets.
- [ ] Every relative Markdown link and section anchor resolves cleanly against existing repository files.

## 2. Runtime & Reliability Verification

- [ ] Docs CI build (`docusaurus`/`vitepress`/`mkdocs`) succeeds with zero broken-link or frontmatter schema errors.
- [ ] Every verification command in the guide executes cleanly against a staging or local sandbox and matches documented output.
- [ ] Moved or renamed canonical slugs have explicit `301` redirect entries verified by automated route tests.
