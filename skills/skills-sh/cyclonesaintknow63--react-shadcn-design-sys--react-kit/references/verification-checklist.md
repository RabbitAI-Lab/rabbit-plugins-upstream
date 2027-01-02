# React Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] External store subscriptions use `useSyncExternalStore` with a cached SSR `getServerSnapshot` (`EMPTY_COMMANDS`).
- [ ] Search filtering derives cleanly from `useDeferredValue` with bounded `activeIndex` clamping and zero effect-mirrored state.
- [ ] Dialog and combobox expose complete `role='listbox'`, `aria-controls`, `aria-activedescendant`, and `Escape`/arrow keyboard handlers.

## 2. Runtime & Reliability Verification

- [ ] React Testing Library keyboard test verifies `ArrowDown`, `ArrowUp`, `Enter`, and `Escape` update `aria-activedescendant` and invoke the selected command.
- [ ] Rendering under `<StrictMode>` confirms store subscriptions attach and unsubscribe cleanly with zero leaked listeners.
- [ ] Filtering 500+ commands maintains smooth input typing with zero console warnings or duplicate ARIA IDs.
