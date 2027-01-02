---
name: docker
description: "Production container image engineering using BuildKit multi-stage Dockerfiles, digest-pinned base images, deterministic layer caching, credential mounts, non-root distroless runtimes, and `.dockerignore` hygiene. Includes bundled read-only workspace baseline inspector (`node .agents/skills/docker/scripts/check-docker.mjs --json`)."
license: MIT
metadata:
  category: "Containers & Orchestration"
  version: "2.4.4"
---

# Docker

Production container image engineering using BuildKit multi-stage Dockerfiles, digest-pinned base images, deterministic layer caching, credential mounts, non-root distroless runtimes, and `.dockerignore` hygiene.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-docker.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/docker/scripts/check-docker.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/docker/scripts/check-docker.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/docker`, `~/.claude/skills/docker`, `.cursor/skills/docker/scripts/check-docker.mjs`, or `.claude/skills/docker/scripts/check-docker.mjs`, execute `node "<skill-folder-path>/scripts/check-docker.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/docker/scripts/check-docker.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring minimal, secure multi-stage `Dockerfile` builds for Go, Rust, Python, or Node.js production services
- Eliminating root execution, compilers, shells, and leaked build secrets from runtime container images
- Accelerating container build times with BuildKit `--mount=type=cache`, ordered dependency layers, and `.dockerignore`
- Troubleshooting signal handling (`PID 1` SIGTERM forwarding), image bloat, and OCI health checks

## Architecture & Implementation Rules

### 1. Multi-Stage Minimal Runtime & Supply-Chain Digest Pinning
- Separate build toolchains from the runtime stage using named multi-stage builds (`FROM ... AS builder` -> distroless/minimal runtime) so compilers, package managers, and source trees never ship to production.
- Pin every `FROM` base image to an immutable `@sha256:` digest and set `# syntax=docker/dockerfile:1.9` at line 1 so builds remain reproducible across build hosts.
- Drop privileges permanently with an explicit numeric `USER 65532:65532` (`nonroot`) and copy only compiled binaries, CA certificates, and runtime assets with `--chown=65532:65532 --chmod=555`.

### 2. BuildKit Cache Ordering, Signal Handling & Runtime Verification
- Copy lockfiles (`go.mod`/`go.sum`, `package-lock.json`, `uv.lock`) and install dependencies before copying full application source, pairing package caches with `--mount=type=cache` for rapid incremental rebuilds.
- Use exec-form `ENTRYPOINT ["/app/server"]` (never shell-form strings) alongside `STOPSIGNAL SIGTERM` so the service runs as PID 1 and receives graceful shutdown signals directly.
- Scan built images with Trivy/Grype in CI and inspect final layer sizes (`docker history`) to enforce zero Critical/High OS CVEs and predictable image footprints.

### 3. Reference Pattern (`deploy/Dockerfile.api`)

```dockerfile
# syntax=docker/dockerfile:1.9

ARG GO_BUILDER_IMAGE=golang:1.23.4-bookworm@sha256:7c2f9f8e1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d
ARG DISTROLESS_RUNTIME_IMAGE=gcr.io/distroless/static-debian12:nonroot@sha256:1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b

FROM ${GO_BUILDER_IMAGE} AS builder

WORKDIR /src

ENV CGO_ENABLED=0 \
    GOOS=linux \
    GOARCH=amd64

COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod \
    go mod download -x && go mod verify

COPY cmd/ ./cmd/
COPY internal/ ./internal/

ARG BUILD_COMMIT=unknown
ARG BUILD_VERSION=dev

RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/var/cache/go-build \
    GOCACHE=/var/cache/go-build \
    go build -trimpath -mod=readonly \
      -ldflags="-s -w -X main.version=${BUILD_VERSION} -X main.commit=${BUILD_COMMIT}" \
      -o /out/ledger-api ./cmd/ledger-api

FROM ${DISTROLESS_RUNTIME_IMAGE} AS runtime

LABEL org.opencontainers.image.title="ledger-api" \
      org.opencontainers.image.vendor="platform-engineering"

WORKDIR /app

COPY --from=builder --chown=65532:65532 --chmod=555 /out/ledger-api /app/ledger-api

EXPOSE 8080
USER 65532:65532
STOPSIGNAL SIGTERM

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD ["/app/ledger-api", "--healthcheck"]

ENTRYPOINT ["/app/ledger-api"]
```

## Docker Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Docker modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `deploy/Dockerfile.api`, `Dockerfile`, `.dockerignore`, target `*.api, *dockerfile` files, and Docker architectural gates (`digestPinnedMultiStageBuild`, `buildkitCacheMountsAndTrimpath`, `nonRootUidSignalsAndExecEntrypoint`, `noRootUserOrLatestImageTagInDockerfileHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/docker/scripts/check-docker.mjs --json
```

*(If this skill was loaded from `.cursor/skills/docker`, `.claude/skills/docker`, `.windsurf/skills/docker`, or `skills/docker`, replace `.agents/skills/docker` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`dockerfileAndDockerignoreReady`, `targetFilesFound`, `digestPinnedMultiStageBuild`, `buildkitCacheMountsAndTrimpath`, `nonRootUidSignalsAndExecEntrypoint`, `noRootUserOrLatestImageTagInDockerfileHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `dockerfileAndDockerignoreReady`, `targetFilesFound`, `digestPinnedMultiStageBuild`, `buildkitCacheMountsAndTrimpath`, `nonRootUidSignalsAndExecEntrypoint`, or `noRootUserOrLatestImageTagInDockerfileHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Docker manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/docker/scripts/check-docker.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect existing `Dockerfile` stages, `.dockerignore` exclusions, base image digests, and runtime `USER`/`ENTRYPOINT` directives before modifying container builds.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/docker/scripts/check-docker.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
