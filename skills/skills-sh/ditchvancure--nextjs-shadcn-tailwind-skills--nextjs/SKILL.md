---
name: nextjs
description: "Production Next.js App Router engineering covering awaited `params`/`searchParams`, parallel server data fetching, tag-based cache revalidation, streaming `<Suspense>` boundaries, and dynamic SEO metadata. Includes bundled read-only workspace baseline inspector (`node .agents/skills/nextjs/scripts/check-nextjs.mjs --json`)."
license: MIT
metadata:
  category: "Frontend Frameworks"
  version: "2.4.4"
---

# Next.js

Production Next.js App Router engineering covering awaited `params`/`searchParams`, parallel server data fetching, tag-based cache revalidation, streaming `<Suspense>` boundaries, and dynamic SEO metadata.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-nextjs.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/nextjs/scripts/check-nextjs.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/nextjs/scripts/check-nextjs.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/nextjs`, `~/.claude/skills/nextjs`, `.cursor/skills/nextjs/scripts/check-nextjs.mjs`, or `.claude/skills/nextjs/scripts/check-nextjs.mjs`, execute `node "<skill-folder-path>/scripts/check-nextjs.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/nextjs/scripts/check-nextjs.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building Next.js App Router pages and layouts with awaited `params`/`searchParams` promises and `generateMetadata`
- Eliminating sequential request waterfalls via parallel `Promise.all` fetches and granular `<Suspense>` streaming
- Configuring deterministic cache lifetimes with `next: { revalidate, tags }` and targeted `revalidateTag` invalidation
- Keeping interactive client leaf islands small while enforcing server-only data access boundaries

## Architecture & Implementation Rules

### 1. Server-First App Router Architecture & Parallel Streaming
- Keep page shells, data loaders, and layout chrome strictly server-rendered, pushing interactive client module boundaries down to the smallest leaf widgets that truly require browser events.
- Await dynamic `params` and `searchParams` props explicitly in Next.js 15+ route handlers, pages, and `generateMetadata` functions rather than treating them as synchronous objects.
- Eliminate sequential waterfalls by kicking off independent backend requests concurrently with `Promise.all` and wrapping slow secondary sections inside dedicated `<Suspense>` boundaries.

### 2. Intentional Caching, Tag Invalidation & Metadata Integrity
- Tag every cacheable `fetch` call with domain-scoped `next: { revalidate, tags }` keys and trigger targeted invalidation via `revalidateTag()` inside authenticated mutation handlers.
- Declare explicit `generateMetadata()` exports with canonical URLs, accurate titles, and clean Open Graph fields derived from validated server data.
- Pair every route segment with tailored `loading.tsx`, `error.tsx`, and `not-found.tsx` files so partial failures degrade gracefully without leaking stack traces.

### 3. Reference Pattern (`src/app/catalog/[category]/page.tsx`)

```tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

interface CategorySummary {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
}

interface ProductCard {
  readonly sku: string;
  readonly name: string;
  readonly priceCents: number;
}

const VALID_CATEGORY_RE = /^[a-z0-9-]{2,40}$/;

async function fetchCategorySummary(category: string): Promise<CategorySummary | null> {
  const res = await fetch(`${process.env.CATALOG_API_ORIGIN}/categories/${category}`, {
    next: { revalidate: 300, tags: [`category:${category}`] },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Category summary fetch failed (${res.status})`);
  return (await res.json()) as CategorySummary;
}

async function CategoryProducts({ category, sort }: { category: string; sort: string }) {
  const endpoint = `${process.env.CATALOG_API_ORIGIN}/categories/${category}/products?sort=${encodeURIComponent(sort)}`;
  const res = await fetch(endpoint, { next: { revalidate: 60, tags: [`products:${category}`] } });
  if (!res.ok) throw new Error(`Products fetch failed (${res.status})`);
  const items = (await res.json()) as ProductCard[];
  return (
    <ul aria-label={`${category} products`}>
      {items.map((item) => (
        <li key={item.sku}>
          <span>{item.name}</span> — <strong>${(item.priceCents / 100).toFixed(2)}</strong>
        </li>
      ))}
    </ul>
  );
}

export async function generateMetadata(props: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await props.params;
  if (!VALID_CATEGORY_RE.test(category)) return { title: "Catalog" };
  const summary = await fetchCategorySummary(category);
  return summary ? { title: `${summary.name} | Catalog`, description: summary.description } : { title: "Not Found" };
}

export default async function CatalogCategoryPage(props: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ sort?: string }>;
}) {
  const [{ category }, { sort = "featured" }] = await Promise.all([props.params, props.searchParams]);
  if (!VALID_CATEGORY_RE.test(category)) notFound();
  const summary = await fetchCategorySummary(category);
  if (!summary) notFound();

  return (
    <main>
      <h1>{summary.name}</h1>
      <p>{summary.description}</p>
      <Suspense fallback={<p role="status">Loading catalog items...</p>}>
        <CategoryProducts category={category} sort={sort} />
      </Suspense>
    </main>
  );
}
```

## Next.js Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Next.js modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `next.config.ts`, `next.config.mjs`, `package.json`, target `*.tsx, *.ts` files, and Next.js architectural gates (`asyncParamsAndSearchParamsAwaited`, `taggedRevalidateCacheOptions`, `generateMetadataAndSuspenseStreaming`, `noSyncParamsAccessOrGetServerSidePropsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/nextjs/scripts/check-nextjs.mjs --json
```

*(If this skill was loaded from `.cursor/skills/nextjs`, `.claude/skills/nextjs`, `.windsurf/skills/nextjs`, or `skills/nextjs`, replace `.agents/skills/nextjs` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`nextjsAppRouterConfigReady`, `targetFilesFound`, `asyncParamsAndSearchParamsAwaited`, `taggedRevalidateCacheOptions`, `generateMetadataAndSuspenseStreaming`, `noSyncParamsAccessOrGetServerSidePropsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `nextjsAppRouterConfigReady`, `targetFilesFound`, `asyncParamsAndSearchParamsAwaited`, `taggedRevalidateCacheOptions`, `generateMetadataAndSuspenseStreaming`, or `noSyncParamsAccessOrGetServerSidePropsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Next.js manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/nextjs/scripts/check-nextjs.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect App Router segment hierarchy, awaited `params`/`searchParams` contracts, cache tag keys, and `<Suspense>` streaming splits before modifying routes.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/nextjs/scripts/check-nextjs.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
