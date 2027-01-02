---
name: golang
description: "Production Go 1.23+ backend service engineering covering `http.Server` timeout hardening, `context.Context` deadline propagation, bounded `errgroup` fanout, wrapped errors, and graceful drain. Includes bundled read-only workspace baseline inspector (`node .agents/skills/golang/scripts/check-golang.mjs --json`)."
license: MIT
metadata:
  category: "Systems & Concurrent Backend Languages"
  version: "2.4.4"
---

# Go (Golang)

Production Go 1.23+ backend service engineering covering `http.Server` timeout hardening, `context.Context` deadline propagation, bounded `errgroup` fanout, wrapped errors, and graceful drain.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-golang.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/golang/scripts/check-golang.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/golang/scripts/check-golang.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/golang`, `~/.claude/skills/golang`, `.cursor/skills/golang/scripts/check-golang.mjs`, or `.claude/skills/golang/scripts/check-golang.mjs`, execute `node "<skill-folder-path>/scripts/check-golang.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/golang/scripts/check-golang.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Hardening Go `net/http` servers with `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, and `IdleTimeout`
- Bounding parallel downstream RPC calls with `golang.org/x/sync/errgroup` (`g.SetLimit`) and derived `context.WithTimeout`
- Wrapping and inspecting errors idiomatically using `fmt.Errorf("...: %w", err)`, `errors.Is`, and `errors.As`
- Implementing zero-leak goroutine shutdown via `signal.NotifyContext` and `srv.Shutdown(shutdownCtx)`
- Eliminating data races, unbuffered channel deadlocks, and unbounded `http.DefaultClient` calls in Go services
- Emitting structured JSON observability logs using the standard library `log/slog` package

## Architecture & Implementation Rules

### 1. Context Deadlines, Bounded errgroup Fanout & Zero Goroutine Leaks
- Pass `ctx context.Context` as the first parameter of every I/O function and derive per-call deadlines with `context.WithTimeout` paired immediately with `defer cancel()`.
- Bound parallel fanout goroutines with `errgroup.WithContext(ctx)` and `g.SetLimit(n)` so burst traffic cannot spawn tens of thousands of concurrent RPCs.
- Never fire background goroutines without an explicit ownership lifecycle and cancellation channel; always verify `ctx.Err()` before starting expensive work.
- Configure explicit `http.Server` timeouts (`ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, `IdleTimeout`) and never use `http.ListenAndServe` or `http.DefaultClient` in production.

### 2. Error Wrapping Semantics, Structured slog & Small Interfaces
- Wrap errors with actionable operation context via `fmt.Errorf("fetch balance %s: %w", id, err)` and inspect sentinel/typed failures exclusively through `errors.Is` and `errors.As`.
- Define narrow consumer-side interfaces (1-3 methods) where needed instead of exporting bloated producer-side service interfaces.
- Use `log/slog` with structured key-value attributes (`slog.String`, `slog.Int`, `slog.Duration`) and avoid `fmt.Sprintf` log formatting on hot paths.
- Preallocate slices with known lengths (`make([]T, len(in))`) so concurrent indexed writes avoid mutex contention and repeated reallocations.

### 3. Reference Pattern (`internal/server/fanout_handler.go`)

```go
package server

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"time"
	"golang.org/x/sync/errgroup"
)

type BalanceFetcher interface {
	FetchMinorUnits(ctx context.Context, accountID string) (int64, error)
}

type FanoutHandler struct {
	fetcher     BalanceFetcher
	logger      *slog.Logger
	maxParallel int
	callTimeout time.Duration
}

func NewFanoutHandler(fetcher BalanceFetcher, logger *slog.Logger) *FanoutHandler {
	return &FanoutHandler{fetcher: fetcher, logger: logger, maxParallel: 8, callTimeout: 2 * time.Second}
}

func (h *FanoutHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	var req struct{ AccountIDs []string `json:"account_ids"` }
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || len(req.AccountIDs) == 0 || len(req.AccountIDs) > 50 {
		http.Error(w, "invalid account_ids batch", http.StatusBadRequest)
		return
	}
	totals, err := h.Aggregate(r.Context(), req.AccountIDs)
	if err != nil {
		status := http.StatusBadGateway
		if errors.Is(err, context.DeadlineExceeded) { status = http.StatusGatewayTimeout }
		h.logger.WarnContext(r.Context(), "balance fanout failed", slog.Any("err", err))
		http.Error(w, "upstream aggregation failed", status)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"balances": totals})
}

func (h *FanoutHandler) Aggregate(parent context.Context, ids []string) ([]int64, error) {
	ctx, cancel := context.WithTimeout(parent, h.callTimeout)
	defer cancel()
	out := make([]int64, len(ids))
	g, gctx := errgroup.WithContext(ctx)
	g.SetLimit(h.maxParallel)
	for i, id := range ids {
		g.Go(func() error {
			val, err := h.fetcher.FetchMinorUnits(gctx, id)
			if err != nil { return fmt.Errorf("fetch account %s: %w", id, err) }
			out[i] = val
			return nil
		})
	}
	return out, g.Wait()
}

func NewHardenedServer(addr string, handler http.Handler) *http.Server {
	return &http.Server{
		Addr: addr, Handler: handler, ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout: 10 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second,
	}
}
```

## Go (Golang) Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Go (Golang) modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `go.mod`, `go.sum`, `.golangci.yml`, target `*.go` files, and Go (Golang) architectural gates (`maxBytesReaderAndHardenedHttpServer`, `boundedErrgroupWithContextAndTimeout`, `errorWrappingErrorsIsAndSlogContext`, `noDefaultHttpListenAndServeWithoutTimeoutsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/golang/scripts/check-golang.mjs --json
```

*(If this skill was loaded from `.cursor/skills/golang`, `.claude/skills/golang`, `.windsurf/skills/golang`, or `skills/golang`, replace `.agents/skills/golang` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`golangModAndErrgroupReady`, `targetFilesFound`, `maxBytesReaderAndHardenedHttpServer`, `boundedErrgroupWithContextAndTimeout`, `errorWrappingErrorsIsAndSlogContext`, `noDefaultHttpListenAndServeWithoutTimeoutsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `golangModAndErrgroupReady`, `targetFilesFound`, `maxBytesReaderAndHardenedHttpServer`, `boundedErrgroupWithContextAndTimeout`, `errorWrappingErrorsIsAndSlogContext`, or `noDefaultHttpListenAndServeWithoutTimeoutsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Go (Golang) manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/golang/scripts/check-golang.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `go.mod`, `http.Server` timeout initialization, and goroutine ownership boundaries before modifying Go request handlers.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/golang/scripts/check-golang.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
