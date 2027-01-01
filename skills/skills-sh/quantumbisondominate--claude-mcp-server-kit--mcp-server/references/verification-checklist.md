# MCP Server — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Zero `console.log` or `process.stdout.write` calls exist outside the MCP transport layer; all diagnostics emit strictly to `process.stderr`.
- [ ] Every registered tool defines strict Zod schemas, bounded payload limits (`MAX_SNIPPET_BYTES`), and explicit MCP behavioral annotations.
- [ ] File tools resolve canonical paths via `realpath()`, reject symlinks, and block `.git/`, `.env*`, and key files.

## 2. Runtime & Reliability Verification

- [ ] Stdio protocol handshake (`initialize` -> `tools/list`) succeeds with valid JSON-RPC framing and zero non-JSON stdout bytes.
- [ ] Traversal (`../`), symlink-escape, and binary-file inputs return structured `isError: true` responses without crashing the server.
- [ ] `SIGINT`/`SIGTERM` triggers `server.close()` cleanly with zero hanging file handles.
