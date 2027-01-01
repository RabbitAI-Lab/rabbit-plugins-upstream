# Claude — Detailed Architecture Guide (Python / Anthropic SDK (`anthropic`) Extended Thinking & Tool Loop)

## 1. Extended Thinking Budgets & Exact Thinking-Block Preservation

- Ensure `max_tokens` strictly exceeds `thinking.budget_tokens` (leaving sufficient room for final text or tool JSON) and omit incompatible sampling overrides like `temperature` when extended thinking is active.
- Echo assistant `thinking` and `redacted_thinking` content blocks back verbatim with their original `signature` fields during tool-use continuations so Claude's reasoning chain remains cryptographically valid.
- Isolate reasoning traces from end-user API payloads unless explicitly requested, logging only tokens consumed and high-level trace IDs in standard operational logs.
- Size `thinking.budget_tokens` per task complexity (e.g., 1024-4096 for bounded diagnostics, higher only for offline synthesis) instead of setting maximal budgets on latency-sensitive endpoints.
- Use `client.messages.stream(...)` with `get_final_message()` on long thinking turns (> 10 s) to avoid HTTP proxy idle timeouts while still validating complete structured content blocks.

## 2. Bounded Tool Execution Loops & Strict Tool-Result Contracts

- Cap every multi-turn tool loop with a hard `max_turns` ceiling and return structured `tool_result` blocks (setting `is_error=True` on recoverable tool failures) instead of crashing the entire session.
- Validate every `tool_use.input` dictionary against expected parameter types and bounds before dispatching Python tool handlers, rejecting unknown tool names cleanly.
- Truncate oversized tool output strings to a fixed character budget before appending them to `messages` so verbose command logs never exhaust Claude's context window.
- Maintain an explicit immutable `UsageLedger` summing `input_tokens` and `output_tokens` across every turn in the loop so callers can enforce per-session cost stop-losses.
- Keep tool descriptions crisp, non-overlapping, and parameter-scoped so Claude selects the right tool on turn one without redundant exploration calls.
