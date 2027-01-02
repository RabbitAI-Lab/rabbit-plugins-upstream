# Host Judgments (`judgment`)

Quotes stay word for word. Write finding statements and sub-item answers in English by default.

This file defines the four host-run judgments evaluated after research finishes: `top_dependency.fact` and `build_time.estimate` (from `quick` onward), `direction_verdict.verdict` (in `full` and `is-there-room`), and the five-dimension scorecard (`scores.demand`, `scores.growth`, `scores.entry`, `scores.playbook`, `scores.build`: `@deep` in `full`). Save every judgment via `record_findings` (`card` `judgments`). Stop at `@quick` once the main question is answered from recorded quick findings; at `@deep`, fill every listed sub-item with permanent site research evidence IDs.

## Contents

- Shared judgment rules
- top_dependency.fact
- build_time.estimate
- direction_verdict.verdict
- Scorecard rules
- scores.demand
- scores.growth
- scores.entry
- scores.playbook
- scores.build

## Shared judgment rules

- **Read only from site research**: once research has settled, go by the overview: every answer, its basis and its weak spots. You read it as the cards came back; read it whole again (`get_site_research` with `detail` `overview`, without `since`) only when those answers are no longer in your context. Open a finding in full (`detail` `findings` with `questions`) only where the line does not settle the point. Weigh every required input instead of picking one, and add no web claims of your own.
- **Weak inputs**: contradicting answers are settled before you judge on them. An input marked `source_failed`, `self_reported_only` or `exhausted` counts for less; say so in `derivation`, and when it was the deciding one, do not judge around it.
- **Judge again when an input changes**: `outdated_judgments` in the overview lists judgments made on answers that were replaced since. Send the new one with its `base_version`.
- **Where scores appear**: saved reports draw the scorecard from site research (`include_scorecard`); never copy scores into prose.
- **Evidence IDs and `derivation`**: attach the **permanent server-assigned evidence IDs (`e12`)** carried by the underlying findings you relied on in both `evidence` and `sub_items[].evidence`; **never cite temporary `ref` IDs (such as `q1` or `obs_flow_1`) from earlier `record_findings` calls**. In `derivation`, state which prerequisite research items you relied on and how the judgment follows.
- **`claim_type`**: `build_time.estimate`, `direction_verdict.verdict`, and all five `scores.*` always use `claim_type: "estimated"` (so `derivation` is always required). `top_dependency.fact` inherits `claim_type` from its exposure fact (`estimated` when relying on estimated data like `traffic.channels`; `verified` when relying on verified primary records like official store fees). Any `uncertain` finding weighing conflicting sides uses the weakest tier among the sides relied on (`verified` > `self_reported` > `estimated`).
- **Server-owned judgments**: do not judge revenue (`revenue.estimate`, `revenue.fact`) or growth engine and site type (`engine.primary`, `engine.site_type`) here; call `run_site_judgment` for those.
- **Acceptance**: `@quick` needs `level: "quick"`, main answer, and >=1 permanent `e<N>` evidence ID (omit `sub_items`); `@deep` needs every registry `sub_items` ID with `answer`, `status` (`"found"` default, `"inferred"`, or `"not_found"`), and >=1 permanent `e<N>` ID on `found` and `inferred` sub-items. `derivation` is required when `status` is `uncertain`, `claim_type` is `estimated`, or any sub-item is `inferred`; `search_scope` is required when `status` is `not_found` or any sub-item is `not_found` (listing every required source type in registry `sources`, else `INVALID_ARGUMENTS`); `not_applicable` needs `reason`. `refuted` rarely applies to host judgments. `value` must match the registry schema.

## top_dependency.fact

- **What to answer**: The single dependency with the biggest business impact, its category, and factual exposure (`@quick` and `@deep`). `value`: `text`. Deep `sub_items`: `target` (the single biggest dependency), `kind` (`search`, `social_platform`, `app_store`, `marketplace`, `paid_ads`, `ai_model`, `partner`, `key_person`, or `other`), `exposure` (verifiable number or concrete fact).
- **Inputs and method**: Read `traffic.channels`, all four `deps.*` findings, and `team.channels` (if recorded). Compare acquisition channels, upstream models/APIs, stores, payment rails, partners, and key people; pick the **one** dependency whose loss hits hardest and state its exposure factually.
- **Required sources**: `our_data`, `platform_policies`.
- **Status**: `supported` when site research establishes the biggest dependency. **When two dependencies are close, pick the one with deeper exposure for `target` and record `status: "supported"` normally; do not downgrade to `uncertain` on a tie** (mention the runner-up in `statement` or `derivation`). Match `claim_type` to the exposure source (`estimated` + `derivation` when citing estimated data like `traffic.channels`; `verified` for primary records like official store fees; `self_reported` for operator self-reports). Use `uncertain` (`derivation`) only when key inputs are missing or contradictory; `not_found` (`search_scope`) if inputs are absent.
- **Pitfalls**: Pick **one** dependency only. Give concrete exposure facts ("an estimated ~64% of visits come from organic search"), never risk adjectives ("high risk"). Use exact `kind` tokens.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e5"]`, `value: "Organic search (kind: search) is the top dependency: an estimated ~64% of monthly visits to example.com come from organic search."`, `derivation: "Compared traffic.channels (~64% organic search, ~18% social) against deps.upstream, deps.payment, and deps.key_person; search carries the largest exposure."`, `statement: "Organic search (kind: search) is example.com's top dependency at an estimated ~64% of monthly visits."`
- **Acceptance**: Shared rules; `@deep` requires `target`, `kind`, and `exposure`.

## build_time.estimate

- **What to answer**: Steps, time range, and upfront cash cost for **one person with an AI coding assistant** to ship a first paid version (`@quick` and `@deep`). `value`: `text`. Deep `sub_items`: `steps`, `time`, `cost` (including accounts and licenses).
- **Inputs and method**: Read `product.core` and `build.*` (plus `stack.fingerprint` at `@deep`). Order the milestones to take a first payment, give two times as ranges — how long the coding assistant works, and how long the person works — and sum startup cash costs.
- **Required sources**: `our_data`.
- **Status**: `supported` (`claim_type: "estimated"`, requires `derivation`) when grounded; `uncertain` (`claim_type: "estimated"`, `derivation`) when a major unknown widens the range; `not_found` (`search_scope`) if inputs are missing.
- **Pitfalls**: Never add the two clocks up. An assistant writes in hours what used to take weeks, so the person's own work (decisions, accounts, content, checking, testing with users) is usually the longer one. List waits (account approval, store review) apart from both and leave them out of any total. All of these are rules of thumb, not measurements: say so in `derivation`, and express time and cost as ranges.
- **Example (illustrative)**: `level: "quick"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e1", "e3", "e8"]`, `value: "Steps: build recipe-to-label editor and print PDF export, verify 20 allergen/FDA templates, wire billing/auth, test with 5 bakeries. Coding assistant: 2-5 hours of continuous work. Person: 5-8 days of hands-on work (checking 20 templates, accounts, testing with 5 bakeries). Not counted: 3-7 days waiting for payment approval. Cost: $100-$250 upfront."`, `derivation: "From product.core, build.scope, build.off_the_shelf, and build.blockers: assistant 2-5h for editor, PDF, billing, and auth; person 2-3d label checks, 1d accounts and launch, 2-4d recruiting and testing 5 users; merchant approval 3-7d listed apart. Rules of thumb, not measured. $100-$250 covers domain, hosting, and APIs."`, `statement: "A first paid version of example.com takes a coding assistant 2-5 hours and one person 5-8 days of checking and testing, plus a 3-7 day wait for merchant approval, costing $100-$250."`
- **Acceptance**: Shared rules; `claim_type: "estimated"` + `derivation`; `@deep` requires `steps`, `time`, and `cost`.

## direction_verdict.verdict

- **What to answer**: One verdict **per candidate entry direction** (`param` = candidate `id`, min 3 findings; `@deep` only; `when: "has-directions"`). `value`: `enum` (`open`: genuine unmet opening confirmed by all three checks; `taken`: already served by this site or an active rival; `insufficient`: evidence is missing, unresolved, or does not confirm real demand). Deep `sub_items`: `basis`.
- **Inputs and method**: Read that candidate's `directions.check`. Apply four hard rules: (1) **`open` requires all three conditions at once**: this site does not do it (`site_does_it`), rivals do not actively do it or prior attempts shut down (`rivals_do_it`), and at least one evidence-backed demand signal exists (`demand`); (2) **if this site already does it, it cannot be `open`**; (3) **judging `taken` requires at least one permanent evidence ID** showing this site or an active rival does it; (4) **if any check is unresolved, no demand signal turned up, or evidence shows nobody wants it, judge `insufficient`** (never lean optimistic toward `open` or invent another enum value; state clearly in `basis` and `derivation` whether demand evidence was missing or negative).
- **Required sources**: `our_data`.
- **Status**: Always `claim_type: "estimated"` with `derivation`. Use `status: "supported"` for `open` or `taken`; use `status: "uncertain"` (`derivation` naming the gap or lack of demand) when `value` is `insufficient`. **When `directions.candidates` is `not_applicable` (shut-down site, deceptive billing, or scam only), the server marks `direction_verdict.verdict` `not_applicable` automatically; do not submit findings for it.**
- **Pitfalls**: Match `param` verbatim to `directions.candidates`; separate active rivals from shut-down ones before calling `taken` or `open`; never mark `open` without backed `demand` evidence.
- **Example (illustrative)**: `param: "uk-natasha-law-labels"`, `level: "deep"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e21", "e32"]`, `value: "taken"`, `sub_items: [{ "id": "basis", "status": "found", "answer": "Rival A ($29 plan) and an active UK bakery label app already cover Natasha's Law allergen formatting even though example.com does not.", "evidence": ["e21", "e32"] }]`, `derivation: "From directions.check (uk-natasha-law-labels): site_does_it is no, while rivals_do_it shows two active products already cover this workflow, making it taken."`, `statement: "uk-natasha-law-labels is taken: Rival A and an active UK bakery app already handle Natasha's Law labels."`
- **Acceptance**: Shared rules; `@deep` only; `claim_type: "estimated"` + `derivation`; every candidate in `directions.candidates` needs a verdict when `has-directions` holds; `taken` requires supporting evidence; requires `basis`.

## Scorecard rules

- **Always include `value`, `claim_type: "estimated"`, and `derivation`**: Every score carries `value` (`1`-`5`, `"undetermined"`, or `"not_applicable"` on `scores.playbook` only), `claim_type: "estimated"`, and `derivation` naming the prerequisite research items read and how the score follows. Cite permanent evidence IDs (`e<N>`) from those findings in `evidence` (and in `sub_items` `basis` at `@deep`; omit `sub_items` at `@quick`), never temporary `ref` IDs.
- **Status pairing**: Pair `1`-`5` and `"not_applicable"` with **`status: "supported"`**; pair `"undetermined"` with **`status: "uncertain"`** (`derivation` naming what is missing). **Never use `status: "not_found"` or `status: "not_applicable"` on scores**: scorecards render from recorded `value` fields (`save_teardown_report` with `include_scorecard: true`), so missing evidence uses `value: "undetermined"` (`status: "uncertain"`), and an inapplicable playbook uses `value: "not_applicable"` (`status: "supported"`).
- **Sentinels**: `"undetermined"` is not a low score; use it whenever key evidence is missing, checks failed, scope is unclear, or coverage is thin. Only `scores.playbook` allows `"not_applicable"`, and only when no evaluable playbook exists (unverified effect, unclear mechanics, or missing evidence all take `"undetermined"`).
- **Fixed scope and time**: anchor every score to one product line, scenario, and time window; old facts do not become current just because you read them today.

## scores.demand

- **What to answer**: Demand proof: is there solid evidence real users need and use it, and does usage hold up? (`@deep` in `full`). `value`: `enum` `[1, 2, 3, 4, 5, "undetermined"]`. Deep `sub_items`: `basis`.
- **Inputs and rubric**: Read `usage.*` and `audience.*` (`@quick`: `audience.job`).
  - `5` Sustained demand verified: repeat use across periods, repeat purchases, or ongoing core tasks across distinct users or reliable cohort data (subscriber counts or total revenue show payment happened, not repeat retention).
  - `4` Real demand verified: verifiable actual usage or transactions, persistence unverified.
  - `3` Early signals: independent trial feedback, concrete buying intent, or specific actions without verified usage/transactions.
  - `2` Mostly self-reported: evidence comes mainly from the operator or affiliates.
  - `1` No support found in checked scope.
- **Required sources**: `our_data`.
- **Status**: See `Scorecard rules`: always include `value`, `claim_type: "estimated"`, and `derivation` (`1`-`5` use `supported`; `"undetermined"` uses `uncertain`).
- **Pitfalls**: One verified sale proves one real buyer (tier 4), not broad demand. Free products can score high on real use. Platform payouts to creators do not prove end-buyer demand. Review volume, buzz, or self-reported counts are not direct usage proof; anchor tier 5 on cross-period use or repeat renewals, treating rating volume as secondary context only.
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e11", "e20", "e28"]`, `value: 5`, `sub_items: [{ "id": "basis", "status": "found", "answer": "Four bakery owners report multi-year renewals for seasonal label updates, backed by 18 independent forum threads (store rating count is secondary context only).", "evidence": ["e11", "e20", "e28"] }]`, `derivation: "From audience.job, usage.evidence, usage.voices, and usage.retention_outcome: independent multi-year renewals across distinct users meet tier 5."`, `statement: "scores.demand = 5 for example.com from independent multi-year renewals across distinct bakery owners and recurring usage threads."`
- **Acceptance**: Shared/scorecard rules; `value` in `[1, 2, 3, 4, 5, "undetermined"]`; `@deep` requires `basis`.

## scores.growth

- **What to answer**: Growth proof: in a clear time window, which moves brought what acquisition result, and can the same method repeat? (`@deep` in `full`). `value`: `enum` `[1, 2, 3, 4, 5, "undetermined"]`. Deep `sub_items`: `basis`.
- **Inputs and rubric**: Read `traffic.visits`, `traffic.channels`, `traction.time`, `acquisition.*`, and (`@deep`) `conversion.*` and `origin.*`.
  - `5` Repeatable effect verified: same method steadily brought verifiable acquisition across multiple cycles/cohorts, main rival explanations checked.
  - `4` Mechanism effect verified: move, path, and result line up and can repeat; cross-cycle repeatability unverified.
  - `3` Partial proof: result signals with incomplete attribution, or one-off spike only.
  - `2` Moves visible, result unverified.
  - `1` No acquisition result observed (checked main channels show no working acquisition or stopped, backed by observation).
- **Required sources**: `our_data`.
- **Status**: See `Scorecard rules`: always include `value`, `claim_type: "estimated"`, and `derivation` (`1`-`5` use `supported`; `"undetermined"` uses `uncertain`).
- **Pitfalls**: Overall traffic decline does not erase a working channel; small scale does not force a low score. One viral spike cannot reach tier 4 or 5 alone. Legacy traffic from an old-domain migration is not new acquisition proof. Keep channel-mix share separate from keyword/cluster structure (never attribute a channel share directly to one page cluster). Name which outcome is scored (visits, sign-ups, leads, payments).
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e5", "e6", "e7"]`, `value: 5`, `sub_items: [{ "id": "basis", "status": "found", "answer": "Scored on visits: organic search is ~64% of visits in traffic.channels; 180 allergen-label pages rank steadily for non-branded queries across quarters with no migration.", "evidence": ["e5", "e6", "e7"] }]`, `derivation: "From traffic.channels, acquisition.search_read, acquisition.clusters_read, and origin.migration: steady multi-quarter non-branded rankings and dominant organic share with no migration meet tier 5."`, `statement: "scores.growth = 5 (visits) for example.com: organic search brings ~64% of visits, and 180 allergen pages rank steadily across quarters."`
- **Acceptance**: Shared/scorecard rules; `value` in `[1, 2, 3, 4, 5, "undetermined"]`; `@deep` requires `basis`.

## scores.entry

- **What to answer**: Room to enter: in a clear audience, scenario, geography, and window, is there a reachable opening with real demand for a newcomer? (`@deep` in `full`). `value`: `enum` `[1, 2, 3, 4, 5, "undetermined"]`. Deep `sub_items`: `basis`.
- **Inputs and rubric**: Read `rivals.*`, `direction_verdict.verdict`, and `category.*` (`@quick`: `category.why_now`).
  - `5` Clear, reachable opening: unmet demand independently backed, current options have concrete flaws, buyers reachable, prerequisites obtainable.
  - `4` Clear gap: concrete audience/scenario/delivery gap with demand proof; some entry conditions still unverified.
  - `3` Enterable, edge unproven: no confirmed blocker and category demand exists, but no backed differentiation.
  - `2` Entry clearly constrained: main paths blocked by platforms, distribution, rules, or incumbents; only hard niches remain.
  - `1` Effectively closed in evaluated scope.
- **Required sources**: `our_data`.
- **Status**: See `Scorecard rules`: always include `value`, `claim_type: "estimated"`, and `derivation` (`1`-`5` use `supported`; `"undetermined"` uses `uncertain`).
- **Pitfalls**: Few rivals does not guarantee upside (demand may be weak); many rivals does not mean closed. "Cheaper" or "better UX" needs real evidenced user pain. This site running poorly does not prove category room. If every candidate in `direction_verdict.verdict` is `taken`, do not score 4 or 5. When demand or competition is unclear, use `"undetermined"`; never default to `3`.
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e12", "e18", "e21"]`, `value: 2`, `sub_items: [{ "id": "basis", "status": "found", "answer": "Two incumbents bundle labels free with their bakery software, and the one open direction (batch-cost sheets) reaches only shops outside both, which no channel in research reaches.", "evidence": ["e12", "e18", "e21"] }]`, `derivation: "From rivals.list, rivals.why_switch, category.why_now, and direction_verdict.verdict: bundling closes the main path and leaves one hard niche, fitting tier 2."`, `statement: "scores.entry = 2 around example.com: two incumbents bundle the feature free, leaving one niche that is hard to reach."`
- **Acceptance**: Shared/scorecard rules; `value` in `[1, 2, 3, 4, 5, "undetermined"]`; `@deep` requires `basis`.

## scores.playbook

- **What to answer**: Playbook learnability: can a newcomer get what is needed to run the verified acquisition method in a similar niche, and does it still work? (`@deep` in `full`). `value`: `enum` `[1, 2, 3, 4, 5, "undetermined", "not_applicable"]`. Deep `sub_items`: `basis`.
- **Inputs and rubric**: Read `acquisition.*`, `deps.*`, and `team.*` (`@quick`: `team.unfair_edge` and the two answers it builds on).
  - `5` Directly learnable: clear core steps, widely obtainable prerequisites, no major blocker, no known adverse rule change since verification.
  - `4` Learnable with investment: transferable with clear budget, skills, content work, or ramp time; same rule-stability check.
  - `3` Partly transferable: some pieces usable, key parts need substitute resources or another wedge.
  - `2` Relies heavily on special advantages: depends on rare status, relationships, timing, or legacy assets.
  - `1` Core prerequisites unobtainable.
  - `"not_applicable"`: no evaluable playbook exists (record with `status: "supported"`).
- **Required sources**: `our_data`.
- **Status**: See `Scorecard rules`: always include `value`, `claim_type: "estimated"`, and `derivation` (`1`-`5` and `"not_applicable"` use `supported`; `"undetermined"` uses `uncertain`).
- **Pitfalls**: Start from `team.unfair_edge`: steps anyone can follow do not make a playbook learnable when what the founder already had did the work. Bad: `4`, because anyone can post videos, for a launch that ran on the founder's 400,000 followers. Good: `2` for the same facts. Cite both the playbook's latest check date (`acquisition.verified_at`) and dependent platform rules (`deps.rule_changes`) in `basis` (`@quick`: in `derivation`). **If dependent rules changed after verification with no newer proof it still works, do not assign 4 or 5.** If acquisition effect is unverified, mechanics are unclear, or inputs are missing, score `"undetermined"` (`status: "uncertain"`), not `"not_applicable"`. Stopping acquisition today does not bar scoring a historical playbook; market room goes in `scores.entry`.
- **Example (illustrative)**: `level: "deep"`, `status: "uncertain"`, `claim_type: "estimated"`, `evidence: ["e6", "e16"]`, `value: "undetermined"`, `sub_items: [{ "id": "basis", "status": "inferred", "answer": "Creator videos line up with the September jump, but the founder also bought ads that month and the ad library could not be read, so what worked is unknown.", "evidence": ["e6", "e16"] }]`, `derivation: "From acquisition.content, traction.time, and acquisition.paid_read: two moves share one jump and the paid side could not be read (source_failed), so neither can be called learnable."`, `statement: "scores.playbook is undetermined for example.com: videos and ads ran in the same month, and the ads could not be checked."`
- **Acceptance**: Shared/scorecard rules; `value` in `[1, 2, 3, 4, 5, "undetermined", "not_applicable"]`; `@deep` requires `basis`.

## scores.build

- **What to answer**: Ease of building: can **one person with an AI coding assistant**, using obtainable tech, content, and data, deliver the same core value? (`@deep` in `full`). `value`: `enum` `[1, 2, 3, 4, 5, "undetermined"]`. Deep `sub_items`: `basis`.
- **Inputs and rubric**: Read `build.*`, `build_time.estimate`, `product.*` (`@quick`: `product.core`), and `hands_on.core_flow` when available.
  - `5` Assemblable with off-the-shelf tools and AI coding.
  - `4` Needs modest custom code or content work.
  - `3` Real technical or content hurdles (complex integrations, specialist content, data pipelines, accuracy review).
  - `2` Heavy engineering or content investment (even with AI coding, needs major engineering, data collection, original content, or hardware with no lightweight substitute).
  - `1` Essential resource unobtainable.
- **Required sources**: `our_data`.
- **Status**: See `Scorecard rules`: always include `value`, `claim_type: "estimated"`, and `derivation` (`1`-`5` use `supported`; `"undetermined"` uses `uncertain`).
- **Pitfalls**: Benchmark equivalent core value, quality, coverage, and reliability — not every feature of a mature company. AI does not replace factual accuracy, originality, licensing, or update checks. Rankings, backlinks, brand, and audiences built atop content are growth assets, not build barriers. Score `"undetermined"` if a decisive piece is opaque. Use `hands_on.core_flow` results when present, citing only permanent evidence IDs (`e<N>`).
- **Example (illustrative)**: `level: "deep"`, `status: "supported"`, `claim_type: "estimated"`, `evidence: ["e1", "e3", "e6", "e34"]`, `value: 4`, `sub_items: [{ "id": "basis", "status": "found", "answer": "Standard web and PDF tools fit the core flow tested hands-on (e34); needs a few days of a person's print QA and checking 20 FDA templates, with no hard blockers.", "evidence": ["e1", "e6", "e34"] }]`, `derivation: "From product.core, build.scope, build.off_the_shelf, build.blockers, build_time.estimate, and hands_on.core_flow: off-the-shelf tools cover most code with modest QA and label checks, fitting tier 4."`, `statement: "scores.build = 4 for example.com: off-the-shelf tools cover most code for one person with AI coding, leaving modest print QA and label checks."`
- **Acceptance**: Shared/scorecard rules; `value` in `[1, 2, 3, 4, 5, "undetermined"]`; `@deep` requires `basis`.
