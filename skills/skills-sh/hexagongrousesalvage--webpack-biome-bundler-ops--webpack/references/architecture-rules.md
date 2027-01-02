# Webpack — Detailed Architecture Guide (Webpack 5 / Deterministic `contenthash`, Persistent Filesystem Cache, `splitChunks` & Asset Modules)

## 1. Long-Term Cache Stability & Intentional Chunk Splitting

- Set `optimization.moduleIds: 'deterministic'`, `optimization.chunkIds: 'deterministic'`, `runtimeChunk: 'single'`, and `[name].[contenthash:8].js` filenames so editing app code never invalidates cached vendor bundles.
- Separate stable framework vendors from frequently changing application code via targeted `splitChunks.cacheGroups` without exploding HTTP requests into dozens of tiny micro-chunks.
- Enforce hard `performance: { hints: 'error', maxEntrypointSize, maxAssetSize }` ceilings in production configs so accidental mega-dependencies fail CI before deploy.
- Emit `hidden-source-map` in production so source maps upload privately to error-tracking systems without shipping `sourceMappingURL` links to public browsers.
- Mark side-effect-free packages with `"sideEffects": false` in `package.json` to maximize ES module tree-shaking.

## 2. Persistent Filesystem Caching & Native Webpack 5 Asset Modules

- Enable `cache: { type: 'filesystem', buildDependencies: { config: [__filename] } }` so unchanged loader transforms reuse disk cache safely and invalidate automatically when config files change.
- Replace deprecated `url-loader`, `file-loader`, and `raw-loader` packages with Webpack 5 built-in `type: 'asset'`, `type: 'asset/resource'`, and `parser.dataUrlCondition`.
- Restrict Babel/SWC/TypeScript loaders strictly via `include: path.resolve(..., 'src')` so `node_modules` is never needlessly transpiled.
- Generate stats JSON (`webpack --json=stats.json`) periodically to inspect duplicated transitive packages and unexpected dynamic `require` context bundles.
- Set `output.clean = true` so stale hashed artifacts from prior builds never accumulate in `dist/`.
