# Copilot — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Global `.github/copilot-instructions.md` stays concise while domain-specific rules live in `.github/instructions/*.instructions.md` with verified `applyTo` globs.
- [ ] Every instruction file states verifiable invariants and exact repository commands without contradicting sibling instruction files.
- [ ] `.github/workflows/copilot-setup-steps.yml` pins runtimes/lockfiles and uses least-privilege permissions with zero production secrets.

## 2. Runtime & Reliability Verification

- [ ] All `applyTo` globs resolve to existing repository source trees with zero stale or unmatched patterns.
- [ ] Every test, lint, and typecheck command documented in Copilot instructions executes cleanly from a fresh checkout.
- [ ] Copilot Chat and coding-agent PR runs pick up scoped rules accurately and pass all required CI status checks.
