# Demand and trend evidence

For every shortlisted term and every term explicitly submitted for demand evaluation, request the exact phrase in the matching Semrush region and check its own Google Trends series. Do not replace an absent term with a close variant. Preserve zero for each returned metric, including CPC. Label missing values unknown. Record the user's low-volume threshold or describe the shortlist comparison used. Do not impose a universal threshold.

## Choose windows

Use the typed `google_trends.time_range` option when supported. Honor explicit ranges first, including a single requested window. Choose one pair per decision within budget.

| Question | Recent window | Context |
|---|---|---|
| Regular demand and seasonality | `past_90_days` | `past_12_months` |
| Low, zero or missing volume | `past_30_days` | `past_90_days` |
| New feature, term or launch | `past_7_days` | `past_30_days` |
| Breaking interest | `past_day` | `past_7_days` |

Use `past_5_years` only for longer cycles. For overlapping cases choose the question the user needs answered. When one call is available, prioritize the requested or recent window and mark the comparison pending. With legacy-only access use only the returned date range, label missing windows unsupported and avoid claims about unobserved periods.

## Read the series

- Record actual bounds, timezone, granularity, total points, valid points, missing points, partial periods and limitations per window. Keep UTC timestamps intact. Do not invent hours from dates. Distinguish observation date from data period.
- Treat explicit missing flags, nulls and absent values as missing. Count numeric zero as observed unless explicitly flagged missing. Older snapshots can omit flags. Never fill gaps with zero. Exclude known incomplete trailing intervals from direction estimates and state how many were excluded.
- Failed means unverified. Completed with no points means unknown. Fewer than half valid means insufficient coverage. Even above half, withhold direction for gaps concentrated in the comparison period, a lone usable interval or irregular sampling without comparable bins.
- Within **each** window compare equal-duration recent and preceding complete periods with the same cadence and weekday mix where feasible. Report dates, valid counts and mean index for both halves, or state why comparison is unsafe. Avoid percentage growth from zero. Check whether a spike accounts for the apparent rise. Never compare absolute levels from independently normalized windows.
- Label sustained interest, possible acceleration, seasonal pattern, one-off spike, flat observed index or inconclusive. A single peak cannot establish a trend. Low or absent volume with sustained recent interest can justify a limited experiment. A flat zero series cannot prove no demand. A missing required Trends check leaves demand unresolved.
