# Obsidian — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Frontmatter properties use valid YAML types (`aliases`, `tags`, `cssclasses`, ISO `created`/`reviewed` dates) with zero `#` prefixes inside YAML tag arrays.
- [ ] Every architectural or runbook note links upward to at least one Map of Content (`up: "[[MOC - ...]]"`) to eliminate orphans.
- [ ] Note filenames avoid cross-platform forbidden characters (`: ? * " < > | / \`) for clean Git and Obsidian Sync portability.
- [ ] Dataview blocks scope explicitly via `FROM` tags/folders and cap result rows with `LIMIT` to protect vault render latency.
- [ ] `.gitignore` excludes `.obsidian/workspace.json` and transient plugin cache files so sync merges never conflict.

## 2. Runtime & Reliability Verification

- [ ] Obsidian Properties view parses every frontmatter field with zero type-mismatch warnings across the template and active notes.
- [ ] Vault link audit reports zero unresolved `[[wikilinks]]` and valid `^block-id` anchor targets.
- [ ] Dataview table renders expected linked ADRs and runbooks sorted by `reviewed` date with zero syntax errors.
