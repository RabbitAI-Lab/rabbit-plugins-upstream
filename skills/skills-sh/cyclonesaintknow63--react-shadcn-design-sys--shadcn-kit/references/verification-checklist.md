# shadcn Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Class merging uses `twMerge(clsx(...))` paired with typed `cva(...)` variant definitions and semantic token classes.
- [ ] Every interactive control preserves `focus-visible:ring-2` keyboard indicators and disabled-state guards.
- [ ] Radix Dialog content always includes `RadixDialog.Title` and `RadixDialog.Description` for screen-reader compliance.

## 2. Runtime & Reliability Verification

- [ ] Keyboard audit verifies `Tab` cycles strictly inside the open dialog, `Escape` closes it, and focus returns to the trigger.
- [ ] Passing conflicting Tailwind utility overrides via `className` resolves cleanly without duplicate spacing or color classes.
- [ ] Light and dark theme token toggle renders readable contrast across overlay, surface, border, and destructive actions.
