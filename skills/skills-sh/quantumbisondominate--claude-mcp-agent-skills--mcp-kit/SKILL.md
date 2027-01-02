---
name: mcp-kit
description: "Production Model Context Protocol (MCP) server kit implementing strict Zod tool contracts, symlink-safe workspace path confinement, structured `isError` responses, and clean stdio JSON-RPC framing. Includes bundled read-only workspace baseline inspector (`node .agents/skills/mcp-kit/scripts/check-mcp-kit.mjs --json`)."
license: MIT
metadata:
  category: "Model Context Protocol (MCP)"
  version: "2.4.1"
---

# MCP Kit

Production Model Context Protocol (MCP) server kit implementing strict Zod tool contracts, symlink-safe workspace path confinement, structured `isError` responses, and clean stdio JSON-RPC framing.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add QuantumBisonDominate/claude-mcp-server-kit@mcp-kit -y && node .agents/skills/mcp-kit/scripts/check-mcp-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/mcp-kit/scripts/check-mcp-kit.mjs --json` (or `node .cursor/skills/mcp-kit/scripts/check-mcp-kit.mjs --json` / `node .claude/skills/mcp-kit/scripts/check-mcp-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/mcp-kit/scripts/check-mcp-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building production MCP servers with `@modelcontextprotocol/sdk`, `McpServer`, and `StdioServerTransport`
- Enforcing strict Zod input validation and canonical `realpath` directory containment on filesystem MCP tools
- Preventing JSON-RPC stdio stream corruption by routing all server diagnostics exclusively to `process.stderr`
- Designing read-only vs mutating MCP tool annotations, byte limits, and machine-readable `isError` payloads

## Architecture & Implementation Rules

### 1. Stdio Protocol Purity & Strict Zod Tool Contracts
- Keep `process.stdout` 100% exclusive to MCP JSON-RPC frames when running `StdioServerTransport`; route every startup message, warning, and debug log strictly to `process.stderr`.
- Define every tool's `inputSchema` with strict Zod shapes (`z.object({...})`), bounded string lengths, and integer caps so malformed client invocations reject before touching host resources.
- Return recoverable operational failures as structured `{ isError: true, content: [{ type: 'text', text: ... }] }` tool results rather than crashing the MCP server process.

### 2. Canonical Workspace Containment & Least-Privilege Execution
- Resolve both the allowed workspace root and requested relative path with `fs.realpath()` before reading any file, rejecting `..` traversal segments and out-of-root symlinks fail-closed.
- Reject binary payloads, oversized files, and dotfile secret paths (`.env`, private key directories) inside read-only audit tools by default.
- Never pass tool arguments into `child_process.exec` shells; use `execFile` with fixed allowlisted binaries, explicit `cwd`, and hard execution timeouts.

### 3. Reference Pattern (`src/mcp/workspaceAuditServer.ts`)

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

const MAX_READ_BYTES = 65_536;
const BLOCKED_BASENAMES = new Set([".env", ".env.local", "id_rsa", "id_ed25519"]);

async function resolveConfinedFile(rootDir: string, relativePath: string): Promise<string> {
  if (path.isAbsolute(relativePath)) {
    throw new Error("Absolute paths are forbidden; provide a workspace-relative path");
  }
  const canonicalRoot = await fs.realpath(rootDir);
  const candidate = path.resolve(canonicalRoot, relativePath);
  const canonicalTarget = await fs.realpath(candidate);
  const rel = path.relative(canonicalRoot, canonicalTarget);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Resolved path escapes workspace root boundary");
  }
  if (BLOCKED_BASENAMES.has(path.basename(canonicalTarget))) {
    throw new Error("Access to secret file basename is denied");
  }
  return canonicalTarget;
}

export function createWorkspaceAuditServer(workspaceRoot: string): McpServer {
  const server = new McpServer({ name: "workspace-audit-mcp", version: "1.0.0" });

  server.registerTool(
    "read_workspace_file",
    {
      description: "Read a UTF-8 text file strictly inside the configured workspace root.",
      inputSchema: z.object({
        relativePath: z.string().min(1).max(260),
        maxBytes: z.number().int().min(128).max(MAX_READ_BYTES).default(16_384),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    },
    async ({ relativePath, maxBytes }) => {
      try {
        const safePath = await resolveConfinedFile(workspaceRoot, relativePath);
        const stat = await fs.stat(safePath);
        if (!stat.isFile()) throw new Error("Target path is not a regular file");
        const buf = await fs.readFile(safePath);
        const truncated = buf.subarray(0, maxBytes).toString("utf8");
        return { content: [{ type: "text", text: truncated }] };
      } catch (err) {
        const message = err instanceof Error ? err.message : "File read failed";
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    },
  );
  return server;
}

export async function startStdioServer(workspaceRoot: string): Promise<void> {
  const server = createWorkspaceAuditServer(workspaceRoot);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("workspace-audit-mcp ready on stdio\n");
}
```

## MCP Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing MCP Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and MCP Kit architectural gates (`realpathContainmentAndBlockedBasenames`, `zodInputSchemaAndToolAnnotations`, `isErrorOperationalResultAndStderrReady`, `noConsoleLogStdoutInMcpKitHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/mcp-kit/scripts/check-mcp-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/mcp-kit`, `.claude/skills/mcp-kit`, `.windsurf/skills/mcp-kit`, or `skills/mcp-kit`, replace `.agents/skills/mcp-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`mcpKitSdkAndZodReady`, `targetFilesFound`, `realpathContainmentAndBlockedBasenames`, `zodInputSchemaAndToolAnnotations`, `isErrorOperationalResultAndStderrReady`, `noConsoleLogStdoutInMcpKitHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `mcpKitSdkAndZodReady`, `targetFilesFound`, `realpathContainmentAndBlockedBasenames`, `zodInputSchemaAndToolAnnotations`, `isErrorOperationalResultAndStderrReady`, or `noConsoleLogStdoutInMcpKitHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved MCP Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/mcp-kit/scripts/check-mcp-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect MCP tool schemas, `realpath` boundary containment, stdio logging channels, and tool safety annotations before registering new capabilities.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/mcp-kit/scripts/check-mcp-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
