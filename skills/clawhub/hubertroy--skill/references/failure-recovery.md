# Failure recovery

If the exact source article or scoped action control times out, inspect the rendered page before retrying. Capture safe diagnostics: final URL, title, visible error text, article count, editor count, and whether the expected status ID appears.

If an inline reply composer is already visible for the intended source, fill and submit that composer directly, then perform exact-source verification.

Stop a delayed executor after two equivalent rendering or locator failures. Preserve the log and state, report the verified prefix separately from failures, and do not repeatedly reconnect through the remaining batch.

Never infer success from elapsed time, a healthy scheduler status, or an HTTP-success response from a reporting webhook.
