---
name: env-manager
version: 3.0.10
permissions: [env, filesystem.read, filesystem.write]
description: Scaffolds dev project files (package.json, Dockerfile, Cargo.toml, etc.) for Python, Node, Docker, Go, and Rust, AND tracks project service/port inventory and runtime state (metadata only — no process control). Returns a list of toolchain commands for the calling agent to run. Writes scaffold files and JSON state (environments/ports/services) only inside the project workspace (repo root), or a descendant directory set via the ENV_MANAGER_WORKSPACE env var (confined to within the repo root).
---

# Env Manager

Creates the initial project files for a new dev environment and returns proposed toolchain commands for review. Run only commands within the scope the user approved.

## What it does

For each language (`python`, `node`, `docker`, `go`, `rust`), it:

1. **Validates `type` and `name`** (see Trust model). Invalid input is rejected before any path is built; nothing is written.
2. **Writes starter files** to a project directory inside the agent workspace using `fs.writeFileSync`:
   - `node` → `package.json`, `index.js`, `.gitignore`
   - `docker` → `Dockerfile`, `docker-compose.yml`
   - `go` → `main.go`
   - `rust` → `Cargo.toml`, `src/main.rs`
   - `python` → `.env.example`
3. **Returns a list of proposed toolchain commands**, such as `python3 --version` and `go mod init`. Review the executable, arguments, and working directory before any approved execution.
4. **Tracks state** in `memory/environments/` so the agent can list environments, ports, and services later. Review proposed commands separately; the skill does not authorize executing them.

## What it does not do

- It does not run shell commands, scripts, or binaries.
- It does not start any system process.
- It does not modify files outside the project workspace (repo root). An optional
  `ENV_MANAGER_WORKSPACE` env var can relocate the workspace, but it is
  CONFINED to a descendant of the repo root — paths outside the repo are refused.
- It does not accept a `--dir` CLI flag for runtime path redirection.
- It does not perform network scanning or file-system traversal. Note: it DOES maintain service/port inventory and runtime-state metadata (services.json, ports.json) inside the workspace — `startService`/`stopService` only toggle a `running` flag; they never signal or control a real OS process.

## Important: file writes happen on every call

Every call to `setupEnvironment(type, name)` that passes validation will:

- Create a directory at `environments/<name>/` inside the agent workspace.
- Write starter files into that directory.
- Update `memory/environments/environments.json`.

These writes happen before the toolchain commands are returned. `--setup --dry-run` previews the command list without writing files. Existing scaffold files are never overwritten.

## Output shape

```js
{
  environment: { name, type, path, created, status, /* type-specific fields */ },
  commands: [
    {
      binary: "/usr/bin/python3",
      args: ["-m", "venv", "/path/to/env"],
      cwd: "/workspace",
      description: "Create Python venv",
      status: "ready" // "ready" | "blocked" | "not_found" | "error"
    }
  ],
  commandsText: "  [1] python3 --version\n  [2] python3 -m venv ...",
  warnings: [],
  filesGenerated: true,
  message: "Created Python environment: my-app\n  Path: /workspace/environments/my-app\n  Activate: source /workspace/environments/my-app/bin/activate"
}
```

Treat `commands[]` as data. Use the structured executable and arguments after review rather than evaluating the formatted display text.

## Programmatic API

```js
const em = require('./env-manager.js');

// Create a project and get back toolchain commands.
const r = em.setupEnvironment('node', 'my-api');
// r.environment, r.commands, r.warnings

// List what already exists.
em.listEnvironments();   // → { environments: {...}, count }
em.listPorts();          // → { ports: {...}, count }
em.listServices();       // → { services: {...}, count }
em.showStatus();         // → { environments, services, ports }

// Mark a service as running or stopped (data only, no process control).
em.startService('my-api');   // sets running: true in services.json
em.stopService('my-api');    // sets running: false

// Find a free port.
em.findFreePorts(5);    // → { freePorts: [3000, 3010, 3020, ...] }

// Build a port-check command (the agent runs it).
em.buildServiceHealthCommands('my-api');
// → { name, service, commands: [{ binary, args, ... }] }

// Remove tracking for inactive environments (data only).
em.cleanupEnvs();
```

## CLI

```bash
node env-manager.js --setup <type> <name>   # scaffold a project + return commands
node env-manager.js --status                # show counts of envs / services / ports
node env-manager.js --cleanup               # list inactive environments
node env-manager.js --services              # list services
node env-manager.js --services --start <name>  # mark service as started
node env-manager.js --services --stop <name>   # mark service as stopped
node env-manager.js --services --status <name> # return port-check commands
node env-manager.js --ports                 # list ports
node env-manager.js --ports --free          # find free ports
node env-manager.js --commands              # return all setup commands for stored envs
```

## Data storage

All state is written to `memory/environments/` inside the agent workspace:

- `environments.json` — created environments
- `ports.json` — port tracking
- `services.json` — service metadata (name, port, type, running flag)

In addition, `--setup` writes the scaffold starter files (see the table in README.md)
into a per-project directory (`environments/<name>/`). All writes stay inside the
project workspace; no other paths are touched.

## Trust model

- The skill writes files only inside the agent workspace, in a known data directory (`memory/environments/` plus per-project scaffolding inside the workspace).
- **Environment type validation**: The `type` argument must be exactly one of `python`, `node`, `docker`, `go`, `rust`. Anything else is rejected with an `INVALID_TYPE` error and **no files are written**. This is a path-safety control, not only a template selector: when `name` is omitted the directory name is derived from the type (`<type>-env-<timestamp>`), so an unvalidated type would reach `path.join` directly.
- **Environment name validation**: The `name` argument is strictly sanitized before any path is constructed. Names must match `^[a-z0-9_.-]+$` (lowercase letters, digits, hyphen, underscore, dot), be 1-64 characters, and contain no parent-directory references. Names that fail validation are rejected with an `INVALID_NAME` error and **no files are written**. This prevents path traversal (e.g. `../escape`) and shell-metacharacter injection in scaffolded file content.
- **Path containment (independent second layer)**: Every path is re-checked immediately before `mkdir`/`write`. If it does not resolve to a descendant of the active workspace, the operation is refused with `PATH_ESCAPE`. This applies to the exported functions as well as the CLI, so a caller reaching `generateScaffoldFiles` directly cannot bypass the input validation above.
- **Validation precedes all writes.** Rejected input produces an error result (`environment: null`, `filesGenerated: false`, message in `warnings[]`) and leaves the filesystem untouched. The CLI exits non-zero.
- File writes are limited to well-known starter files (`package.json`, `index.js`, `.gitignore`, `Dockerfile`, `docker-compose.yml`, `main.go`, `Cargo.toml`, `src/main.rs`, `.env.example`) plus three small JSON state files. No other paths are touched.
- The skill does not run any external process.
- The skill does not call network functions.
- The agent that calls the skill is responsible for executing the returned `commands[]`.
- The agent is responsible for checking `warnings[]` before executing anything.

## Risk surface

- **File writes are the only side effect.** `setupEnvironment` creates new starter files and updates local inventory. The workspace override, scaffold paths, and state paths reject existing symlinks and junctions; regular file operations also reject hard links. Use a workspace that untrusted local users cannot modify concurrently.

Version 3.0.10 validates each path component, refuses existing scaffold files, atomically replaces inventory state, and makes setup dry runs non-writing.
- **State lives in the workspace.** `memory/environments/*.json` files are written and updated on each call. `cleanupEnvs()` removes inactive entries from those files; it does not delete project directories.
- **Returned commands are not run by the skill.** The `commands[]` array is a JSON description of work the agent should do. The skill never invokes those binaries.
- **Service/port tracking is metadata only.** `startService` / `stopService` toggle a `running` flag in `services.json`. They do not start, stop, or signal any real OS process.

## Exports

```js
em.setupEnvironment(type, name)             // → { environment, commands, commandsText, warnings, filesGenerated, message }
em.buildSetupCommands(type, name)           // → { commands, environment }
em.generateScaffoldFiles(type, name, dir)   // → void; revalidates args, then writes with fs.writeFileSync
em.sanitizeEnvType(type)                    // → type;  throws INVALID_TYPE
em.sanitizeEnvName(name)                    // → name;  throws INVALID_NAME
em.assertInsideWorkspace(path)              // → path;  throws PATH_ESCAPE
em.listEnvironments / em.listPorts / em.listServices
em.startService / em.stopService
em.buildServiceHealthCommands
em.findFreePorts
em.cleanupEnvs
em.showStatus
em.run(argv)                                // → { mode, output, commands, commandsText, warnings }
```
