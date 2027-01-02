# React Kit — Detailed Architecture Guide (React 19 / TypeScript, useSyncExternalStore, Keyboard Roving Focus & Dialogs)

## 1. Tear-Free External Subscriptions & Derived Render Purity

- Bridge non-React stores, browser media queries, or WebSockets caches exclusively through `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)` with referentially stable snapshots so concurrent renders never tear.
- Compute filtered command lists inline from `useDeferredValue(query)` rather than mirroring derived arrays in `useState` synchronized by `useEffect`.
- Clamp active highlight indices safely against the current filtered result length during render instead of mutating index state reactively inside effects.
- Ensure `getSnapshot` returns a cached object reference when underlying store state is unchanged to avoid infinite re-render loops.
- Keep component trees composable by passing domain callbacks and immutable command descriptors rather than coupling UI widgets directly to transport clients.

## 2. Accessible Keyboard Navigation, ARIA Contracts & Focus Hygiene

- Wire `ArrowDown`, `ArrowUp`, `Enter`, and `Escape` handlers cleanly on combobox inputs paired with `aria-expanded`, `aria-controls`, `aria-activedescendant`, and `role='listbox'` / `role='option'` semantics.
- Restore focus back to the invoking element when closing an overlay or command palette so keyboard and screen-reader users never lose viewport position.
- Render deterministic `useId()` prefixes for listbox and option IDs so multiple widget instances on the same page never collide in the accessibility tree.
- Audit keyboard-only traversal (`Tab`, `Shift+Tab`, arrows, `Escape`) and verify screen-reader announcements under React `<StrictMode>` double invocation.
- Keep animations optional and respect user motion preferences while preserving instant keyboard highlight feedback.
