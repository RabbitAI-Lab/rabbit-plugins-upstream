# CDP connection

Set `X_CDP_URL` to the complete endpoint accepted by Playwright's `connectOverCDP`.

- Local example: `http://127.0.0.1:9222`
- Remote example: `wss://browser.example/connect?token=...`

The scripts must pass this value unchanged. Do not append account selectors or remove provider-specific parameters. Never log the complete value.

Before a live action, open X and inspect the rendered account identity, URL, visible error or login text, article count, tweet-text count, and relevant action controls. Abort on the wrong account, a login page, an empty shell, or repeated loading errors.

Use a bounded connection timeout and at most one controlled reconnect during preflight. A successful CDP connection does not prove that X rendered correctly.
