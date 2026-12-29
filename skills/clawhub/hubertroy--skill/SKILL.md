---
name: x-community-automation
description: Run scheduled or ad hoc X community workflows through a local or remote CDP endpoint, with guarded selection, publishing, verification, and reporting.
---

# X Community Automation

Use this skill for X-only collection, reply, repost, quote-post, original-post, or thread-interaction workflows driven through an already authenticated browser session.

## Connection

- Read the CDP endpoint from `X_CDP_URL`. It may be a local endpoint such as `http://127.0.0.1:9222` or a configured remote HTTP/WebSocket endpoint.
- Pass the endpoint to Playwright unchanged. Do not add account-selection query parameters or rewrite unrelated URL parameters.
- Never print the full endpoint because remote URLs may contain credentials.
- After connecting, verify the rendered X account identity before any live action. The endpoint name or URL is not proof of the active account.
- Read [references/cdp-connection.md](references/cdp-connection.md) when configuring or diagnosing the connection.

## First use

On the first invocation, run the conversational setup in [references/initialization.md](references/initialization.md) before collecting or publishing. Ask for the user's CDP endpoint and decision focus in plain language, persist the answers locally, and do not ask the user to edit environment-variable templates. If setup already exists, reuse it and ask only about a requested change.

## Workflow

1. Load the locally persisted runtime settings without printing secrets.
2. Select the user's configured topic; do not assume a fixed industry or audience.
3. Collect fresh candidates from X Home or Search unless the user explicitly supplies a current decision file.
4. For any generation or decision step, use the host-agent AI handoff described in [references/ai-method.md](references/ai-method.md). Do not silently invoke a second model.
5. Inspect the returned decisions and keep only rows that satisfy the configured focus, action, status, risk, reach, and source-anchor gates.
6. Run the exact executor with `--dry-run`. Treat its selected count and sanitized content as authoritative.
7. For live execution, obtain the user's authorization immediately before publishing if it has not already been given for this run.
8. Smoke-test one source in the same CDP session before a delayed batch. Confirm the exact status article and its scoped action control are visible.
9. Publish a small batch with deduplication and a conservative delay. Stop after two equivalent locator or rendering failures.
10. Count success only after source-level verification. A clicked submit control, a generic X URL, or an executor success flag without content verification is not sufficient.
11. Report collected, selected, attempted, verified, skipped, and failed counts separately.
12. If Telegram notifications are configured, send progress and terminal status through `scripts/pipeline/telegram_notify.js`; delivery is best-effort and messages must stay free of CDP URLs and credentials.

## Safety and quality gates

- Never use `--force` merely to overcome stale state or zero selection.
- Require a concrete `sourceAnchor` copied from the source post and confirm it exists in the collected source text.
- Reject replies that are only topically adjacent; the reply must address a specific claim, question, workflow, metric, failure mode, or tradeoff.
- Keep promotional links and product mentions configurable and bounded. When no promotion is requested, remove URLs and configured brand terms before selection, not after posting begins.
- Exclude politics, attacks, adult content, giveaways, financial advice, credential theft, exploits, and other unsafe or high-risk targets by default.
- Do not close the user's persistent browser. Close only pages created by the task and disconnect from CDP.

Read the relevant reference only when needed:

- [references/decision-and-selection.md](references/decision-and-selection.md) for decision schema and batch gates.
- [references/initialization.md](references/initialization.md) for first-run questions and local persistence.
- `config/community-topics.json` for per-user focus and decision policy fields.
- [references/ai-method.md](references/ai-method.md) for the unified host-agent AI request/response method.
- [references/publishing-and-verification.md](references/publishing-and-verification.md) for scoped controls and proof of success.
- [references/failure-recovery.md](references/failure-recovery.md) for repeated rendering or locator failures.
- [references/scheduling-and-reporting.md](references/scheduling-and-reporting.md) for recurring jobs, state, locks, and reports.
- `scripts/pipeline/telegram_notify.js` for optional Telegram progress delivery and notification-level semantics.

## Bundle layout

The distribution bundle contains scripts under `scripts/`, topic configuration under `config/`, and an environment template under `templates/.env.example`. Resolve bundle files relative to the script location. Never distribute a real `.env`, CDP credential, browser session, AI handoff artifact, runtime state, decision output, or log.
