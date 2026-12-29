# Conversational initialization

Run this setup check before collecting, generating, or publishing anything. The goal is that a first-time user answers normal questions; they should not have to learn variable names or edit a template by hand.

## When to initialize

1. Load the existing local runtime file if present and inspect only whether a CDP endpoint is available. Never print it.
2. Let the topic loader prefer `config/community-topics.local.json` when it exists. Otherwise use the bundled topic file as read-only defaults.
3. Ask only for values that are missing. If the user says to keep defaults, record that choice and continue to the dry run.
4. Do not ask for an AI API key: the default is the agent that invoked this Skill. An external model is an explicit advanced option, not part of first-run setup.

## Questions to ask in plain language

Use one compact turn, adapting to the user's language:

- Which authenticated X browser should I use? Ask for a complete local or remote CDP endpoint. Explain that a remote endpoint may contain a credential and will be stored locally without being echoed.
- What should this account pay attention to? Ask for a one-sentence focus, such as a domain, audience, problem class, or product category.
- Which terms should count as relevant, which should be excluded, and which should require manual review? Suggest that the user can answer “derive these from my focus” instead of listing them.
- What actions are allowed by default (reply, repost, quote, or skip), what language should be used, and should the default reach/risk limits stay conservative?
- Ask for an account handle or brand/link only when the selected workflow needs it. Do not collect unrelated credentials or secrets.
- Do they want Telegram progress notifications? If yes, ask for the Bot token and chat ID, plus a level: completion only (default), start/stage/completion, errors only, or off. Explain that the token is a secret and will be stored locally without being echoed.

Show a short masked summary of the interpreted settings and ask for confirmation before writing them. A single focus sentence is enough; derive a topic key, search queries, and initial signals from it, then let the user correct them.

## What the agent persists

After confirmation, write the following relative to the installed Skill bundle:

- `scripts/.env`: the CDP endpoint, non-secret runtime choices such as agent AI mode, and (when enabled) the Telegram token, chat ID, and notification level. Include the account handle or brand settings only when the user supplied them.
- `config/community-topics.local.json`: a complete user-owned topic file with `defaultTopic`, `topics`, `collect.xQueries`, and the topic's `decision` policy. Keep the bundled file unchanged.

Set restrictive permissions on the local runtime file when the platform permits it. Never put the endpoint, Telegram token, or chat credentials in logs, Slack/Telegram messages, AI request/response artifacts, or the confirmation summary; show only a redacted host/port if useful. The local topic file is ignored by version control and is auto-discovered, so the user does not need to set `COMMUNITY_TOPICS_FILE` or `COMMUNITY_TOPICS` manually.

Do not overwrite an existing local configuration just because a new run starts. If the user asks to change a setting, update only that setting and summarize the resulting policy.

## After initialization

1. Run the relevant collector and decision command with `--dry-run`.
2. Confirm that the rendered X account identity is the intended one and that the collected posts match the configured focus.
3. Present the selected actions and sanitized text for review. Obtain authorization immediately before any live action.
4. If Telegram is enabled, send a short start/stage/completion or terminal-status message through `scripts/pipeline/telegram_notify.js` according to the configured level. Notification failure is non-fatal; never include CDP URLs, tokens, or raw error dumps.
5. If the user asks to verify Telegram during setup, send one test message only after the user confirms the masked settings; report success/failure without exposing the Bot API response.

If the bundle directory is not writable, keep the answers for the current run, explain that persistence was unavailable, and do not ask the user to reverse-engineer environment variables; offer a writable project directory or a later reconfiguration instead.
