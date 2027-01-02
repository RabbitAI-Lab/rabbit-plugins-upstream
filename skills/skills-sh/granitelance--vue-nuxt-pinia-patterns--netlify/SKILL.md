---
name: netlify
description: "Production Netlify deployment configuration via version-controlled `netlify.toml`, context-specific build settings, Edge Function routing, immutable asset headers, and explicit SPA/API redirect precedence. Includes bundled read-only workspace baseline inspector (`node .agents/skills/netlify/scripts/check-netlify.mjs --json`)."
license: MIT
metadata:
  category: "Frontend Hosting & Platforms"
  version: "2.4.1"
---

# Netlify

Production Netlify deployment configuration via version-controlled `netlify.toml`, context-specific build settings, Edge Function routing, immutable asset headers, and explicit SPA/API redirect precedence.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add GraniteLance/vue-nuxt-pinia-patterns@netlify -y && node .agents/skills/netlify/scripts/check-netlify.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/netlify/scripts/check-netlify.mjs --json` (or `node .cursor/skills/netlify/scripts/check-netlify.mjs --json` / `node .claude/skills/netlify/scripts/check-netlify.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/netlify/scripts/check-netlify.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring declarative `netlify.toml` configurations with `[build]`, `[context.production]`, and `[context.deploy-preview]`
- Configuring Netlify Edge Functions (`[[edge_functions]]`), serverless bundlers (`esbuild`), and API proxy redirects
- Enforcing strict CSP, HSTS, immutable hashed-asset caching, and preview `X-Robots-Tag: noindex` headers
- Testing redirects, functions, and environment scopes locally with `netlify dev` before deploy promotion

## Architecture & Implementation Rules

### 1. Declarative `netlify.toml` Contexts & Redirect Precedence
- Keep build commands, publish directories, Node versions, redirects, and headers version-controlled inside `netlify.toml` instead of ad-hoc dashboard settings that drift across branches.
- Separate `[context.production]`, `[context.deploy-preview]`, and `[context.branch-deploy]` variables explicitly, and attach `X-Robots-Tag: noindex, nofollow` to non-production contexts.
- Order specific API proxy rules (`status = 200`, `force = true`) above catch-all SPA fallback rewrites (`from = "/*"`) so missing API paths never silently serve `index.html`.

### 2. Edge Caching, Security Headers & Atomic Deploy Verification
- Apply `Cache-Control: public, max-age=31536000, immutable` strictly to content-hashed `/assets/*` bundles while keeping HTML entry documents at `public, max-age=0, must-revalidate`.
- Ship hardened `[[headers]]` blocks (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) globally across all routes.
- Keep Edge Functions lightweight and latency-sensitive (geolocation routing, auth cookie checks, A/B bucketing) while delegating heavy compute or database pools to backend services.

### 3. Reference Pattern (`netlify.toml`)

```toml
[build]
  command = "npm run build"
  publish = "dist"
  functions = "netlify/functions"

[build.environment]
  NODE_VERSION = "22"
  NPM_FLAGS = "--prefer-offline --no-audit"

[functions]
  node_bundler = "esbuild"
  included_files = ["config/public-schemas/*.json"]

[context.production.environment]
  APP_ENV = "production"
  API_BASE_PATH = "/api/v1"

[context.deploy-preview.environment]
  APP_ENV = "preview"
  API_BASE_PATH = "/api/v1-preview"

[[edge_functions]]
  path = "/api/*"
  function = "request-guard"

[[redirects]]
  from = "/api/v1/*"
  to = "/.netlify/functions/api-gateway/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/*"
  [headers.values]
    Strict-Transport-Security = "max-age=63072000; includeSubDomains; preload"
    X-Content-Type-Options = "nosniff"
    X-Frame-Options = "DENY"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*.html"
  [headers.values]
    Cache-Control = "public, max-age=0, must-revalidate" 
```

## Netlify Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Netlify modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `netlify.toml`, `package.json`, target `*.toml` files, and Netlify architectural gates (`pinnedNodeAndContextEnvironments`, `apiRedirectPrecedenceBeforeSpaFallback`, `securityHeadersAndImmutableAssetCache`, `noImmutableCacheOnHtmlDocumentsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/netlify/scripts/check-netlify.mjs --json
```

*(If this skill was loaded from `.cursor/skills/netlify`, `.claude/skills/netlify`, `.windsurf/skills/netlify`, or `skills/netlify`, replace `.agents/skills/netlify` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`netlifyTomlConfigReady`, `targetFilesFound`, `pinnedNodeAndContextEnvironments`, `apiRedirectPrecedenceBeforeSpaFallback`, `securityHeadersAndImmutableAssetCache`, `noImmutableCacheOnHtmlDocumentsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `netlifyTomlConfigReady`, `targetFilesFound`, `pinnedNodeAndContextEnvironments`, `apiRedirectPrecedenceBeforeSpaFallback`, `securityHeadersAndImmutableAssetCache`, or `noImmutableCacheOnHtmlDocumentsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Netlify manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/netlify/scripts/check-netlify.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit `netlify.toml` context environments, redirect rule ordering, Edge Function paths, and cache header scopes before publishing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/netlify/scripts/check-netlify.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
