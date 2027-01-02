# Product and Releases (`product`)

Quotes stay word for word. Write finding statements and sub-item answers in English by default.

This unit covers five research items: `product.core`, `product.pitch`, `product.surfaces`, `product.diff` (`@deep` only), and `product.cadence`. `quick` requires only `product.core@quick`; `full` deepens all five. Expect to read two to four pages: homepage, feature and pricing pages, changelog or product blog, and app store listings if present. Always pass `detail: "findings"` (and `units` when helpful) to `get_site_research`, since default `detail: "gaps"` returns coverage only. Stop at `@quick` once the main question is grounded from site research plus one or two pages; at `@deep`, fill every sub-item with original-page evidence on `found` and `inferred` sub-items.

## product.core

- **What to answer**: Core features and whether each is paid (`@quick` and `@deep`). `value` is a `list` of `{ feature, paid }` (`paid` is boolean). Deep `sub_items`: `features` (core capabilities), `free_vs_paid` (which core features are free vs. paid).
- **How to research**: Read `pricing.plans` and `hands_on.core_flow` via `get_site_research` (`detail: "findings"`) if already recorded (neither is a strict prerequisite), then read the site's feature overview and pricing table. Stop at `@quick` once core features and the free/paid split are clear from one or two pages; at `@deep`, verify free-vs-paid status for each core feature and match it against hands-on behavior.
- **Required sources**: `own_site`, `pricing_page`, `browser_test`.
- **Status**: `supported` (`claim_type: "verified"`) when features and paid flags are confirmed on-site or hands-on; `uncertain` (`derivation`) when free vs. paid status sits behind sign-in; `not_found` (`search_scope`) when product features are completely behind sign-in.
- **Pitfalls**: List only the core features users actually show up for (a single-purpose tool may have one or two, a broader product several); skip minor marketing bullets. When marketing copy clashes with hands-on testing, report what actually worked and note the gap.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e1", "e3"]`, `value: [{ "feature": "Browser recipe nutrition calculator", "paid": false }, { "feature": "Print-ready FDA/CFIA PDF export", "paid": true }, { "feature": "Batch ingredient scaling", "paid": true }]`, `statement: "example.com's core features are a free recipe nutrition calculator plus paid print-ready PDF export and batch scaling."`
- **Acceptance**: Each item uses `feature` (text) and `paid` (boolean); `@deep` requires `features` and `free_vs_paid`.

## product.pitch

- **What to answer**: What the site sells in one line and the result it promises (`@quick` and `@deep`). `value` is `text`. Deep `sub_items`: `pitch` (one-line summary of what it sells), `promise` (the concrete result promised).
- **How to research**: Read `admission.identity` via `get_site_research` (`detail: "findings"`, `units: ["admission"]`) first for the baseline one-line summary, then read the homepage above the fold (headline, subheadline, main button). Stop at `@quick` once the hero makes clear what it sells and promises; at `@deep`, separate the literal `pitch` from the concrete `promise` with original-page evidence on each sub-item.
- **Required sources**: `own_site`.
- **Status**: `supported` (`claim_type: "verified"`) when clear on the homepage; `uncertain` (`derivation`) if copy is vague or inconsistent across entry pages; `not_found` (`search_scope`) if the homepage fails to load or hides behind sign-in.
- **Pitfalls**: Skip empty slogans ("Transform your workflow"); state plainly what the product is and what result it promises. Put plain-language restatements only in `value`, `sub_items`, and `statement`; keep the evidence `quote` verbatim in the source page's original language.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e1"]`, `value: "Browser nutrition-label builder for small bakeries promising print-ready FDA labels in under two minutes."`, `statement: "example.com pitches a browser nutrition-label builder promising print-ready FDA labels in under two minutes."`
- **Acceptance**: `@deep` requires `pitch` and `promise`.

## product.surfaces

- **What to answer**: Every product surface and platform it runs on (`@quick` and `@deep`). `value` is a `list` of `{ form, url }`, where `form` is one of `web_app`, `ios_app`, `android_app`, `browser_extension`, `desktop_app`, `api`, `plugin`, `templates`, `course`, `newsletter`, `directory`, `content_site`, `community`, `marketplace`, `service`, or `physical_product`. Deep `sub_items`: `surfaces`.
- **How to research**: Read `store.metrics`, `store.pricing`, and `store.versions` via `get_site_research` (`detail: "findings"`, `units: ["store"]`) first to verify live mobile apps. Then inspect header, footer, downloads, docs, and extension links. Fill `url` with the live `http://` or `https://` URL whenever a surface has its own public page or store listing. Stop at `@quick` once store listings and primary homepage surfaces are verified; at `@deep`, confirm each listed URL leads to a live product instead of a waitlist or dead link.
- **Required sources**: `own_site`, `app_store`.
- **Status**: `supported` (`claim_type: "verified"`) when active surfaces and URLs are confirmed; `not_found` (`search_scope`) if unreachable with no store listings.
- **Pitfalls**: List `ios_app` or `android_app` only when a live app store listing exists (confirmed via store data in site research or the real store URL); never trust homepage badges alone or link to a marketing page as the store URL.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e1", "e7", "e19"]`, `value: [{ "form": "web_app", "url": "https://app.example.com" }, { "form": "ios_app", "url": "https://app-store.example/app/example-labels/id000000000" }, { "form": "templates", "url": "https://example.com/labels" }]`, `statement: "example.com runs a web app, a live iOS app on the app store, and an allergen-label template library."`
- **Acceptance**: `form` must match one of the 16 enum values; the server checks `url` format only (`http://` or `https://`, no whitespace), and every surface with a public page or store listing must include its live `url`; `@deep` requires `surfaces`.

## product.diff

- **What to answer**: What it does that rivals do not, and what it leaves out that rivals include (`@deep` only). `value` is `text`. Deep `sub_items`: `unique` (capabilities rivals lack), `left_out` (standard rival capabilities omitted here).
- **How to research**: Read `rivals.list` and `product.core` via `get_site_research` (`detail: "findings"`, `units: ["rivals", "product"]`) first (both required prerequisites). Compare features directly against each rival's product and docs pages so every addition and omission is checked on both sides.
- **Required sources**: `own_site`, `rival_sites`.
- **Status**: `supported` (`claim_type: "verified"`) when additions and omissions are verified on both sides; `uncertain` (`derivation`) when rival features sit behind sales demos; `not_found` (`search_scope`) when no comparable public docs were found.
- **Pitfalls**: Do not trust the target site's "Us vs. Rival" comparison table without checking each rival's own pages. Deliberate omissions (such as dropping wholesale inventory or multi-plant ERP workflows) are often the real edge. Attach evidence from both sides to `unique` and `left_out`.
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e1", "e21", "e22"]`, `value: "Offers no-signup recipe paste with local browser autosave; leaves out warehouse inventory, supplier lot tracking, and multi-plant roles found in Rival A and Rival B."`, `sub_items: [{ "id": "unique", "status": "found", "answer": "No-signup recipe paste with local autosave, which neither Rival A nor Rival B offers without an account.", "evidence": ["e1", "e21", "e22"] }, { "id": "left_out", "status": "found", "answer": "Omits warehouse inventory, supplier lot tracking, and multi-plant roles included in Rival A and Rival B.", "evidence": ["e1", "e21", "e22"] }]`, `statement: "example.com lets bakers paste recipes with no signup while leaving out warehouse inventory and lot tracking from Rival A and Rival B."`
- **Acceptance**: `@deep` only; requires `unique` and `left_out` with evidence from both sides.

## product.cadence

- **What to answer**: Release rhythm, whether updates deepen the core workflow or spread out, and how fast it adopts new model or platform releases (`@quick` and `@deep`). `value` is `text`. Deep `sub_items`: `cadence`, `direction`, `follow_speed`.
- **How to research**: Read `store.versions` via `get_site_research` (`detail: "findings"`, `units: ["store"]`) first when mobile apps exist. Then check the changelog, release notes, product blog, and founder posts. Stop at `@quick` with observed shipping rhythm and latest release date; review the last 6-12 months of releases at `@deep` to judge `direction` and `follow_speed`.
- **Required sources**: `own_site`, `app_store`, `founder_accounts`.
- **Status**: `supported` (`claim_type: "verified"`) when dated release notes exist; `uncertain` (`derivation`) if only undated marketing posts exist; `not_found` (`search_scope`) when no dated release trail exists. At `@deep`, if relevant platform or model releases occurred but no dated evidence shows follow speed after checking all three required sources, mark `follow_speed` `status: "not_found"` and include finding-level `search_scope` listing all three required `source_types` (`own_site`, `app_store`, `founder_accounts`) plus `queries`.
- **Pitfalls**: Separate real product releases from SEO or marketing blog posts. If new AI models or platform APIs are not central to the product, state that plainly in `follow_speed` instead of forcing a rating.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e13"]`, `value: "Ships updates about twice a month (latest 2026-10-14), deepening label presets and allergen rules rather than adding unrelated modules."`, `statement: "example.com ships roughly twice monthly (latest 2026-10-14), deepening label presets and allergen checks."`
- **Acceptance**: `@deep` requires `cadence`, `direction`, and `follow_speed`.
