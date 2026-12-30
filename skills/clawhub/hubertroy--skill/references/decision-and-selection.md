# Decision and selection gates

Decision scope comes from `config/community-topics.json`, not from a fixed industry assumption. Set shared thresholds in `decisionDefaults` and override them in a topic's `decision` object. The most useful fields are:

- `focus`: plain-language description of what the account wants to notice;
- `includeSignals`, `excludeSignals`, and `reviewSignals`: phrases that guide selection and review;
- `preferredActions` / `allowedActions`: the actions this topic may produce;
- `minImpressions`, `maxRiskScore`, `maxReplyCharacters`, `maxQuoteCharacters`, and source-anchor word limits;
- `language`, `allowOutOfFocus`, `requireFocusMatch`, and (for the reply executor) `strictSourceMatch`.

If a topic omits `includeSignals` or `excludeSignals`, its existing `positiveSignals` and `negativeSignals` are used. Select a topic with `COMMUNITY_TOPICS` or provide a separate file through `COMMUNITY_TOPICS_FILE`.

A publishable reply row should include the source URL, source text or resolvable source ID, reply content, action, status, risk score, and a concrete source anchor.

Before execution:

1. Require `action=reply` and an explicitly publishable status.
2. Enforce the configured topic or lane without crossing into unrelated subject matter.
3. Require the risk and reach thresholds selected for the campaign.
4. Confirm the source anchor is an exact, non-generic phrase in the source text.
5. Exclude URLs already recorded as verified successes unless the user explicitly requests a retry.
6. Apply link and configured-brand limits to the effective selected batch.
7. Run the executor's dry run and inspect every final reply after sanitization.

Treat `selected: 0` as a real result. Collect new candidates or regenerate decisions; do not bypass gates with `--force`.
