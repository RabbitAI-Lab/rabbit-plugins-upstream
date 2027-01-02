# MCP Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Zero `console.log` calls write to `process.stdout`; all operational diagnostics emit exclusively to `process.stderr`.
- [ ] Every filesystem tool resolves both root and target via `fs.realpath()`, blocking `..` escapes, out-of-root symlinks, and blocked secret basenames.
- [ ] All tools declare strict Zod `inputSchema` ceilings, accurate `annotations`, and return `{ isError: true }` on operational failures.

## 2. Runtime & Reliability Verification

- [ ] Live stdio JSON-RPC test validates `initialize`, `tools/list`, and `tools/call` framing with zero malformed stdout lines.
- [ ] Traversal (`../../etc/hosts`) and external symlink probes return `isError: true` without reading out-of-root bytes.
- [ ] Reading a file larger than `maxBytes` truncates cleanly to the exact configured byte cap.
