# Docker — Detailed Architecture Guide (Dockerfile / BuildKit Multi-Stage, Cache Mounts & Distroless Non-Root Images)

## 1. Multi-Stage Minimal Runtime & Supply-Chain Digest Pinning

- Separate build toolchains from the runtime stage using named multi-stage builds (`FROM ... AS builder` -> distroless/minimal runtime) so compilers, package managers, and source trees never ship to production.
- Pin every `FROM` base image to an immutable `@sha256:` digest and set `# syntax=docker/dockerfile:1.9` at line 1 so builds remain reproducible across build hosts.
- Drop privileges permanently with an explicit numeric `USER 65532:65532` (`nonroot`) and copy only compiled binaries, CA certificates, and runtime assets with `--chown=65532:65532 --chmod=555`.
- Maintain a strict `.dockerignore` excluding `.git`, `.env*`, test artifacts, local build caches, and IDE metadata so context transfers stay small and secrets never enter the build context.
- Pass private registry credentials exclusively via `--mount=type=secret` during `RUN` steps rather than `ARG` or `ENV` so secrets never persist in image history layers.

## 2. BuildKit Cache Ordering, Signal Handling & Runtime Verification

- Copy lockfiles (`go.mod`/`go.sum`, `package-lock.json`, `uv.lock`) and install dependencies before copying full application source, pairing package caches with `--mount=type=cache` for rapid incremental rebuilds.
- Use exec-form `ENTRYPOINT ["/app/server"]` (never shell-form strings) alongside `STOPSIGNAL SIGTERM` so the service runs as PID 1 and receives graceful shutdown signals directly.
- Scan built images with Trivy/Grype in CI and inspect final layer sizes (`docker history`) to enforce zero Critical/High OS CVEs and predictable image footprints.
- For interpreted runtimes requiring a minimal shell or supervisor, bundle `tini` or `dumb-init` to reap zombie processes cleanly when spawning child workers.
- Avoid embedding curl/wget solely for `HEALTHCHECK` in distroless images; provide a built-in binary healthcheck subcommand (`["/app/server", "--healthcheck"]`).
