---
name: shadcn-kit
description: "Production shadcn/ui design-system kit composing Radix UI accessibility primitives, typed `cva` variant matrices, conflict-free `tailwind-merge` class merging, and semantic CSS custom-property tokens. Includes bundled read-only workspace baseline inspector (`node .agents/skills/shadcn-kit/scripts/check-shadcn-kit.mjs --json`)."
license: MIT
metadata:
  category: "Design Systems & Accessible UI"
  version: "2.4.4"
---

# shadcn Kit

Production shadcn/ui design-system kit composing Radix UI accessibility primitives, typed `cva` variant matrices, conflict-free `tailwind-merge` class merging, and semantic CSS custom-property tokens.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-shadcn-kit.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/shadcn-kit/scripts/check-shadcn-kit.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/shadcn-kit/scripts/check-shadcn-kit.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/shadcn-kit`, `~/.claude/skills/shadcn-kit`, `.cursor/skills/shadcn-kit/scripts/check-shadcn-kit.mjs`, or `.claude/skills/shadcn-kit/scripts/check-shadcn-kit.mjs`, execute `node "<skill-folder-path>/scripts/check-shadcn-kit.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/shadcn-kit/scripts/check-shadcn-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring composable shadcn/ui components backed by Radix UI primitives, `cva`, and a shared `cn()` helper
- Eliminating Tailwind utility conflicts and inconsistent focus rings using `clsx` + `tailwind-merge`
- Standardizing semantic color tokens (`bg-background`, `text-foreground`, `bg-destructive`) for clean light/dark theming
- Preserving full ARIA dialog focus trapping, `Escape` dismissal, and `asChild` polymorphic composition

## Architecture & Implementation Rules

### 1. Variant Ergonomics (`cva`), Conflict-Free `cn()` & Semantic Tokens
- Centralize component visual variants and sizes inside `class-variance-authority` (`cva`) schemas exported alongside `VariantProps` rather than building brittle nested ternary class strings.
- Merge consumer `className` overrides strictly through `cn(...inputs)` (`twMerge(clsx(inputs))`) so utility overrides (`px-6` replacing `px-4`) resolve deterministically without CSS specificity hacks.
- Style components exclusively with semantic design tokens (`bg-background`, `text-foreground`, `border-border`, `ring-ring`) instead of raw palette hex codes so dark mode and brand themes swap cleanly.

### 2. Radix Accessibility Primitives & Composable API Boundaries
- Delegate modal focus trapping, scroll locking, portal mounting, and `aria-labelledby` / `aria-describedby` wiring to `@radix-ui/react-dialog` (`RadixDialog`) instead of hand-rolling fragile modal listeners.
- Always render a visible or screen-reader-accessible `Dialog.Title` and `Dialog.Description` inside every dialog content subtree so assistive technology announces modal purpose cleanly.
- Expose composable sub-components (`Trigger`, `Content`, `Header`, `Footer`) supporting Radix `asChild` slot forwarding rather than monolithic prop-bag wrappers.

### 3. Reference Pattern (`src/components/ui/ActionDialog.tsx`)

```tsx
import React from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const actionButtonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
    "disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      intent: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-background text-foreground hover:bg-accent",
      },
      size: { sm: "h-8 px-3", md: "h-10 px-4 py-2", lg: "h-11 px-6" },
    },
    defaultVariants: { intent: "primary", size: "md" },
  },
);

export interface ActionDialogProps extends VariantProps<typeof actionButtonVariants> {
  readonly triggerLabel: string;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly onConfirm: () => void;
  readonly className?: string;
}

export const ActionDialog: React.FC<ActionDialogProps> = ({
  triggerLabel, title, description, confirmLabel, intent, size, onConfirm, className,
}) => (
  <RadixDialog.Root>
    <RadixDialog.Trigger className={cn(actionButtonVariants({ intent, size }), className)}>
      {triggerLabel}
    </RadixDialog.Trigger>
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs" />
      <RadixDialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-border bg-background p-6 text-foreground shadow-lg">
        <RadixDialog.Title className="text-lg font-semibold">{title}</RadixDialog.Title>
        <RadixDialog.Description className="mt-2 text-sm text-muted-foreground">
          {description}
        </RadixDialog.Description>
        <div className="mt-6 flex justify-end gap-3">
          <RadixDialog.Close className={cn(actionButtonVariants({ intent: "outline", size: "sm" }))}>
            Cancel
          </RadixDialog.Close>
          <RadixDialog.Close className={cn(actionButtonVariants({ intent, size: "sm" }))} onClick={onConfirm}>
            {confirmLabel}
          </RadixDialog.Close>
        </div>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>
);
```

## shadcn Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing shadcn Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `components.json`, `package.json`, `tsconfig.json`, target `*.tsx, *.ts` files, and shadcn Kit architectural gates (`cnTwMergeClsxAndCvaVariants`, `focusVisibleRingAndSemanticTokens`, `radixDialogTitleAndDescriptionAccessibility`, `noDialogContentWithoutTitleInShadcnHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/shadcn-kit/scripts/check-shadcn-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/shadcn-kit`, `.claude/skills/shadcn-kit`, `.windsurf/skills/shadcn-kit`, or `skills/shadcn-kit`, replace `.agents/skills/shadcn-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`shadcnRadixCvaPackagesReady`, `targetFilesFound`, `cnTwMergeClsxAndCvaVariants`, `focusVisibleRingAndSemanticTokens`, `radixDialogTitleAndDescriptionAccessibility`, `noDialogContentWithoutTitleInShadcnHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `shadcnRadixCvaPackagesReady`, `targetFilesFound`, `cnTwMergeClsxAndCvaVariants`, `focusVisibleRingAndSemanticTokens`, `radixDialogTitleAndDescriptionAccessibility`, or `noDialogContentWithoutTitleInShadcnHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved shadcn Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/shadcn-kit/scripts/check-shadcn-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect semantic CSS variables (`globals.css`), `cn()` utility wiring, `cva` variant definitions, and Radix primitive composition before adding design-system primitives.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/shadcn-kit/scripts/check-shadcn-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
