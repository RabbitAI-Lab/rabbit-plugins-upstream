# Category and Timing (`category`)

Quotes stay word for word. Write finding statements and sub-item answers in English by default.

This unit covers three research items placing the site in its market: `category.why_now`, `category.history`, and `category.numbers`. `full` deepens all three. Read existing findings via `get_site_research` (`detail: "findings"`, filtered by `units`) first, then check authoritative external sources: reliable trade press, consultancy reports, public-company filings, or investor research. Stop at `@quick` once the main timing or history driver is backed by site research plus one or two pages; at `@deep`, read two to four external pages, fill every sub-item with original-page evidence, and apply strict source checks on market numbers.

## category.why_now

- **What to answer**: What changed that makes this product newly viable or needed now (`@quick` and `@deep`). `value` is `text`. Deep `sub_items`: `trigger` (specific technical, platform, regulatory, cost, or user-behavior shift).
- **How to research**: Read `admission.identity` and (if recorded) `product.core` via `get_site_research` (`detail: "findings"`) to lock down the exact category, then search reliable news, industry research, and community threads for concrete triggers: a new API or capability, a new distribution platform, a legal change (such as updated food-labeling rules), a steep cost drop, or a visible behavior shift. Stop at `@quick` with the main backed shift; tie dated events to user impact at `@deep`.
- **Required sources**: `news`, `industry_research`, `community`.
- **Status**: `supported` (`claim_type: "verified"`) when concrete dated shifts appear in reliable sources; `uncertain` (`derivation`) when the product solves an evergreen need with no clear recent trigger (say that plainly instead of forcing a trend story); `not_found` (`search_scope`) if no timing context can be established.
- **Pitfalls**: Never force an "AI wave" or broad macro narrative onto an evergreen utility; if the category is mature and the site wins on packaging or SEO instead of a new shift, say so directly.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e33"]`, `value: "Expanded state cottage-food laws and updated FDA allergen rules pushed home bakeries toward fast browser label tools instead of lab analysis."`, `statement: "Expanded cottage-food laws and updated allergen rules increased demand for lightweight browser label tools."`
- **Acceptance**: `@deep` requires `trigger`.

## category.history

- **What to answer**: How the category took shape and which turns shaped it (`@quick` and `@deep`). `value` is `text`. Deep `sub_items`: `formation` (category origin and major turning points).
- **How to research**: Search trade press, industry analyses, and public-company overviews to trace the category's main stages (for example, lab testing -> desktop nutrition suites -> single-task browser tools) and turning points (platform launches, major deals, rule changes). Stop at `@quick` with a tight arc; cite dated milestones at `@deep`.
- **Required sources**: `news`, `industry_research`.
- **Status**: `supported` (`claim_type: "verified"`) when key turns are backed by reliable reporting or research; `uncertain` (`derivation`) for brand-new micro-niches lacking history; `not_found` (`search_scope`) when no solid history exists.
- **Pitfalls**: Keep history focused on shifts that explain today's competition; skip textbook padding and company trivia.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e34"]`, `value: "Food labeling shifted from physical lab testing (1990s) to desktop compliance suites (2010s), leaving room after 2020 for simple browser tools aimed at small kitchens."`, `statement: "Food labeling moved from lab tests to desktop suites, opening a post-2020 niche for browser tools for small kitchens."`
- **Acceptance**: `@deep` requires `formation`.

## category.numbers

- **What to answer**: Credible industry numbers with their year, measurement basis, and whether each is an actual figure or a forecast (`@deep` only). `value` is a `list` of `{ metric, value, unit, year, basis, kind }`:
  - `metric` (text): what is measured (e.g., "US specialty food makers", "Global food-labeling software revenue").
  - `value` (number): numeric figure.
  - `unit` (text): exact unit (e.g., `million businesses`, `USD billion`, `percent`).
  - `year` (integer): 4-digit year the figure applies to.
  - `basis` (text): scope, geography, definition, and source tier (explicitly note when a figure is a market-research firm estimate).
  - `kind` (enum): `actual` or `forecast`.
  - Deep `sub_items`: `numbers` (the figures with year and basis), `actual_vs_forecast` (which are actuals vs. forecasts).
- **How to research**: **Follow a strict source hierarchy**:
  1. **Primary tier (preferred)**: free public reports from major consultancies, annual filings/prospectuses of listed comparable companies, government/statistical bureau releases, and public analyses from reputable investment firms.
  2. **Secondary tier (usable with caveat)**: public summary pages of established market-research firms; you may cite them, **but state explicitly in `basis` and `statement` that it is a market-research firm estimate**.
  3. **Disqualified**: generic SEO "Global X Market Size 2026-2032" pages that top web results are often recycled content-farm copies with clashing figures; **never use them**.
- **Required sources**: `industry_research`.
- **Status**: `supported`:
  - `claim_type: "verified"` when every listed figure is a primary-tier actual (audited comparable-company filing or official statistical release);
  - `claim_type: "estimated"` (`derivation`) when citing forecasts or market-research estimates, **or** when a list mixes primary actuals with forecasts/estimates (weakest tier; state clearly in `statement` which figures are verified actuals and which are forecasts/estimates);
  - `not_found` (`search_scope`) when no reliable non-content-farm numbers exist for this niche; never cite market-size spam just to avoid `not_found`.
- **Pitfalls**:
  - **Current-year and future market-size figures are almost always forecasts**: set `kind: "forecast"` and label them clearly.
  - **Conflicting reliable figures**: if two solid sources disagree on the same basis, record both side by side without picking a winner.
  - **Stale figures**: numbers older than 3 years serve only as history, not current market size.
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e35", "e36"]`, `value: [{ "metric": "Listed peer food-compliance software revenue (comparable)", "value": 0.84, "unit": "USD billion", "year": 2025, "basis": "FY2025 annual filing, North America + EU", "kind": "actual" }, { "metric": "Global nutrition-labeling software market", "value": 2.6, "unit": "USD billion", "year": 2026, "basis": "Market-research firm estimate, global SaaS + tools", "kind": "forecast" }]`, `sub_items: [{ "id": "numbers", "answer": "Comparable listed peer reported $0.84B FY2025 revenue; one market-research firm estimates $2.6B globally in 2026.", "evidence": ["e35", "e36"] }, { "id": "actual_vs_forecast", "answer": "FY2025 filing ($0.84B) is actual; 2026 global figure ($2.6B) is a market-research forecast.", "evidence": ["e35", "e36"] }]`, `derivation: "Combined an audited comparable-company actual (verified) with a clearly labeled secondary market-research forecast (estimated), using the weakest tier for the mixed list."`, `statement: "A comparable listed peer posted $0.84B verified FY2025 revenue; a market-research firm forecasts $2.6B globally for 2026."`
- **Acceptance**: `@deep` only; `value` must be a number, `year` an integer, `kind` either `actual` or `forecast`; requires `numbers` and `actual_vs_forecast`.
