# Conversion and Persuasion (`conversion`)

Quotes stay word for word. Write finding statements and sub-item answers in English by default.

This unit covers four research items explaining how the site turns visitors into paying buyers: `conversion.path`, `conversion.above_fold`, `conversion.trust`, and `conversion.intent_match`. All four are deepened in `full` and in `how-it-converts`. **Lead with what actually gets visitors to pay on this site**; use these four to explain the conversion mechanics, not as a rigid landing-page checklist. **When common page blocks (customer logo bars, refund badges, long testimonials) are missing yet the site clearly collects payments, record that as a fact**: they are not required here, so never call them bugs or mistakes. Mobile layout and page speed sit outside current tool coverage; do not guess on them. Read existing findings via `get_site_research` (`detail: "findings"`, filtered by `units`) first. Stop at `@quick` once each main question is grounded from site research plus one or two pages; at `@deep`, check two to four pages across the homepage, top organic/ad landing pages, and pricing/checkout flows and fill every sub-item with original-page evidence.

## conversion.path

- **What to answer**: How a visitor actually becomes a paying buyer, and where the price shows up along the way (`@quick` and `@deep`). `value` is `text`. Deep `sub_items`: `path` (ordered sequence from landing to payment), `price_moment` (exact step where pricing appears).
- **How to research**: Read `pricing.visibility` (required prerequisite) and `hands_on.core_flow` (if recorded) via `get_site_research` (`detail: "findings"`) first. Walk the real visitor path from the main entry page (homepage or top SEO landing page) through first use, sign-up, and checkout. Note whether users try the tool before paying, pay upfront, or book a sales call.
- **Required sources**: `own_site`, `pricing_page`, `browser_test`.
- **Status**: `supported` (`claim_type: "verified"`) when the path and price moment are observed directly; `not_applicable` (`reason`) if purely free/ad-supported with no paid conversion; `uncertain` (`derivation`) if post-signup upgrade steps sit behind sign-in without a browser check; `not_found` (`search_scope`) if entry and pricing pages cannot be read.
- **Pitfalls**: Do not describe only the homepage "Buy" button if most visitors land on free tool or template pages and hit a paywall inside the editor; document the dominant real path.
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e1", "e3", "e11"]`, `value: "Visitors land on free '/labels/*' pages, paste a recipe with no signup, and hit a $19/month Pro modal when clicking 'Download print PDF'; pricing is also linked in the header."`, `sub_items: [{ "id": "path", "answer": "Allergen landing page -> no-signup recipe editor -> print PDF paywall modal -> card checkout.", "evidence": ["e1", "e11"] }, { "id": "price_moment", "answer": "Price is visible upfront in the header modal and appears again at the PDF download click.", "evidence": ["e3", "e11"] }]`, `statement: "example.com converts visitors through a no-signup label editor that opens its $19/month Pro modal on print PDF export."`
- **Acceptance**: `@deep` requires `path` and `price_moment`.

## conversion.above_fold

- **What to answer**: Whether the first screen makes clear who it is for, the problem, the promised result, and the product form, plus main buttons and upfront friction (`@quick` and `@deep`). `value` is `text`. Deep `sub_items`: `clarity` (audience, problem, result, and product form above the fold), `cta_friction` (main CTA copy and upfront friction such as sign-up or card walls).
- **How to research**: Read the homepage hero (and top organic landing page if different) on `own_site`. Check strictly what sits above the fold: audience, problem, outcome, product form (web app, template, download, etc.), main button, and whether clicking it works immediately or demands an account.
- **Required sources**: `own_site`.
- **Status**: `supported` (`claim_type: "verified"`) once the hero and main CTA are checked directly; `not_found` (`search_scope`) if the page fails to load.
- **Pitfalls**: **Missing hero blocks are not bugs.** If a simple tool skips marketing copy and drops visitors straight into a working calculator or editor, record that direct utility layout plainly instead of complaining that it "lacks a proper hero".
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e1"]`, `value: "First screen names small bakeries, promises print-ready FDA labels in 2 minutes, embeds the browser editor, and lets visitors start with no signup."`, `statement: "example.com's first screen names small bakeries, promises 2-minute FDA labels, embeds the editor, and needs no signup."`
- **Acceptance**: `@deep` requires `clarity` and `cta_friction`.

## conversion.trust

- **What to answer**: Which trust signals appear on-site and how key buyer doubts are handled (`@deep` only). `value` is `text`. Deep `sub_items`: `signals` (customer logos, usage numbers, reviews, case studies, guarantees), `objections` (how price, credibility, learning effort, migration, and privacy doubts are handled).
- **How to research**: Inspect the homepage, pricing page, security/privacy links, and FAQ on `own_site` and `pricing_page`. Record what appears and what is absent.
- **Required sources**: `own_site`, `pricing_page`.
- **Status**: `supported` (`claim_type: "verified"`) once main pages are checked; `not_found` (`search_scope`) if site pages are unreachable.
- **Pitfalls**: If a low-ticket ($19/mo) self-serve tool skips company logo walls, case studies, and money-back badges because visitors can test the live editor in 30 seconds before paying, explain that instant try-before-buy stands in for traditional trust blocks; never grade missing logos as a failure.
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e1", "e3"]`, `value: "Shows 3 bakery owner quotes and a privacy note ('recipes stay in your browser until saved'); omits logo bars and refund badges, relying on instant free preview to handle accuracy and learning doubts."`, `sub_items: [{ "id": "signals", "answer": "Three short bakery testimonials and a local-storage note; no logo bar, case studies, or refund badge.", "evidence": ["e1", "e3"] }, { "id": "objections", "answer": "Credibility and learning doubts are handled via instant free live editing; refund and migration terms are not mentioned on-page.", "evidence": ["e1", "e3"] }]`, `statement: "example.com pairs three testimonials with instant try-before-buy to answer buyer doubts, skipping logos and guarantees."`
- **Acceptance**: `@deep` only; requires `signals` and `objections`.

## conversion.intent_match

- **What to answer**: Whether search queries and paid ad promises match the landing pages visitors reach (`@deep` only). `value` is `text`. Deep `sub_items`: `match`.
- **How to research**: Read `search.overview` and `ads.libraries` (both required prerequisites) via `get_site_research` (`detail: "findings"`) first; if auto-collected `ads.libraries` failed or matched the wrong advertiser and has not been retried, retry via `query_data_source` with the exact advertiser `name` or `url`. Pick the top non-branded queries and active ads (if any), then open the exact destination pages on `own_site` to check whether headline, content, and next step match what visitors expected.
- **Required sources**: `our_data`, `own_site`.
- **Status**: `supported` (`claim_type: "verified"`) when top queries/ads and destination pages are compared directly; `uncertain` (`derivation`) if `search.overview` and `ads.libraries` are sparse for a small site; `not_found` (`search_scope`) if neither search/ad records nor landing pages exist.
- **Pitfalls**: Open the actual destination URL from `search.overview` or the ad instead of stopping at the homepage. Call out real mismatches (such as an ad promising "free forever" leading to a card-required trial) alongside tight matches.
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e6", "e8", "e25"]`, `value: "Tight match on organic search: top query 'bakery allergen label template' lands straight on a pre-filled bakery label editor; search ads match Pro PDF pricing accurately."`, `sub_items: [{ "id": "match", "answer": "Top non-branded label queries land straight on pre-filled ingredient editors; active search ads match paid PDF export.", "evidence": ["e6", "e8", "e25"] }]`, `statement: "example.com's top search terms and active ads match their dedicated label and pricing landing pages closely."`
- **Acceptance**: `@deep` only; requires `match`.
