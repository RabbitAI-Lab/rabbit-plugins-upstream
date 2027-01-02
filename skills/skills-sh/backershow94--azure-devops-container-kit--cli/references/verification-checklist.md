# CLI — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] CLI business logic executes through a pure `run(ctx, args, stdout, stderr) int` function with zero hidden `os.Exit` calls.
- [ ] Every subcommand supports `--json` machine-readable output on `stdout`, diagnostics strictly on `stderr`, and `NO_COLOR`/non-TTY detection.
- [ ] Exit codes (`0`, `1`, `2`, `130`) and `--timeout` cancellation bounds are documented and verified in `--help`.

## 2. Runtime & Reliability Verification

- [ ] End-to-end CLI tests verify invalid flags exit `2`, failing assertions exit `1`, and `stdout` parses cleanly as valid JSON under `--json`.
- [ ] Sending `SIGINT`/`SIGTERM` triggers context cancellation and exits `130` without leaving orphaned child processes or corrupt output.
- [ ] Piping output in a non-interactive CI environment never blocks waiting for TTY input or emits raw ANSI color codes.
