---
name: seo-kit
description: "Production technical SEO engineering kit generating XSS-safe Schema.org JSON-LD graphs, normalized canonical URLs stripped of tracking params, reciprocal `hreflang` links, and 50k-capped sitemap shards. Includes bundled read-only workspace baseline inspector (`node .agents/skills/seo-kit/scripts/check-seo-kit.mjs --json`)."
license: MIT
metadata:
  category: "Technical SEO & Structured Data"
  version: "2.4.1"
---

# SEO Kit

Production technical SEO engineering kit generating XSS-safe Schema.org JSON-LD graphs, normalized canonical URLs stripped of tracking params, reciprocal `hreflang` links, and 50k-capped sitemap shards.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add CricketPrize/technical-seo-growth-kit@seo-kit -y && node .agents/skills/seo-kit/scripts/check-seo-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/seo-kit/scripts/check-seo-kit.mjs --json` (or `node .cursor/skills/seo-kit/scripts/check-seo-kit.mjs --json` / `node .claude/skills/seo-kit/scripts/check-seo-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/seo-kit/scripts/check-seo-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building deterministic Schema.org `@graph` JSON-LD serializers with `<` escaping to prevent script-tag breakouts
- Normalizing canonical `<link rel='canonical'>` URLs by stripping UTM/click-ID parameters and enforcing HTTPS host rules
- Generating reciprocal multi-locale `hreflang` alternate link sets including `x-default` fallback entries
- Partitioning large catalog XML sitemaps into strict 50,000-URL shards with `<lastmod>` ISO timestamps

## Architecture & Implementation Rules

### 1. Canonical URL Hygiene & XSS-Safe JSON-LD Serialization
- Normalize every canonical URL to lowercase scheme/host, remove fragments, strip marketing tracking query parameters (`utm_*`, `gclid`, `fbclid`), and sort allowlisted semantic query keys deterministically.
- Escape `<`, `>`, and `&` as Unicode sequences (`\u003c`, `\u003e`, `\u0026`) whenever embedding `JSON.stringify(...)` JSON-LD inside HTML `<script type='application/ld+json'>` tags to eliminate XSS breakouts.
- Model multi-entity page metadata inside a single Schema.org `@context` `@graph` linked by stable `@id` URIs (`WebSite`, `WebPage`, `BreadcrumbList`, `SoftwareApplication` / `Article`).

### 2. Reciprocal Hreflang Maps & 50,000-URL Sitemap Sharding
- Emit bidirectional `hreflang` alternate sets pairing valid BCP-47 locale tags (`en`, `de`, `ja`) with a mandatory `x-default` fallback pointing to the default international landing URL.
- Partition XML sitemaps strictly at or below the protocol ceiling (`50_000` URLs and `50 MiB` uncompressed per file) behind a root `<sitemapindex>` listing only HTTP `200` canonical indexable URLs.
- Populate `<lastmod>` strictly from genuine content modification timestamps rather than synthetic build-time `new Date()` values that destroy crawl-budget trust.

### 3. Reference Pattern (`src/seo/metadataGraphBuilder.ts`)

```typescript
export interface AlternateLocale {
  readonly hreflang: string;
  readonly href: string;
}

export interface PageSeoInput {
  readonly rawUrl: string;
  readonly schemaContext: string;
  readonly title: string;
  readonly description: string;
  readonly publishedIso: string;
  readonly modifiedIso: string;
  readonly locales: readonly AlternateLocale[];
}

const TRACKING_PARAMS = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"]);
const SITEMAP_MAX_URLS = 50_000;

export function normalizeCanonicalUrl(rawUrl: string): string {
  const url = new URL(rawUrl);
  url.protocol = "https:";
  url.hostname = url.hostname.toLowerCase();
  url.hash = "";
  for (const key of Array.from(url.searchParams.keys())) {
    if (TRACKING_PARAMS.has(key.toLowerCase())) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) url.pathname = url.pathname.slice(0, -1);
  return url.toString();
}

export function serializeSafeJsonLd(graphPayload: Record<string, unknown>): string {
  return JSON.stringify(graphPayload).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026");
}

export function buildPageSeoArtifact(input: PageSeoInput) {
  const canonical = normalizeCanonicalUrl(input.rawUrl);
  const origin = new URL(canonical).origin;
  const hreflangLinks = input.locales.map((loc) => ({
    rel: "alternate", hreflang: loc.hreflang, href: normalizeCanonicalUrl(loc.href),
  }));
  if (!hreflangLinks.some((link) => link.hreflang === "x-default")) {
    hreflangLinks.push({ rel: "alternate", hreflang: "x-default", href: canonical });
  }
  const jsonLd = serializeSafeJsonLd({
    "@context": input.schemaContext,
    "@graph": [
      { "@type": "WebSite", "@id": `${origin}/#website`, url: origin },
      {
        "@type": "WebPage", "@id": `${canonical}#webpage`, url: canonical, name: input.title,
        description: input.description, datePublished: input.publishedIso,
        dateModified: input.modifiedIso, isPartOf: { "@id": `${origin}/#website` },
      },
    ],
  });
  return { canonical, hreflangLinks, jsonLd };
}

export function shardSitemapUrls<T>(entries: readonly T[]): T[][] {
  const shards: T[][] = [];
  for (let i = 0; i < entries.length; i += SITEMAP_MAX_URLS) shards.push(entries.slice(i, i + SITEMAP_MAX_URLS));
  return shards;
}
```

## SEO Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing SEO Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.tsx` files, and SEO Kit architectural gates (`canonicalUrlNormalizerAndTrackingStrip`, `unicodeEscapedSafeJsonLdGraph`, `xDefaultHreflangAnd50kSitemapSharding`, `noUnescapedJsonStringifyInScriptTagHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/seo-kit/scripts/check-seo-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/seo-kit`, `.claude/skills/seo-kit`, `.windsurf/skills/seo-kit`, or `skills/seo-kit`, replace `.agents/skills/seo-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`seoKitTsConfigReady`, `targetFilesFound`, `canonicalUrlNormalizerAndTrackingStrip`, `unicodeEscapedSafeJsonLdGraph`, `xDefaultHreflangAnd50kSitemapSharding`, `noUnescapedJsonStringifyInScriptTagHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `seoKitTsConfigReady`, `targetFilesFound`, `canonicalUrlNormalizerAndTrackingStrip`, `unicodeEscapedSafeJsonLdGraph`, `xDefaultHreflangAnd50kSitemapSharding`, or `noUnescapedJsonStringifyInScriptTagHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved SEO Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/seo-kit/scripts/check-seo-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit canonical URL normalization rules, Schema.org `@graph` entities, reciprocal `hreflang` links, and sitemap shard ceilings before modifying metadata pipelines.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/seo-kit/scripts/check-seo-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
