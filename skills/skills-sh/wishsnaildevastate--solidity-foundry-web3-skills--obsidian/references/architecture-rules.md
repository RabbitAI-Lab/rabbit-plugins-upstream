# Obsidian — Detailed Architecture Guide (Markdown / Obsidian Properties YAML, Wikilinks, Callouts & Dataview Contracts)

## 1. Strict Properties YAML, Flat Taxonomy & Disambiguated Wikilinks

- Standardize note metadata inside Obsidian Properties YAML (`id`, `aliases`, `tags`, `status`, `up`, `created`, `reviewed`) using strict ISO-8601 dates (`YYYY-MM-DD`) and lowercase kebab-case tags without leading `#` inside YAML arrays.
- Keep folder depth shallow (e.g., `inbox/`, `notes/`, `mocs/`, `templates/`, `assets/`) and express domain hierarchy through `up: "[[MOC - Topic]]"` wikilinks so notes can belong to multiple topics without duplication.
- Write atomic notes that capture a single decision, concept, or runbook invariant, linking outward via explicit `[[Note Title#Section|Display Label]]` or `^block-id` anchors rather than ambiguous unaliased dumps.
- Use Obsidian native callout syntax (`> [!abstract]`, `> [!warning]`, `> [!decision]`) to highlight executive summaries and constraints without breaking plain CommonMark portability.
- Avoid OS-hostile filename characters (`:`, `?`, `*`, `"`, `<`, `>`, `|`, `/`, `\`) so vaults synchronize cleanly across Windows, macOS, Linux, and mobile filesystems.
- Maintain a single canonical tag vocabulary (e.g., `type/adr`, `area/platform`, `status/accepted`) documented in a vault schema note so Dataview queries never miss mistyped plural tags.
- Store binary attachments in a predictable `assets/` folder using relative Markdown or wikilink paths and prune unreferenced assets periodically to keep Git history lean.

## 2. Deterministic Dataview Queries, Canvas Hygiene & Git Sync Safety

- Keep Dataview queries scoped to explicit folders or tags (`FROM "notes" AND #type/adr`) and avoid unscoped vault-wide scans that degrade startup responsiveness on 5,000+ note vaults.
- Prefer frontmatter properties over ad-hoc inline `key:: value` fields for sortable metadata (`status`, `created`, `reviewed`), reserving inline fields strictly for contextual annotations inside prose.
- Exclude volatile client state (`.obsidian/workspace.json`, `.obsidian/workspace-mobile.json`, plugin caches) from version control while committing shared `.obsidian/app.json` and CSS snippets intentionally.
- Run automated vault linting checks verifying zero broken `[[wikilinks]]`, zero missing required frontmatter keys on `notes/`, and zero orphan notes unlinked from any MOC.
- Use Templater prompts or deterministic scripts to populate `created` timestamps and unique IDs at creation time instead of relying on mutable filesystem `mtime` attributes that shift across Git checkouts.
- Render Mermaid diagrams and tilde-fenced query blocks cleanly without nesting conflicting fence delimiters inside template files.
- Pin community plugin versions and audit third-party plugin network permissions before enabling them inside vaults containing sensitive operational or architectural records.
