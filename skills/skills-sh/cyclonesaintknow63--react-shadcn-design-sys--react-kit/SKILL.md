---
name: react-kit
description: "Production React 19 component kit implementing tear-free `useSyncExternalStore` subscriptions, `useDeferredValue` filtering, `aria-activedescendant` keyboard navigation, and accessible focus recovery. Includes bundled read-only workspace baseline inspector (`node .agents/skills/react-kit/scripts/check-react-kit.mjs --json`)."
license: MIT
metadata:
  category: "Frontend Component Architecture"
  version: "2.4.4"
---

# React Kit

Production React 19 component kit implementing tear-free `useSyncExternalStore` subscriptions, `useDeferredValue` filtering, `aria-activedescendant` keyboard navigation, and accessible focus recovery.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-react-kit.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/react-kit/scripts/check-react-kit.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/react-kit/scripts/check-react-kit.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/react-kit`, `~/.claude/skills/react-kit`, `.cursor/skills/react-kit/scripts/check-react-kit.mjs`, or `.claude/skills/react-kit/scripts/check-react-kit.mjs`, execute `node "<skill-folder-path>/scripts/check-react-kit.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/react-kit/scripts/check-react-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Subscribing React 19 components to external stores cleanly with `useSyncExternalStore` and SSR server snapshots
- Building keyboard-accessible command palettes and comboboxes with `aria-activedescendant` and `role='listbox'`
- Keeping filter inputs jank-free during large list reconciliation using `useDeferredValue` without redundant effects
- Restoring trigger focus deterministically on modal or dialog unmount with typed React 19 ref props

## Architecture & Implementation Rules

### 1. Tear-Free External Subscriptions & Derived Render Purity
- Bridge non-React stores, browser media queries, or WebSockets caches exclusively through `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)` with referentially stable snapshots so concurrent renders never tear.
- Compute filtered command lists inline from `useDeferredValue(query)` rather than mirroring derived arrays in `useState` synchronized by `useEffect`.
- Clamp active highlight indices safely against the current filtered result length during render instead of mutating index state reactively inside effects.

### 2. Accessible Keyboard Navigation, ARIA Contracts & Focus Hygiene
- Wire `ArrowDown`, `ArrowUp`, `Enter`, and `Escape` handlers cleanly on combobox inputs paired with `aria-expanded`, `aria-controls`, `aria-activedescendant`, and `role='listbox'` / `role='option'` semantics.
- Restore focus back to the invoking element when closing an overlay or command palette so keyboard and screen-reader users never lose viewport position.
- Render deterministic `useId()` prefixes for listbox and option IDs so multiple widget instances on the same page never collide in the accessibility tree.

### 3. Reference Pattern (`src/features/workspace/CommandPalette.tsx`)

```tsx
import React, { useDeferredValue, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

export interface PaletteCommand {
  readonly id: string;
  readonly label: string;
  readonly category: string;
  readonly run: () => void;
}

export interface CommandStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => readonly PaletteCommand[];
}

const EMPTY_COMMANDS: readonly PaletteCommand[] = [];

export const CommandPalette: React.FC<{
  readonly store: CommandStore;
  readonly onClose: () => void;
  readonly triggerRef?: React.RefObject<HTMLElement | null>;
}> = ({ store, onClose, triggerRef }) => {
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const commands = useSyncExternalStore(store.subscribe, store.getSnapshot, () => EMPTY_COMMANDS);
  const [query, setQuery] = useState("");
  const [rawIndex, setRawIndex] = useState(0);
  const normalized = useDeferredValue(query).trim().toLowerCase();

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => (triggerRef?.current ?? previousFocus)?.focus();
  }, [triggerRef]);

  const matches = normalized
    ? commands.filter(
        (c) => c.label.toLowerCase().includes(normalized) || c.category.toLowerCase().includes(normalized),
      )
    : commands;
  const activeIndex = matches.length === 0 ? -1 : Math.min(rawIndex, matches.length - 1);
  const activeOptionId = activeIndex >= 0 ? `${listboxId}-opt-${matches[activeIndex].id}` : undefined;

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
    if (matches.length === 0) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setRawIndex((prev) => (prev + 1) % matches.length); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setRawIndex((prev) => (prev - 1 + matches.length) % matches.length); }
    else if (event.key === "Enter" && activeIndex >= 0) { event.preventDefault(); matches[activeIndex].run(); onClose(); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Workspace command palette">
      <input
        ref={inputRef} type="search" value={query} onKeyDown={handleKeyDown}
        onChange={(e) => { setQuery(e.target.value); setRawIndex(0); }}
        role="combobox" aria-expanded="true" aria-controls={listboxId}
        aria-activedescendant={activeOptionId} placeholder="Filter workspace commands..."
      />
      <ul id={listboxId} role="listbox">
        {matches.map((cmd, idx) => (
          <li key={cmd.id} id={`${listboxId}-opt-${cmd.id}`} role="option" aria-selected={idx === activeIndex}>
            <button type="button" onClick={() => { cmd.run(); onClose(); }}>
              <span>{cmd.label}</span> <span>{cmd.category}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
```

## React Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing React Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.tsx, *.ts` files, and React Kit architectural gates (`useSyncExternalStoreWithServerSnapshot`, `deferredSearchAndBoundedActiveIndex`, `rovingAriaComboboxAndEscapeArrowHandlers`, `noInlineEmptyArrayInGetServerSnapshotHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/react-kit/scripts/check-react-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/react-kit`, `.claude/skills/react-kit`, `.windsurf/skills/react-kit`, or `skills/react-kit`, replace `.agents/skills/react-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`reactKit19ConfigReady`, `targetFilesFound`, `useSyncExternalStoreWithServerSnapshot`, `deferredSearchAndBoundedActiveIndex`, `rovingAriaComboboxAndEscapeArrowHandlers`, `noInlineEmptyArrayInGetServerSnapshotHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `reactKit19ConfigReady`, `targetFilesFound`, `useSyncExternalStoreWithServerSnapshot`, `deferredSearchAndBoundedActiveIndex`, `rovingAriaComboboxAndEscapeArrowHandlers`, or `noInlineEmptyArrayInGetServerSnapshotHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved React Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/react-kit/scripts/check-react-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect external store snapshot stability, derived filter logic, and ARIA combobox/listbox keyboard contracts before extending React UI widgets.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/react-kit/scripts/check-react-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
