# Who Uses It and For What (`audience`)

Quotes stay word for word. Write finding statements and sub-item answers in English by default.

This unit covers five research items defining the real user base, job to be done, prior alternatives, payment motive, and buyer type: `audience.job`, `audience.replaced`, `audience.motive`, `audience.claimed_vs_actual`, and `audience.payer`. `full` deepens all five. Read existing findings via `get_site_research` (`detail: "findings"`, filtered by `units`) first, then inspect two to four pages across the homepage, pricing, community threads, and review profiles. Stop at `@quick` once the main question is answered from site research plus one or two pages; fill every sub-item with original-page evidence at `@deep`.

## audience.job

- **What to answer**: The situation and trigger that send people to the product, and the job they want finished (`@quick` and `@deep`). `value` is `text`. Deep `sub_items`: `trigger` (what prompts use), `job` (the task users want done).
- **How to research**: Read the posts in `social.site_mentions` and the reviews in `reviews_data.ratings` first (`query_data_source`, no `items`), then inspect homepage/use-case pages alongside community posts and reviews showing when and why users opened the product. Stop at `@quick` with the core job and trigger; separate `trigger` and `job` with user-backed quotes at `@deep`.
- **Required sources**: `own_site`, `community`, `review_sites`.
- **Status**: `supported` (`claim_type: "verified"`) when real user reports back the trigger and job (or site use cases line up cleanly with user feedback); `uncertain` (`claim_type: "self_reported"`, with `derivation`) when only landing-page copy exists with no independent user voice; `not_found` (`search_scope`) if neither clarifies the job.
- **Pitfalls**: **When landing-page claims and real users disagree on the scenario, trust real users** and note the gap (expanded in `audience.claimed_vs_actual` at `@deep`). Skip generic jobs ("work faster"); name the concrete task ("print FDA-ready allergen labels right before packing weekend bakery boxes").
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e1", "e11"]`, `value: "Trigger: launching a new baked good for local shops and needing compliant packaging. Job: paste a recipe and print FDA-ready nutrition and allergen labels in minutes."`, `statement: "Small bakeries open example.com before packaging a new item to print compliant nutrition and allergen labels quickly."`
- **Acceptance**: `@deep` requires `trigger` and `job`.

## audience.replaced

- **What to answer**: What users used or did before switching to this product (`@quick` and `@deep`). `value` is a `list` of `{ name, kind }`, where `kind` is `manual_work`, `older_tool`, `rival`, or `not_done`. Deep `sub_items`: `before`.
- **How to research**: Check the posts in `social.site_mentions`, reviews, and "switched from" or "before using X" community threads; treat the site's own comparison copy only as a lead to check against users.
- **Required sources**: `community`, `review_sites`, `own_site`.
- **Status**: `supported` (`claim_type: "verified"`) when user posts or reviews name prior habits/tools; `uncertain` (`derivation`) when inferred only from the site's marketing; `not_found` (`search_scope`) when no prior workflow appears.
- **Pitfalls**: Separate `manual_work` (hand-calculating spreadsheets/Word templates), `older_tool` (legacy desktop software), `rival` (direct modern competitor), and `not_done` (task previously skipped).
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e11", "e18"]`, `value: [{ "name": "Hand-calculated nutrition spreadsheets", "kind": "manual_work" }, { "name": "Rival A", "kind": "rival" }]`, `statement: "Bakeries mostly replaced hand-calculated nutrition spreadsheets and Rival A with example.com."`
- **Acceptance**: `kind` must be `manual_work`, `older_tool`, `rival`, or `not_done`; `@deep` requires `before`.

## audience.motive

- **What to answer**: The primary reason people pay (`@quick` and `@deep`). `value` is an `enum`: `save_time`, `make_money`, `save_money`, `reduce_risk`, `compliance`, `entertainment`, or `identity`. Deep `sub_items`: `evidence` (why people pay, in users' own words).
- **How to research**: Check reviews, forums, and upgrade comments for what made buyers pay (time saved, revenue gained, cheaper than an incumbent, avoiding errors, legal compliance, fun, or status).
- **Required sources**: `community`, `review_sites`, `own_site`.
- **Status**: `supported` (`claim_type: "verified"`) when independent user statements point clearly to one main motive; `uncertain` (`derivation`) when users split evenly across motives or only marketing copy exists; `not_applicable` (`reason`) if completely free with no paid option; `not_found` (`search_scope`) when payment motives cannot be observed.
- **Pitfalls**: Pick the single primary payment driver from the 7-value enum; do not guess `make_money` when buyers actually pay for `compliance`, `save_time`, or `save_money` vs. a pricier suite.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e11"]`, `value: "compliance"`, `statement: "Small bakeries pay for example.com mainly to meet FDA nutrition and allergen labeling rules without hiring a lab."`
- **Acceptance**: `value` must match one of the 7 enum values; `@deep` requires `evidence`.

## audience.claimed_vs_actual

- **What to answer**: Who and what the site claims to serve vs. who actually uses it and where the two differ (`@deep` only). `value` is `text`. Deep `sub_items`: `claimed`, `actual`, `gap`.
- **How to research**: Compare homepage/use-case copy (`own_site`) against actual user signals: reviewer roles/industries (`review_sites`), active forums (`community`), geo/device splits from `traffic.geo_device` (`our_data`, via `get_site_research` with `detail: "findings"`), and ad copy in `ads.libraries`.
- **Required sources**: `own_site`, `community`, `review_sites`, `our_data`.
- **Status**: `supported` (`claim_type: "estimated"` with `derivation` when citing estimated `traffic.geo_device` splits; `claim_type: "verified"` when relying only on site copy, reviews, community posts, and ads without traffic-share estimates; when both match, state "no major gap" in `gap`); `uncertain` (`derivation`) when actual user identity is sparse; `not_found` (`search_scope`) when user identity cannot be observed.
- **Pitfalls**: Do not invent a gap where none exists; equally, catch clear mismatches (such as a site pitched to "food manufacturers" whose actual buyers are home cottage bakers, or strong mobile/regional skew in `traffic.geo_device`).
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e1", "e5", "e11"]`, `value: "Homepage pitches 'food manufacturers and co-packers', while reviewers and Reddit threads are mostly home cottage bakers in the US and Canada (estimated 78% desktop)."`, `sub_items: [{ "id": "claimed", "answer": "Homepage targets 'food manufacturers and co-packers' needing compliant labels.", "evidence": ["e1"] }, { "id": "actual", "answer": "Reviewers and forum posters are mainly home bakers and small cafes; traffic.geo_device estimates 78% desktop in US/CA.", "evidence": ["e5", "e11"] }, { "id": "gap", "answer": "Real adoption sits down-market with home bakers rather than industrial co-packers.", "evidence": ["e1", "e11"] }]`, `derivation: "Claimed audience and baker usage come from own_site and community reviews; the 78% desktop split comes from estimated traffic.geo_device data."`, `statement: "example.com markets to food manufacturers, while observed users are mostly home bakers (estimated 78% desktop)."`
- **Acceptance**: `@deep` only; requires `claimed`, `actual`, and `gap`.

## audience.payer

- **What to answer**: Who pays (`b2b`, `b2c`, or `both`) and whether the user and buyer are the same person (`@quick` and `@deep`). `value` is an `enum`: `b2b`, `b2c`, or `both`. Deep `sub_items`: `segment` (who pays and main customer type), `user_vs_buyer` (whether users and buyers match and who decides).
- **How to research**: Check pricing tiers (team/seat plans, VAT/invoice billing, procurement copy), homepage framing, and user comments showing whether buyers pay personally or through a company. **Classify strictly by purpose of use, not payment card**: freelancers, creators, and solo shop owners paying personally for a business tool count as `b2b`. For free sites with no paid tiers, classify the target user base.
- **Required sources**: `pricing_page`, `own_site`, `community`.
- **Status**: `supported` (`claim_type: "verified"`) when pricing and user context clearly establish `b2b`, `b2c`, or `both`; `uncertain` (`derivation`) when mixed personal/work use lacks breakdown; `not_found` (`search_scope`) if uninspectable.
- **Pitfalls**: Do not label a solo-business tool `b2c` just because owners pay on a personal card. Separate end-user vs. buyer clearly in `user_vs_buyer`.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e3", "e11"]`, `value: "b2b"`, `statement: "example.com is b2b: solo cottage bakers pay personally for commercial food labeling, acting as both user and buyer."`
- **Acceptance**: `value` must be `b2b`, `b2c`, or `both`; `@deep` requires `segment` and `user_vs_buyer`.
