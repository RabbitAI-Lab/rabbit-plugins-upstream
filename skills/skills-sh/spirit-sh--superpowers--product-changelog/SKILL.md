---
name: product-changelog
description: "Write product changelogs and release notes that users read. Covers categories, user-facing language, visuals and distribution. Use for: release notes, changelogs, product updates, feature announcements, versioning. Triggers: changelog, release notes, product update, version notes, what's new, feature announcement, product changelog, update log, release announcement, version release, product release, ship notes"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Product Changelog

Write user-facing changelogs and make visuals with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Describe what the user can do now, not what the team built. Show the benefit. Use present tense.
2. Start entries with "You can now...", "Reports now..." or "Fixed an issue where...". Wrong: "Refactored the ReportExporter class to support pagination", "Fixed bug in CSV serialization (PR #4521)". Correct: "Reports now load 3x faster when filtering large datasets".
3. DO NOT use the category "Updated". Select "Improved" or "Fixed".
4. DO NOT write "various bug fixes" or "Bug fixes and improvements". List each fix or omit it.
5. DO NOT include PR numbers, ticket IDs or branch names.
6. Omit changes users do not notice: dependency bumps, internal refactors.
7. DO NOT paste a commit log. One entry can cover many commits.
8. Put a date on every entry.
9. Show breaking changes in a prominent warning with a timeline and migration steps.
10. Group related changes. Put the largest or most requested change first.
11. Link documentation for complex features. Credit requests ("By popular request:").

## Procedure

1. Log in: `belt login`
2. Sort each change into a category (see Reference).
3. Write each entry in order: category label, user-facing title, what the user can do now, how, what changed, visual.
4. Add the entries under a dated heading on the changelog page.
5. For breaking changes, use the breaking-change template.
6. Make visuals for changes that need them (see Visuals table):
   ```bash
   # Screenshot of the running app (agent browser)
   belt app run infsh/agent-browser --input '{"url": "https://your-app.com/new-feature"}'
   # Before/after comparison
   belt app run infsh/stitch-images --input '{"image1": "before.png", "image2": "after.png", "orientation": "horizontal"}'
   # Callout on a screenshot
   belt app run bytedance/seedream-5-5 --input '{"prompt": "red circle around the export button, upper right", "images": ["screenshot.png"]}'
   # Announcement banner or UI mockup
   belt app run falai/flux-dev-lora --input '{"prompt": "minimal SaaS announcement banner, blue to purple gradient, geometric shapes", "width": 1248, "height": 832}'
   ```
7. Publish to the channels in the Distribution table.

### Templates

Entry:
```markdown
### New: Bulk Export for Reports

You can now export up to 10,000 rows at once from any report view.
Select your rows, click Export, and choose CSV or Excel format.

Previously limited to 500 rows per export.

![Bulk export button in the reports toolbar](screenshot.png)
```

Changelog page:
```markdown
# Changelog

## February 8, 2026

### New
- **Bulk Export for Reports** - Export up to 10,000 rows at once. [Learn more](link)
- **Dark Mode** - Toggle dark mode from Settings > Appearance.

### Improved
- **Dashboard Loading** - Dashboards now load 3x faster on large datasets.
- **Search** - Search results now include archived items.

### Fixed
- Fixed an issue where exported CSV files had missing column headers.
- Fixed a bug where the date picker showed incorrect timezone.

```

Breaking change:
```markdown
### Breaking: API v2 Endpoints Deprecated

**What changed:** API v1 endpoints will stop working on March 15, 2026.

**What you need to do:**
1. Move API calls to v2 endpoints ([migration guide](link))
2. Use Bearer tokens instead of API keys
3. Test your integration before March 15

**Timeline:** now: v2 available, v1 works. March 1: v1 warns. March 15: v1 stops.

Need help? Contact support@company.com.
```

Social post:
```
New in [Product]: [Feature Name]

[1-2 sentence description of what you can now do]

[Screenshot or demo video]

Try it now: [link]
```

## Reference

### Categories

| Category | Color | Icon | Meaning |
|---|---|---|---|
| New | Green | sparkles or "new" | Users could not do this before |
| Improved | Blue | bolt or wrench | Existing feature is better/faster/easier |
| Fixed | Yellow/orange | bug or hammer | Broken behavior now works |
| Removed | Red | trash or warning | Deprecated or removed feature |
| Security | Purple | lock | Security patch |

### Versions

SemVer `MAJOR.MINOR.PATCH` (example 3.2.1):

| Part | Increment for | Example |
|---|---|---|
| MAJOR | Breaking change, major redesign | 2.0.0 -> 3.0.0 |
| MINOR | Backward-compatible feature | 3.1.0 -> 3.2.0 |
| PATCH | Bug fix, small improvement | 3.2.0 -> 3.2.1 |

Date-based: `2026-02-08`, `2026.02.08` or `February 8, 2026`. Use it for SaaS with continuous deployment.

### Visuals

| Change | Visual |
|---|---|
| New UI feature | Screenshot |
| UI redesign | Before/after comparison |
| New workflow | Step screenshots or short video |
| Performance gain | Chart |
| Complex feature | Animated GIF or video demo |

### Distribution

| Channel | Format | When |
|---|---|---|
| Changelog page | All entries, full detail | Every release |
| In-app notification | 1-2 line summary | New features, breaking changes |
| Email | Selected highlights, visuals | Major releases, monthly or quarterly |
| Blog post | Deep dive with context | Large launches |
| Social media | One feature | Notable features |
| Slack/Discord | Short note | If a community exists |

### Frequency

- SaaS, continuous deploy: weekly batch. Major feature: per launch, with blog post.
- Versioned software: per version (semver).
- API: per version plus deprecation notices, with migration guides.
- Mobile app: per store release; match the store "What's New".

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`
