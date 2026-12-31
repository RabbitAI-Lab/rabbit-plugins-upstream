# Scheduling and reporting

Recurring jobs should discover the bundle root from the runner's own location, load `X_ENV_FILE` or `scripts/.env`, use a stable lock in `${TMPDIR:-/tmp}`, and write state beneath the bundle's `data/` directory unless configured otherwise.

With the default `X_AI_MODE=agent`, a scheduled command may exit with code `75` while waiting for the invoking agent to complete the AI request/response handoff. Treat that as pending work, not a publish failure; a fully unattended runner must explicitly opt into a configured external AI mode.

Keep one active schedule per account and workflow lane. Avoid overlapping jobs that share the same decision or state files.

Reports should distinguish:

- collected candidates;
- generated and publishable decisions;
- executor-selected and attempted rows;
- source-verified successes;
- skipped or rejected rows;
- failed or unverified attempts;
- bounded link or configured-brand counts.

Send reports only after reconciling executor output with persisted verification state. Never include the CDP endpoint, API keys, cookies, Telegram credentials, or raw environment values.

When Telegram notifications are configured, use `scripts/pipeline/telegram_notify.js` as the single delivery boundary. The wrapper should send a short start message only for `progress`/`all`, and a terminal `completed`, `pending`, `skipped`, or `failed` message for `completion` and above. Notification failures are best-effort and must not change the X workflow result. The notifier redacts CDP URLs and bot-like tokens before sending and never prints the Bot API response body.
