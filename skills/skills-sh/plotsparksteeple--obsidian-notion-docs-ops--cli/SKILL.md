---
name: cli
description: "Production developer CLI architecture enforcing strict stdout/stderr separation, deterministic exit codes, `--json` machine output, `NO_COLOR` compliance, signal cancellation, and composable subcommand ergonomics. Includes bundled read-only workspace baseline inspector (`node .agents/skills/cli/scripts/check-cli.mjs --json`)."
license: MIT
metadata:
  category: "Developer CLI & Shell"
  version: "2.4.1"
---

# CLI

Production developer CLI architecture enforcing strict stdout/stderr separation, deterministic exit codes, `--json` machine output, `NO_COLOR` compliance, signal cancellation, and composable subcommand ergonomics.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add plotsparksteeple/obsidian-notion-docs-ops@cli -y && node .agents/skills/cli/scripts/check-cli.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/cli/scripts/check-cli.mjs --json` (or `node .cursor/skills/cli/scripts/check-cli.mjs --json` / `node .claude/skills/cli/scripts/check-cli.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/cli/scripts/check-cli.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing cross-platform developer CLIs with predictable flags, subcommands, and script-safe `--json` output
- Separating structured data on `stdout` from diagnostics, progress bars, and actionable errors on `stderr`
- Implementing graceful `SIGINT`/`SIGTERM` cancellation, bounded command timeouts, and standardized exit codes
- Honoring POSIX/CLI conventions (`--help`, `--version`, `NO_COLOR`, non-TTY piping, and stdin streaming)

## Architecture & Implementation Rules

### 1. Stream Discipline, Deterministic Exit Codes & Machine Output
- Reserve `stdout` exclusively for primary command payloads (plain text or `--json`) and route all logs, warnings, spinners, and usage errors strictly to `stderr` so pipelines (`cmd --json | jq`) never break.
- Assign explicit, documented non-zero exit codes (`0` success, `1` runtime/check failure, `2` invalid CLI usage/flags, `130` interrupted by signal) and preserve them consistently across subcommands.
- Honor `NO_COLOR` (and non-TTY stdout detection) automatically so ANSI escape codes never pollute CI logs, redirected files, or automated tests.

### 2. Signal Cancellation, Bounded Execution & Actionable Failure UX
- Bind every command invocation to `signal.NotifyContext` (`os.Interrupt`, `syscall.SIGTERM`) combined with an explicit `--timeout` deadline so hung network or disk calls abort cleanly and flush partial state.
- Fail closed on unknown flags, missing required arguments, or ambiguous subcommands with a concise error message citing the exact invalid flag and a concrete recovery command.
- Prevent interactive prompts from ever blocking non-TTY execution; require `--yes`/`--non-interactive` flags for destructive operations in CI environments.

### 3. Reference Pattern (`cmd/envcheck/main.go`)

```go
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

const (
	exitOK          = 0
	exitCheckFailed = 1
	exitUsage       = 2
	exitInterrupted = 130
)

type CheckItem struct {
	Key     string `json:"key"`
	Present bool   `json:"present"`
	Status  string `json:"status"`
}

type CheckReport struct {
	SchemaVersion string      `json:"schema_version"`
	OK            bool        `json:"ok"`
	DurationMs    int64       `json:"duration_ms"`
	Items         []CheckItem `json:"items"`
}

func run(ctx context.Context, args []string, stdout, stderr io.Writer) int {
	started := time.Now()
	fs := flag.NewFlagSet("envcheck", flag.ContinueOnError)
	fs.SetOutput(stderr)

	jsonOut := fs.Bool("json", false, "Emit machine-readable JSON on stdout")
	timeout := fs.Duration("timeout", 5*time.Second, "Maximum command execution timeout")
	requiredCSV := fs.String("require", "", "Comma-separated list of required environment variables")

	if err := fs.Parse(args); err != nil {
		if errors.Is(err, flag.ErrHelp) {
			return exitOK
		}
		fmt.Fprintf(stderr, "error: invalid arguments: %v\n", err)
		return exitUsage
	}

	keys := parseRequiredKeys(*requiredCSV)
	if len(keys) == 0 {
		fmt.Fprintln(stderr, "error: --require must specify at least one environment variable name")
		return exitUsage
	}

	runCtx, cancel := context.WithTimeout(ctx, *timeout)
	defer cancel()

	report := CheckReport{
		SchemaVersion: "envcheck/1.0.0",
		OK:            true,
		Items:         make([]CheckItem, 0, len(keys)),
	}

	for _, key := range keys {
		select {
		case <-runCtx.Done():
			fmt.Fprintf(stderr, "error: aborted before completing checks: %v\n", runCtx.Err())
			return exitInterrupted
		default:
		}

		val, exists := os.LookupEnv(key)
		valid := exists && strings.TrimSpace(val) != ""
		status := "ok"
		if !valid {
			status = "missing_or_empty"
			report.OK = false
		}
		report.Items = append(report.Items, CheckItem{
			Key:     key,
			Present: valid,
			Status:  status,
		})
	}

	report.DurationMs = time.Since(started).Milliseconds()

	if *jsonOut {
		enc := json.NewEncoder(stdout)
		enc.SetIndent("", "  ")
		if err := enc.Encode(report); err != nil {
			fmt.Fprintf(stderr, "error: failed to serialize JSON output: %v\n", err)
			return exitCheckFailed
		}
	} else {
		for _, item := range report.Items {
			fmt.Fprintf(stdout, "%-24s %s\n", item.Key, item.Status)
		}
	}

	if !report.OK {
		fmt.Fprintln(stderr, "hint: export missing variables or supply them via your secret manager")
		return exitCheckFailed
	}
	return exitOK
}

func parseRequiredKeys(csv string) []string {
	var out []string
	seen := make(map[string]struct{})
	for _, raw := range strings.Split(csv, ",") {
		key := strings.TrimSpace(raw)
		if key == "" {
			continue
		}
		if _, dup := seen[key]; dup {
			continue
		}
		seen[key] = struct{}{}
		out = append(out, key)
	}
	return out
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	os.Exit(run(ctx, os.Args[1:], os.Stdout, os.Stderr))
}
```

## CLI Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing CLI modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `go.mod`, `.golangci.yml`, `.golangci.yaml`, target `*.go` files, and CLI architectural gates (`pureRunFunctionWithInjectedStreams`, `deterministicExitCodesAndJsonFlag`, `signalNotifyContextAndTimeout`, `noPanicOnCliUserInputHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/cli/scripts/check-cli.mjs --json
```

*(If this skill was loaded from `.cursor/skills/cli`, `.claude/skills/cli`, `.windsurf/skills/cli`, or `skills/cli`, replace `.agents/skills/cli` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`goCliModuleConfigReady`, `targetFilesFound`, `pureRunFunctionWithInjectedStreams`, `deterministicExitCodesAndJsonFlag`, `signalNotifyContextAndTimeout`, `noPanicOnCliUserInputHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `goCliModuleConfigReady`, `targetFilesFound`, `pureRunFunctionWithInjectedStreams`, `deterministicExitCodesAndJsonFlag`, `signalNotifyContextAndTimeout`, or `noPanicOnCliUserInputHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved CLI manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/cli/scripts/check-cli.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect CLI entrypoint flags, stdout/stderr writers, exit code map, signal handling, and non-TTY behavior before adding or changing commands.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/cli/scripts/check-cli.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
