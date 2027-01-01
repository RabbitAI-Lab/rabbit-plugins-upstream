# Webpack — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Production output uses `[contenthash:8]`, `output.clean: true`, `moduleIds: 'deterministic'`, and `runtimeChunk: 'single'`.
- [ ] Filesystem cache binds `buildDependencies.config` and loaders restrict transpilation strictly to project source directories.
- [ ] `performance.hints: 'error'` enforces explicit entrypoint and asset byte budgets in CI.

## 2. Runtime & Reliability Verification

- [ ] Editing an application module changes only its chunk hash while leaving `vendors.*.js` hash byte-identical.
- [ ] Warm rebuilds complete significantly faster via persistent filesystem cache without stale config drift.
- [ ] Production bundle analysis confirms zero leaked source-map URLs, duplicated vendor copies, or budget violations.
