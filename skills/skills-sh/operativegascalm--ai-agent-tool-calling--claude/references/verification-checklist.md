# Claude — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `max_tokens` strictly exceeds `thinking.budget_tokens` on every extended-thinking call with no conflicting temperature flags.
- [ ] Assistant `thinking` and `redacted_thinking` blocks retain exact `signature`/`data` attributes across multi-turn tool calls.
- [ ] Every tool loop declares a finite `max_turns` cap and caps serialized `tool_result` outputs to `MAX_TOOL_OUTPUT_CHARS`.

## 2. Runtime & Reliability Verification

- [ ] Mocked multi-turn tool responses replay thinking signatures cleanly and terminate with `stop_reason == 'end_turn'`.
- [ ] Unknown tools or raising tool handlers emit `is_error: True` tool results instead of aborting the loop with unhandled exceptions.
- [ ] Runaway tool loops halt deterministically at `max_turns` with complete `UsageLedger` token totals.
