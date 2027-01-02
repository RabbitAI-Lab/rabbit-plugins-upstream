# CLI — Detailed Architecture Guide (Go Standard Library CLI (`flag`, `context`, JSON/Human Streams & Exit Codes))

## 1. Stream Discipline, Deterministic Exit Codes & Machine Output

- Reserve `stdout` exclusively for primary command payloads (plain text or `--json`) and route all logs, warnings, spinners, and usage errors strictly to `stderr` so pipelines (`cmd --json | jq`) never break.
- Assign explicit, documented non-zero exit codes (`0` success, `1` runtime/check failure, `2` invalid CLI usage/flags, `130` interrupted by signal) and preserve them consistently across subcommands.
- Honor `NO_COLOR` (and non-TTY stdout detection) automatically so ANSI escape codes never pollute CI logs, redirected files, or automated tests.
- Keep `--json` schemas versioned and stable (wrapping records in an envelope with `schema_version` and `ok` status) so downstream CI scripts can upgrade without silent field breakage.
- Support `--` end-of-flags termination and `-` stdin markers wherever the CLI operates on filenames or streamed payloads.

## 2. Signal Cancellation, Bounded Execution & Actionable Failure UX

- Bind every command invocation to `signal.NotifyContext` (`os.Interrupt`, `syscall.SIGTERM`) combined with an explicit `--timeout` deadline so hung network or disk calls abort cleanly and flush partial state.
- Fail closed on unknown flags, missing required arguments, or ambiguous subcommands with a concise error message citing the exact invalid flag and a concrete recovery command.
- Prevent interactive prompts from ever blocking non-TTY execution; require `--yes`/`--non-interactive` flags for destructive operations in CI environments.
- Structure the CLI entrypoint as a pure testable `run(ctx, args, stdout, stderr) int` function rather than scattering `os.Exit` calls deep inside business logic.
- Provide shell completion generation (`bash`, `zsh`, `fish`, `powershell`) and fast startup (< 30ms cold start) with zero unintended network calls on `--help` or `--version`.
