---
name: react
description: "Production React 19 component engineering using concurrent transitions, deferred filter values, discriminated reducer state, abort-safe data effects, ref-as-prop composition, and accessible live regions. Includes bundled read-only workspace baseline inspector (`node .agents/skills/react/scripts/check-react.mjs --json`)."
license: MIT
metadata:
  category: "Frontend Frameworks"
  version: "2.4.4"
---

# React

Production React 19 component engineering using concurrent transitions, deferred filter values, discriminated reducer state, abort-safe data effects, ref-as-prop composition, and accessible live regions.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-react.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/react/scripts/check-react.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/react/scripts/check-react.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/react`, `~/.claude/skills/react`, `.cursor/skills/react/scripts/check-react.mjs`, or `.claude/skills/react/scripts/check-react.mjs`, execute `node "<skill-folder-path>/scripts/check-react.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/react/scripts/check-react.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building responsive React 19 filterable lists and dashboards with `useTransition` and `useDeferredValue`
- Modeling complex multi-field component state transitions via typed `useReducer` discriminated actions
- Eliminating stale fetch race conditions and memory leaks with `AbortController` effect cleanup
- Composing accessible React components with `useId`, native ref props, and ARIA live status feedback

## Architecture & Implementation Rules

### 1. Concurrent Rendering Discipline & Pure State Modeling
- Keep render paths strictly pure and derive filtered, sorted, or aggregated views inline or through `useDeferredValue` rather than mirroring props into redundant `useState` synchronized via `useEffect`.
- Wrap non-urgent UI updates such as facet filtering and tab transitions in `startTransition` so text inputs stay immediately responsive under heavy subtree reconciliation.
- Model multi-step interactive flows with a discriminated union reducer (`useReducer`) so impossible combinations like simultaneous `loading` and `error` banners are unrepresentable.

### 2. Abort-Safe Effects, Error Boundaries & Accessible Semantics
- Bind every asynchronous fetch or subscription inside `useEffect` to an `AbortController` and abort in the cleanup callback so out-of-order responses never overwrite newer UI state.
- Generate deterministic label-to-control bindings with `useId()` and expose pending concurrent updates through `aria-busy` and polite `aria-live` status regions.
- Isolate recoverable widget subtrees inside dedicated error boundaries paired with `<Suspense>` fallbacks so localized data failures never blank the full application shell.

### 3. Reference Pattern (`src/components/CatalogFilterBar.tsx`)

```tsx
import { useDeferredValue, useEffect, useId, useReducer, useTransition, type Ref } from "react";

export interface CatalogItem {
  readonly id: string;
  readonly sku: string;
  readonly title: string;
}

type FilterState =
  | { readonly status: "idle" | "loading" | "ready"; readonly items: readonly CatalogItem[] }
  | { readonly status: "error"; readonly items: readonly CatalogItem[]; readonly message: string };

type FilterAction =
  | { readonly type: "FETCH_START" }
  | { readonly type: "FETCH_SUCCESS"; readonly items: readonly CatalogItem[] }
  | { readonly type: "FETCH_ERROR"; readonly message: string };

function filterReducer(state: FilterState, action: FilterAction): FilterState {
  switch (action.type) {
    case "FETCH_START":
      return { status: "loading", items: state.items };
    case "FETCH_SUCCESS":
      return { status: "ready", items: action.items };
    case "FETCH_ERROR":
      return { status: "error", items: state.items, message: action.message };
  }
}

export interface CatalogFilterBarProps {
  readonly query: string;
  readonly onQueryChange: (next: string) => void;
  readonly inputRef?: Ref<HTMLInputElement>;
}

export function CatalogFilterBar({ query, onQueryChange, inputRef }: CatalogFilterBarProps) {
  const inputId = useId();
  const [isPending, startTransition] = useTransition();
  const deferredQuery = useDeferredValue(query);
  const [state, dispatch] = useReducer(filterReducer, { status: "idle", items: [] });

  useEffect(() => {
    const controller = new AbortController();
    dispatch({ type: "FETCH_START" });
    fetch(`/api/catalog?q=${encodeURIComponent(deferredQuery)}`, { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<CatalogItem[]>) : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((items) => dispatch({ type: "FETCH_SUCCESS", items }))
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          dispatch({ type: "FETCH_ERROR", message: err instanceof Error ? err.message : "Catalog request failed" });
        }
      });
    return () => controller.abort();
  }, [deferredQuery]);

  return (
    <section aria-busy={isPending || state.status === "loading"}>
      <label htmlFor={inputId}>Filter catalog</label>
      <input
        id={inputId}
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => startTransition(() => onQueryChange(event.target.value))}
      />
      <p role="status" aria-live="polite">
        {state.status === "error" ? state.message : `${state.items.length} matching items`}
      </p>
    </section>
  );
}
```

## React Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing React modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.tsx, *.ts` files, and React architectural gates (`concurrentHooksAndReducerState`, `abortControllerEffectCleanup`, `accessibleUseIdAndAriaLiveStatus`, `noUntypedAnyPropsOrMissingEffectCleanupHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/react/scripts/check-react.mjs --json
```

*(If this skill was loaded from `.cursor/skills/react`, `.claude/skills/react`, `.windsurf/skills/react`, or `skills/react`, replace `.agents/skills/react` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`react19TsConfigReady`, `targetFilesFound`, `concurrentHooksAndReducerState`, `abortControllerEffectCleanup`, `accessibleUseIdAndAriaLiveStatus`, `noUntypedAnyPropsOrMissingEffectCleanupHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `react19TsConfigReady`, `targetFilesFound`, `concurrentHooksAndReducerState`, `abortControllerEffectCleanup`, `accessibleUseIdAndAriaLiveStatus`, or `noUntypedAnyPropsOrMissingEffectCleanupHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved React manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/react/scripts/check-react.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect component state ownership, render purity, concurrent transition boundaries, and effect teardown hooks before editing React trees.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/react/scripts/check-react.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
