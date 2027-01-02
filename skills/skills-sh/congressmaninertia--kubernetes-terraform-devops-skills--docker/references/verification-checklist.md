# Docker — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every `FROM` stage pins an immutable `@sha256:` digest, uses multi-stage separation, and runs the final runtime as non-root `USER 65532:65532`.
- [ ] `.dockerignore` blocks `.git`, `.env*`, local build directories, and test dumps from entering the Docker build context.
- [ ] `ENTRYPOINT` uses exec JSON form with `STOPSIGNAL SIGTERM` and zero secrets embedded in `ARG` or `ENV` layers.

## 2. Runtime & Reliability Verification

- [ ] `hadolint` passes cleanly and container vulnerability scanning reports zero Critical/High OS package CVEs.
- [ ] Running the container with `--read-only --cap-drop=ALL` boots cleanly and passes its built-in `--healthcheck` probe.
- [ ] Sending `docker stop` delivers `SIGTERM` directly to PID 1 and drains connections cleanly within the grace period.
