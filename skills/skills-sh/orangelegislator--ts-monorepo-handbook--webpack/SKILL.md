---
name: webpack
description: "Production Webpack 5 bundling architecture featuring deterministic module IDs, single runtime chunks, persistent filesystem caching, strict asset size budgets, and native Asset Modules."
license: MIT
metadata:
  category: "Web Runtime & Build Tools"
  version: "2.4.0"
---

# Webpack

Production Webpack 5 bundling architecture featuring deterministic module IDs, single runtime chunks, persistent filesystem caching, strict asset size budgets, and native Asset Modules.

## When to Use

Apply this skill when working on tasks involving:

- Configuring Webpack 5 production builds with `[contenthash:8]`, `moduleIds: 'deterministic'`, and `runtimeChunk: 'single'`
- Accelerating incremental CI and local rebuilds using `cache: { type: 'filesystem' }` with `buildDependencies`
- Tuning `optimization.splitChunks` cache groups and `performance` bundle budgets to prevent vendor bloat
- Replacing legacy `file-loader`/`url-loader` chains with Webpack 5 native `asset/resource` and `asset` rules

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-webpack.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/webpack/scripts/check-webpack.mjs --json || node .claude/skills/webpack/scripts/check-webpack.mjs --json || node .cursor/skills/webpack/scripts/check-webpack.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/webpack/scripts/check-webpack.mjs`, `.claude/skills/webpack/scripts/check-webpack.mjs`, or `.cursor/skills/webpack/scripts/check-webpack.mjs`.)*

## Architecture & Implementation Rules

### 1. Long-Term Cache Stability & Intentional Chunk Splitting
- Set `optimization.moduleIds: 'deterministic'`, `optimization.chunkIds: 'deterministic'`, `runtimeChunk: 'single'`, and `[name].[contenthash:8].js` filenames so editing app code never invalidates cached vendor bundles.
- Separate stable framework vendors from frequently changing application code via targeted `splitChunks.cacheGroups` without exploding HTTP requests into dozens of tiny micro-chunks.
- Enforce hard `performance: { hints: 'error', maxEntrypointSize, maxAssetSize }` ceilings in production configs so accidental mega-dependencies fail CI before deploy.

### 2. Persistent Filesystem Caching & Native Webpack 5 Asset Modules
- Enable `cache: { type: 'filesystem', buildDependencies: { config: [__filename] } }` so unchanged loader transforms reuse disk cache safely and invalidate automatically when config files change.
- Replace deprecated `url-loader`, `file-loader`, and `raw-loader` packages with Webpack 5 built-in `type: 'asset'`, `type: 'asset/resource'`, and `parser.dataUrlCondition`.
- Restrict Babel/SWC/TypeScript loaders strictly via `include: path.resolve(..., 'src')` so `node_modules` is never needlessly transpiled.

### 3. Reference Pattern (`build/webpack.prod.mjs`)

```javascript
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

/** @type {import("webpack").Configuration} */
export default {
  mode: "production",
  devtool: "hidden-source-map",
  entry: {
    app: path.join(rootDir, "src/index.ts"),
  },
  output: {
    path: path.join(rootDir, "dist"),
    filename: "assets/[name].[contenthash:8].js",
    chunkFilename: "assets/[name].[contenthash:8].chunk.js",
    assetModuleFilename: "assets/[name].[hash:8][ext]",
    publicPath: "/",
    clean: true,
  },
  cache: {
    type: "filesystem",
    buildDependencies: {
      config: [__filename],
    },
  },
  resolve: {
    extensions: [".ts", ".tsx", ".js"],
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        include: path.join(rootDir, "src"),
        loader: "swc-loader",
      },
      {
        test: /\.(png|webp|avif|svg)$/i,
        type: "asset",
        parser: { dataUrlCondition: { maxSize: 8 * 1024 } },
      },
    ],
  },
  optimization: {
    moduleIds: "deterministic",
    chunkIds: "deterministic",
    runtimeChunk: "single",
    splitChunks: {
      chunks: "all",
      cacheGroups: {
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          name: "vendors",
          priority: -10,
        },
      },
    },
  },
  performance: {
    hints: "error",
    maxEntrypointSize: 300 * 1024,
    maxAssetSize: 250 * 1024,
  },
};
```

## Webpack Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Webpack modules, use the bundled read-only workspace inspector to inspect `build/webpack.prod.mjs`, `webpack.config.mjs`, `package.json`, target `*.mjs, *.js, *.ts` files, and Webpack architectural gates (`contenthashAndDeterministicIds`, `persistentFilesystemCacheWithBuildDeps`, `strictPerformanceBudgetsAndAssetModules`, `noEvalDevtoolInProductionWebpackHygiene`) before modifying files:

```console
node .agents/skills/webpack/scripts/check-webpack.mjs --json
```

*(If loaded from `.cursor/skills/webpack` or `.claude/skills/webpack`, run the corresponding `scripts/check-webpack.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`webpack5PackageReady`, `targetFilesFound`, `contenthashAndDeterministicIds`, `persistentFilesystemCacheWithBuildDeps`, `strictPerformanceBudgetsAndAssetModules`, `noEvalDevtoolInProductionWebpackHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `webpack5PackageReady`, `targetFilesFound`, `contenthashAndDeterministicIds`, `persistentFilesystemCacheWithBuildDeps`, `strictPerformanceBudgetsAndAssetModules`, or `noEvalDevtoolInProductionWebpackHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Webpack manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect Webpack entry points, `output` content hashing, filesystem cache invalidation keys, loader `include` scopes, and bundle budgets before editing config. Run `node .agents/skills/webpack/scripts/check-webpack.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/webpack/scripts/check-webpack.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
