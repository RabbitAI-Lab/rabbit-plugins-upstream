# shadcn Kit — Detailed Architecture Guide (TypeScript / Radix UI Primitives, class-variance-authority (cva) & tailwind-merge)

## 1. Variant Ergonomics (`cva`), Conflict-Free `cn()` & Semantic Tokens

- Centralize component visual variants and sizes inside `class-variance-authority` (`cva`) schemas exported alongside `VariantProps` rather than building brittle nested ternary class strings.
- Merge consumer `className` overrides strictly through `cn(...inputs)` (`twMerge(clsx(inputs))`) so utility overrides (`px-6` replacing `px-4`) resolve deterministically without CSS specificity hacks.
- Style components exclusively with semantic design tokens (`bg-background`, `text-foreground`, `border-border`, `ring-ring`) instead of raw palette hex codes so dark mode and brand themes swap cleanly.
- Keep `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` mandatory on every interactive button, trigger, and close control.
- Avoid hardcoding arbitrary pixel magic numbers (`w-[437px]`) when standard spacing scale tokens (`max-w-lg`, `p-6`, `gap-4`) maintain rhythm across components.

## 2. Radix Accessibility Primitives & Composable API Boundaries

- Delegate modal focus trapping, scroll locking, portal mounting, and `aria-labelledby` / `aria-describedby` wiring to `@radix-ui/react-dialog` (`RadixDialog`) instead of hand-rolling fragile modal listeners.
- Always render a visible or screen-reader-accessible `Dialog.Title` and `Dialog.Description` inside every dialog content subtree so assistive technology announces modal purpose cleanly.
- Expose composable sub-components (`Trigger`, `Content`, `Header`, `Footer`) supporting Radix `asChild` slot forwarding rather than monolithic prop-bag wrappers.
- Forward native DOM attributes (`React.ComponentPropsWithoutRef<...>`) and `data-slot` hooks so automated tests and consumers can compose without modifying internal files.
- Verify color contrast ratios (>= 4.5:1 for body text, >= 3:1 for UI borders/icons) across both light and dark token sets.
