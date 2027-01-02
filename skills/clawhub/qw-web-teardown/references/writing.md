# Writing method

A teardown report helps a founder, builder, or operator judge whether a site's demand is real, how it grew and earns money, and whether it is worth building something similar.

## Contents

- Report structure: one-page conclusion, key moments, chapters, moves worth borrowing
- Writing rules: 14 of them
- Lengths: limits by language
- Figures and how prose uses them: which figure, what goes in a cell, what each field takes, text around it
- Citing evidence
- Language notes

## Report structure

### One-page conclusion (`one_pager`)

Required to save. `headline` is the report's title, `intro` stands under it, and three short paragraphs follow. Keep `headline` under 20 words and the others to two or three sentences each, about 50 words (30 and 110 characters in Chinese, 50 and 140 in Japanese, 15 and 37 words in Korean). Together they have the hard limit in Limits by language (**260 words** in English).

| Field | What it covers | Source research items |
|---|---|---|
| `intro` | What the site is, for someone who has never heard of it: what it does, for whom, what it charges, who runs it, when it launched. Growth, revenue and risks come in the next three | `product.*`, `audience.job`, `pricing.plans`, `team.founders`, `origin.launch` |
| `how_it_grew` | Main growth engine and time to traction, then the channels visitors come from | `engine.primary`, `traction.time`, `traffic.visits`, `traffic.channels` |
| `what_it_earns` | Revenue, how it has moved, and its basis (verified, self-reported, or estimated), stated only here. When no figure is known, say so and give what is, such as the prices | `revenue.fact` |
| `build_your_own` | Effort to ship a paid first version (how long a coding assistant works and how long the person does, never added up), then the single biggest dependency or risk | `build_time.estimate`, `top_dependency.fact` |

- Write `intro` from answers site research already has, and leave out what it does not say (Rule 1).
- Leave IDs out of `headline` and `[fig:...]` out of `one_pager`.
- Key numbers sit beside it on the page: say *why* it grew, *which* channels worked and *how firm* revenue is, not the figures again.

### Words for key facts and scores (`cover_lines`, `score_basis`)

The report opens with key facts and, except in `quick`, the scorecard; each score basis also heads its chapter. Findings hold research shorthand, so you supply the words, in `language`:

| Field | What it says | Source research item |
|---|---|---|
| `cover_lines.growth_engine` | What brings most of the growth: how it works, not the name of the pattern | `engine.primary` |
| `cover_lines.top_dependency` | What the site depends on most | `top_dependency.fact` |
| `cover_lines.funding` | How the site is funded | `team.funding` |
| `cover_lines.team_size` | How many people run it ("One founder", "About 12 people"). Without it the report falls back on the headcount of the company page | `team.shape` |
| `score_basis.demand` | Who uses or pays for the site, and how well that is proven | `scores.demand` |
| `score_basis.growth` | Which moves brought users, and how well that is proven | `scores.growth` |
| `score_basis.entry` | What current options leave open for a newcomer, or what blocks the way | `scores.entry` |
| `score_basis.playbook` | What a newcomer could copy, and what they could not get | `scores.playbook` |
| `score_basis.build` | What one person with an AI coding assistant can put together quickly, and what slows them down | `scores.build` |

- Cover lines: a few plain words (about 8, or 14 characters in Chinese and 25 in Japanese), not a sentence, no evidence IDs. Skip a line whose research item has no answer; one left out although there is an answer makes the report show that fact in general terms or not at all.
  - Bad: "seo-led: programmatic tool pages (~76% organic)". Good: "Free converter pages that rank on Google".
- Score basis: one or two cited sentences with the facts behind the score. Leave out rubric wording and the names of research items, and never repeat a score, here or in prose.
  - Bad: "Tier 4 on `usage.evidence`; persistence unverified [e20]." Good: "Bakeries pay for it and praise it on forums, but nothing public shows how many renew [e20, e28]."

### Key moments (`timeline`)

In `full` teardowns and whenever `overview` is written, pass 3-12 milestones in `timeline`, in order, with `refs`. The page draws them at the top of `overview` (of the first chapter when there is no `overview`), so do not repeat them in a table there. Each takes a `date` (`2026`, `2026-03` or `2026-03-14`), one sentence as its `event`, and a `kind`:

- `identity`: domain, founding, ownership, rebrand
- `product`: launch, major release, pivot, price change
- `deal`: funding, acquisition, partnership
- `growth`: a turn in traffic, a viral wave, a new channel
- `public`: press, lawsuit, outage, policy incident

When the exact date is unknown, leave `date` out and write a `timing_note` ("Early 2024"); beside a `date`, the note adds a few words of context. No evidence IDs or figures go in it.

### The six chapters

Use the standard `key` values, with the English `title` below or its equivalent in `language`. The page prints its own chapter names, and yours only as a headline when `subtitle` is missing, so point readers to "the next chapter" or to what a chapter covers, never to a title in quotes. Each section takes a short `heading`, a `body` (paragraphs, bullet lists and bold only; no headings or tables; text readers copy whole goes in a fenced code block without evidence IDs or figures), and an optional one-sentence `takeaway`.

| `key` | Title | Questions answered | Site research units / items |
|---|---|---|---|
| `overview` | Product and team | Launch, early reaction, pivot or inherited domain? Who built it, what edge they had, and can they keep shipping? | `origin`, `team` |
| `demand` | Users and revenue | Who uses it and what it replaces? Real usage, user feedback, retention? Pricing, free limits, and revenue proof? | `audience`, `usage`, `pricing`, `revenue_claims`, `revenue` |
| `growth` | Growth | Traffic scale, trend, and sources? Which tactics still pull visits? Conversion path and time to traction? | `traffic`, `acquisition`, `conversion`, `engine`, `traction` |
| `entry` | Market and competition | How the category formed and why now? Trade-offs across 3-5 real alternatives? Why users switch or stay? | `category`, `rivals`, `traffic.rivals` |
| `playbook` | Lessons and opportunities | Worth copying, and under what conditions? What failed or is fragile? Entry angles, checks, and winning pick? | `acquisition`, `deps`, `team.unfair_edge`, `directions`, `direction_verdict` |
| `build` | Build a first version | What this version builds and how it differs? Starter prompt, build steps, launch blockers, and first users? | `product`, `hands_on`, `build`, `build_time` |

### What the first four chapters explain

Facts in a row leave the thinking to the reader. Besides answering its questions, each chapter explains the mechanism, compares it with rivals or with what people used before, and says what follows for someone entering this field. Word it as your reading of the cited facts; where the evidence shows only timing, say so (Rule 13).

- `overview`: what made this possible (a skill, an audience, the timing), which of these its rivals lack, and what a newcomer would need instead.
- `demand`: why people come back, and what makes them pay at that moment; how the free limit and the price compare with the alternatives; how much of this demand a new product could win.
- `growth`: how one visit leads to the next, why that worked here and not for rivals, and which part works without the name or the audience.
- `entry`: why someone picks one option over another, what each rival gave up to win on its point, and where that leaves room.

### Fixed section order for `playbook` and `build`

The labels below define section order, not heading text (Rule 8):

- `playbook`: (1) Worth borrowing (one `table` of moves, next section); (2) Not worth borrowing (paths that failed or depend on hard-to-copy edges); (3) Other angles (ideas worth noting); (4) Where to enter (always last). Even when every broad direction is taken, compare the angles left in a `table` (who each serves, what the site and its rivals leave open there, its main cost) and make the final pick. Then give 3-5 steps to win the first 10-50 users and prove they pay, each with a channel, an action, and the bar to pass. End with one sentence naming the angle `build` carries out.
- `build`: (1) Entry angle (what this version builds and how it differs; state it in the chapter `subtitle` and first sentence); (2) Starter prompt (to an AI coding assistant, in first person, whole in one fenced code block; no evidence IDs or figures inside, cite its facts in the prose around it); (3) Build steps; (4) Blockers; (5) First users (launch week only; the steps are in `playbook`).

### Moves worth borrowing

One `table` at the start of `playbook`, best first, without `verdict`. A row is one move a reader could take on its own; saved as a playbook, its cells are the title, the case and the fit:

- `label`: the move, worded for any product. The site's name, its events and its own terms stay out.
- First column: how this site did it, with the feature, numbers, dates, `refs`, and what came of it when that is known.
- Second column: what kind of product it suits, and what it takes.

Bad: `Cap full free previews at 2 and promise the watermark goes without a re-render`: two moves, in words only this site uses. Good: `Show the finished result before asking for payment` / `Six labels appear in full, two free to download with a watermark` / `Products whose result can be judged at a glance`; next row: `Sell the clean file on the screen that shows the watermark`.

The text around the table says which move to try first and why, and never retells the rows.

## Writing rules

Judge edge cases by the reason a rule gives, not by its wording.

### 1. Explain the site for a first-time reader

- Rule: `intro` says what the site does and what output it produces before anything about growth, and `overview` goes deeper. Keep only the background the product needs; skip industry essays.
- Why: Tactics make no sense until readers know what the site sells.
- Bad (`intro`): "An open-source label maker that won commercial-kitchen searches with 1,200 programmatic pages [e12]."
- Good (`intro`): "example.com lets small bakeries paste a recipe and print FDA-ready nutrition labels [e2]. Three labels are free, then it costs $9 a month [e5]. Two bakers launched it in March 2026 [e7]."

### 2. Cite changing facts; leave timeless common knowledge uncited

- Rule: Common facts any reader can check quickly (where a city is, what a famous company makes, standard file formats or genres) need no citation. Facts that can change always do: beta vs. live status, rankings, traffic or user counts, prices, revenue, and recent events. If common knowledge conflicts with site research, follow site research.
- Why: IDs on basic definitions clutter the page and tempt writers to drop helpful context.
- Bad: "example.com exports WAV (a lossless audio format [e14]) stems and currently has a public desktop beta with 28,000 monthly visits."
- Good: "example.com exports WAV (a lossless audio format) stems for podcast editors [e2]; its desktop app is still in beta [e3] and the site draws about 28,000 monthly visits [e14]."

### 3. Write only for the reader

- Rule: Keep every sentence, and every cell of a figure, on the business or what the reader can act on. Leave out research-process notes ("could not log in", "not checked"), what an earlier reading got wrong, internal scoring rules, field names from a data source, and sampling mechanics ("sample of 30"). Put qualifiers directly on the number in plain words: "self-reported", "estimated", "no public data", or "at least 30".
- Why: Readers want the site, not an investigator's work log.
- Bad: "We were stopped by a signup wall before seeing export pricing, and our sample of the top 30 forum threads detected 17 refund complaints [e19]."
- Good: "Export pricing appears only after account creation [e18]. Public forum threads mention at least 17 refund complaints [e19]."
- Bad: "There is no public pricing page: /pricing and /plans both return 404 [e6]." Good: "No page names a fixed price: the FAQ says it depends on the number of labels and the country, and buyers see the amount at checkout [e6]." Readers want to know where the price is written, how it is set and when a buyer sees it, not which addresses fail to open.
- Bad: "The app is free (`hasInAppPurchases` is false) [e9]." Good: "The app is free and sells nothing inside it [e9]."
- Bad: "It has nine templates, correcting an earlier count of seven [e29]." Good: "It has nine templates [e29]."

### 4. Headline: real contrast only, revenue no firmer than its evidence

- Rule: Pair two facts that surprise together; otherwise state plainly what the site does and earns. Revenue the owner states or a record shows goes in plainly, its basis given once below. Revenue worked out from visits or users is an estimate: in a `headline`, `subtitle` or `heading`, either write "estimated" with the whole range or lead with a fact that holds. If the estimate clashes with another number about the site, such as the owner's user count, keep it out of the title and give both numbers in the body. Never invent numbers, confuse funding with revenue, pass monthly as annual, round up, attach unverified negative labels, or promise earnings.
- Why: Hype gets skipped, and a title cannot explain a doubt: a bare number there reads as settled.
- Bad: "A hidden-gem ~$9K/mo passive-income machine anyone can clone effortlessly." Or "Nearly $6,000 a month from one invoice template", when that is the middle of an estimated $2,000-$10,000.
- Good: "example.com turns family photos into funeral programs and earns $9,000 a month on 14,000 visits." (the owner's own figure) Or "One invoice template, an estimated $2,000-$10,000 a month", or "One invoice template draws 300,000 visits a month".

### 5. Cut defensive filler

- Rule: Cut sentences written only to sound careful: pre-empting unlikely misreadings, repeating verification status after stating it once, noting that a claim held up, or standalone lines saying only that data is missing. When two sources count the same thing and nearly agree, give the better number alone. Mention a gap only when it changes the section's conclusion, in one brief clause: "no public X found" (searched and absent) or "X is currently unknown" (unverified). A sentence that explains or draws a consequence is not filler.
- Why: Hedging buries the point.
- Bad: "It is worth noting that these earnings are only an estimate for reference; actual revenue may vary and remains to be seen [e21]."
- Bad: "The owner counts 340 customers and the processor 331, so the two back each other up [e7, e8]." Good: "It has 331 paying customers [e8]."

### 6. Address the reader by chapter role

- Rule: Keep `one_pager` and `overview`, `demand`, `growth`, `entry` in third person in English, naming real roles ("users", "dentists") rather than "you". Switch to direct address ("you") in `playbook` and `build`. Never write "the reader". In Chinese, avoid the second-person pronoun everywhere and use a plain noun. Exceptions: `build` starter prompt uses `I`; quotes keep original pronouns.
- Why: Analysis stays sharp at arm's length; action reads cleaner when spoken to the person building.
- Bad (`demand`): "When you open example.com, the reader sees you have to upgrade to export more than two schedules [e9]."
- Good (`demand`): "Dental office managers can export two shift schedules free; the third requires a paid plan [e9]." (`build`): "Ship one schedule export and a usage counter before building multi-clinic permissions."

### 7. Describe product experience as input, output, and paywall

- Rule: Say what users put in, what they get back, how good the output is, how much is free, and where payment starts. Skip sign-up steps and click-by-click walkthroughs, unless requiring an email *is* the growth or pricing tactic.
- Why: Readers care what it delivers and where it charges.
- Bad: "After entering an email, confirming a link and closing the tour, the editor loaded [e27]."
- Good: "Users upload a floor-plan PDF and receive a clean SVG layout in under a minute; two exports carry a watermark, and clean files start at $19/month [e27]."

### 8. Write headings and subtitles that read naturally in the target language

- Rule: Every chapter `subtitle`, section `heading`, and figure `title` should tell a reader scanning the page what the point is, without vague topic labels ("Pricing overview", "Growth channels and monetization"), buzzwords, or metaphors. Follow each language's own heading habits (a short verb phrase, a compact noun phrase carrying the finding, a plain spoken line) instead of forcing English clause order onto it.
- Why: Generic labels hide the point, and borrowed sentence shapes read like machine translation.
- Good: "Comparison pages bring half the sign-ups"

### 9. Rewrite ideas natively instead of translating line by line

- Rule: Working from source phrasing, write how a native speaker would explain it. Keep facts, numbers, evidence IDs, and `[fig:id]` pointers exact; rearrange sentences freely.
- Why: Word-for-word rendering carries stiff clause order and dead corporate idioms.
- Bad: "Under the background of rising compliance needs, the platform realized rapid growth by capturing the dividend of checklist queries [e11]."
- Good: "example.com grew quickly as small clinics searched for ready-made compliance checklists [e11]."

### 10. Draft directly in `language` from the facts

- Rule: Most findings are in English. Take the facts and write directly in `language`; never draft in English first and translate.
- Why: Notes translated line by line leak research shorthand.

### 11. Make numbers comparable

- Rule: Put compared numbers on the same unit and period. Say month or year explicitly, and separate annual-billed monthly rates from annual totals. Keep amounts in their original currency without converting. Do not compare figures measured differently unless you explain the gap.
- Why: Readers size markets and set prices from these numbers; mixed periods skew decisions.
- Bad: "example.com costs $19 while rival.example charges $299, making it far cheaper [e8, e24]."
- Good: "example.com charges $19/month billed annually ($228/year), compared with $299/year at rival.example [e8, e24]."

### 12. Label estimates clearly, once

- Rule: On the first prose mention of an estimated number, note in one sentence that it is an estimate and how it was calculated. Do not repeat the caveat later in the chapter.
- Why: Without the label a guess reads as fact; repeated, it clutters every paragraph.
- Bad: "Revenue is $18,000/month [e20]."
- Good: "Revenue is estimated at $14,000-$22,000/month from monthly visits, the $24 Pro plan, and typical self-serve conversion [e20]."

### 13. State causes only when the evidence shows them

- Rule: Credit a change for a result only when the source tests or isolates it. When two changes came together or a number stayed flat, report the before and after plainly without claiming that one caused the shift.
- Why: Timing passed off as proof misleads readers about what is worth copying.
- Bad: "Adding live chat to the pricing page cut cancellations in half [e18]." *(when annual pricing also dropped that week and churn went from 6.0% to 5.4%)*
- Good: "The site added live chat the same week it cut annual prices; monthly churn moved from 6.0% to 5.4% the following month [e18]."

### 14. Say each point once and skip AI filler

- Rule: Give each slot one job: `one_pager` states the verdict, chapter `subtitle` states the chapter's main finding, `heading` signals the section's point, `body` carries the reasoning and proof, and optional `takeaway` adds a sharp closing line only when it says something new. Drop stiff "not X, Y" contrasts, forced three-item lists, repeated dash chains, and consulting buzzwords (`value proposition`, `actionable`, `robust`, `leverage`, `unlock`, `moat`, `synergy`, `game-changer`).
- Why: The same line in several fields pads the report and reads like generated copy.
- Bad: "Pricing is not about charging less, it is about unlocking a robust value proposition across onboarding, retention, and expansion."
- Good: "A $9 starter pack turns one-off wedding buyers into paying customers without asking for a subscription."

## Lengths

### Hard limits and chapter targets

1. Hard limits (listed in `errors`): `one_pager` combined (excl. `[e...]`), `subtitle`, and `heading` block save.
2. Chapter targets: one that answers its questions and explains the answers usually lands between 60% and 100%. Going over warns (`SOFT_LIMIT_EXCEEDED`; past 5x fails), and under half brings a reminder (`CHAPTER_SHORT`). When one comes out well short, go back to its questions and the findings you have not used. If the research holds no more, leave it short and say so when you report back; never pad.

### Limits by language

Use the column for the draft's `language`; `lengths` in the reply to a check is authoritative.

| | English, others (words) | Spanish (words) | Portuguese (words) | Korean (words) | Japanese (chars) | Chinese (chars) |
|---|---:|---:|---:|---:|---:|---:|
| `one_pager` | 260 | 300 | 300 | 190 | 740 | 570 |
| `subtitle` (chars) | 90 | 90 | 90 | 52 | 45 | 14 |
| `heading` (chars) | 60 | 60 | 60 | 35 | 30 | 14 |
| `overview` | 900 | 1040 | 1040 | 660 | 2570 | 1980 |
| `demand` | 975 | 1130 | 1120 | 710 | 2780 | 2150 |
| `growth` | 1040 | 1210 | 1200 | 760 | 2960 | 2290 |
| `entry` | 975 | 1130 | 1120 | 710 | 2780 | 2150 |
| `playbook` | 1330 | 1540 | 1530 | 970 | 3790 | 2930 |
| `build` (incl. starter prompt) | 2400 | 2780 | 2760 | 1750 | 6840 | 5280 |

When `SOFT_LIMIT_EXCEEDED` fires, cut in order: (1) prose that recites a figure's numbers; (2) defensive filler (Rule 5); (3) background that does not change the conclusion. Keep the analysis.

## Figures and how prose uses them

### Choosing the right figure

- Draw each dataset once, in the chapter where it matters most, and link to it from the others.
- Prefer chart over table, and table over prose list, for trends, shares, or comparisons; skip figures for one or two numbers.
- Place a `data_block` only for a block listed in `available_blocks` (its `summary` says what it draws). When `product-panel` is listed, put it in `overview`, unless the home or pricing page of the site shows nudity or sexual content: the block draws captures of both.
- Where people say in their own words what they think or would pay, or how they built it, draw `quotes`, as many as are worth reading, but no slogans or price text. For a long post, `passages` picks the words.

| Data shape | Use `kind` | Avoid |
|---|---|---|
| Time series (monthly visits; other sequences) | `data_block` (`traffic-block`) for visits; `line` for other series | Retyping visits into a `table` |
| Composition, 2-7 parts (channels, revenue mix) | `share` (ring chart) | A string of percentages in prose |
| Rankings or size comparisons (keywords, rivals, estimates) | `bars`, largest to smallest | Prose lists; mixing definitions |
| Before/after or two-point shifts (price changes, snapshots) | `change` with 2 `columns` ("before" first, "after" second) | Putting "50% -> 90%" in a KPI card |
| Small set of core metrics | `kpis` | Burying metrics in prose |
| Multi-field details | `table` | Multi-column rows in a chart |
| Milestones beyond the `timeline`; a number per month or date | `table` with the date as `row.label`, written `2026`, `2026-03` or `2026-03-14` in every language: the page words it. A column of events makes a timeline; a column of numbers makes a chart, with one of events listed below | Event names as labels; a number and its story in one cell |
| Evaluated tactics or channels | `table` with row `verdict` (`strong`, `partial`, `weak`, `none`, `stopped`, `not_tried`) and the result in its last column | Leaving verdicts only in prose |
| Two sides that differ | `bull_bear` with `relation` and 2 `columns`. The site's claims against the facts only where several clash; one clash is a sentence in the text | Both sides in one paragraph; a claim beside proof that it holds or nearly the same number |
| People's own words (reviews, posts, interviews) | `quotes` with evidence IDs in `refs` | Scattering unattributed excerpts |
| Computed metrics (visits * conversion * price, annualization) | `calc` (2-4 single-number `rows`, 1-3 `ops` left to right, named `result`) | Computing silently in prose |
| Hands-on product flow (input, output, paywall) | `probe_log`, one row per step: `label` says what you did, the cell what came out, broken promises and dead ends included; omit sign-up/login. Key moments can also have a `screenshot` each | A column of the site's claims; screenshots in place of the steps, or in a row with no text between |
| Build roadmap | `build_plan`, one step per row with `step` (`work`, `wait`, `gate`) and its `time` (the person's own, never a coding assistant's hours); `not_in_first` for what the first version leaves out | Hours in `text` cells |
| Screenshots or media saved as evidence (`has_media`) | `screenshot` or `media` with their evidence IDs in `refs` | Files that were never uploaded |
| Search, page clusters, ads, or product panels | `data_block` (`seo-panel`, `cluster-panel`, `ads-panel`, `product-panel`) | Retyping panel data into a `table` |

### What goes in a cell

- **Number figures** (`kpis`, `bars`, `line`, `share`, `change`, `calc`) take every number from a `ref`: a finding (`f:finding_id`) or a data item (`b:<question id>[.<field>]`). The server marks estimated and self-reported ones itself, so keep those words out of titles and labels. Outside `share`, a number without a unit in `shows` has none on the page: say what it counts, and per what, in the `takeaway` ("Google searches a month") or, in `kpis`, the row label. Use `calc` for derived numbers instead of asking for new findings; if it cannot express one, omit it and note the gap.
- **Tables** (`table`, `bull_bear`, `probe_log`) are read like prose. Write row names (dates aside), column names and cells in `language`, the cells as `text`. Prices and counts too: keep the value exact, add its unit and thousands separators, and name its evidence in the row's `refs`, for readers to open. Mark estimated and self-reported ones in the column name or the cell.
  - Bad: the quote "Signups 2140" in a report not in English, or a number in a row without `refs`. Good: 2,140 sign-ups, in the report's language, in a row with `"refs": ["e12"]`.
- **Column names** say in a few plain words what the cells hold. What is true of every row is said once, in the `takeaway`; what is true of one number stands behind it in brackets: "$4,030 (to the 21st)".
  - Bad: "Stage notes and basis" over six cells like "First month online (total revenue, per its payment processor)". Good: "What happened" over "First month online", and "Revenue per its payment processor." as the `takeaway`.
- **One point per cell**, up to 200 characters, clear to someone who sees only the table.
  - Bad: "fast labels · no team/Android" under "Strengths and gaps". Good: "A label in under a minute" under "Good at", and "No team accounts, no Android app" under "Missing".
- **A quote** (`e12`) prints as it stands, in its own language. Use one only where the wording is the point.
- **`verdict`** says how something the site did turned out. Ideas for a newcomer take none, since "Stopped" beside one reads as if someone had tried it and given up.

### What each field takes

- **`rows[].label`**: short, in `language`; search terms and product names stay as they are. In a `line` it is the date, `2026-03` or `2026-03-14`. A `bull_bear` does not print it, so its two cells have to say what they are about.
- **`rows[].cells`**: each cell sets one of `ref`, `text` or `value`.
  - `ref` in a number figure is `f:finding_id`, `b:<question id>` or `b:<question id>.<field>`, with the field names of the data item. A list goes in the figure's own `refs`, where the server turns it into rows. In a `table` or `probe_log` such rows print the field names of the data, so write those yourself as `text`.
  - In a `table`, `bull_bear` or `probe_log`, `e12` prints its quote and `f:finding_id` the finding as it was recorded, each in the language it is in.
  - `value` is for `calc` alone: a constant above zero, such as 12 for the months of a year, explained in the row's `label`. At least one row of a `calc` takes a `ref`.
- **`rows[].refs`**: the evidence IDs behind the `text` cells of the row, on every row that types a price, count, date or other fact to check: `{"label":"Pro","cells":[{"text":"$12 a month, paid yearly"}],"refs":["e12"]}`. The ones readers can open become numbers at the end of the row. A cell with a `ref` brings its own. A finding or data item works too, even one that found nothing, but only its first evidence shows. Only `table`, `probe_log`, `build_plan` and `bull_bear` take them; a `bull_bear` shows them on the side without a `ref`, or else on both.
- **`columns`**: one header for each cell of a row, none for the row label. Rows labelled by rival with a price cell and a platform cell take `["Price", "Platform"]`, not `["Rival", "Price", "Platform"]`. In a `bull_bear`, the first side of `relation` stands on the left.
- **`rows[].verdict`**, on every row of a `table` or on none: `strong` (worked), `partial` (partly worked), `weak`, `none` (did not work), `stopped` (the site gave it up) or `not_tried` (the site never used it). The page draws it above the text of the last column, moves that column next to the row labels and sorts the rows from best to worst. So the result goes in the last column, and what is still unproven in an earlier one.
- **`build_plan` rows**: `step` is `work` (building), `wait` (waiting for something) or `gate` (an approval or something else needed from outside). One `text` cell says more about the step, or gives the condition of a `gate`; `ref` cells give its sources and may be lists.
- **`rows[].time`**: `low` and `high`, or `low` alone when there is one number, in a `unit`. It is drawn as a bar on `work` rows and added up into the total, and printed as a wait on `wait` rows. `weeks` are drawn as days: 5 to a week on `work` rows, which count working days, 7 on `wait` rows; `shows` gives the time as readers see it. On `work` rows it is the person's own time: a coding assistant's hours go in the prose, because the two are never added up. The row names what the time rests on, in its `refs` or in the `ref` of a cell, usually the finding on `build_time.estimate`. Leave it out on `gate` rows, and when the value of a cell's `ref` is itself a time; `refs` name sources, never a time.
- **`result`** of a `calc`: `label` names the computed number for readers, in `language` ("Annual visits"). `unit` is `number` for plain counts, `people` or `visits_per_month`, `percent`, `percentage_points` or `multiple` for shares and ratios, `currency_amount` for money (the currency comes from the inputs), or a unit of time or size.
- **`passages`**: the words of a long post to show, copied from it exactly, one string for each passage. Without them a card shows the quote as `get_site_research` lists it, which of a long post is mostly the opening. The server looks the words up in the whole of every quote in the figure, puts an ellipsis for what is left out, and says so when no quote has them. Read the post whole first (`evidence_ids` of `get_site_research`). They work for `quotes` and for cells that print an evidence ID.
  - Bad: a summary, or a translation. Good: `["most people make one label and never come back"]`

### Figure text

- `title`: short takeaway phrased naturally in `language` (Rule 8; e.g., `"Search brings most of the visits"`, not `"Monthly visits chart"`), without raw numbers.
- `takeaway`: optional (<= 200 chars), for what `title` cannot carry or what is true of every row.

### Pairing prose with figures

A figure is a step in the argument: the text leads into it and goes on from it.

1. The paragraph before it says what it shows, with a key number or two, and links it inline with `[fig:id]`.
2. The figure follows, placed once as a standalone `[fig:id]` paragraph in its `figures[].chapter`.
3. The text after it says why it is so and what it means for the conclusion, without reciting the rest of its numbers.

- Bad: "Visits were 4,000 in March, 9,000 in April, 21,000 in May and 48,000 in June, see [fig:visits]." `[fig:visits]` (next topic)
- Good: "Visits have more than doubled every month since March, to 48,000 in June ([fig:visits]) [e6]." `[fig:visits]` "The climb began when the site added a page for each ingredient, which bakers find through search [e12]. A newcomer needs no known name to copy that, only the ingredient data."

Link a figure the same way wherever it comes up again. The page numbers figures in reading order, so never write their numbers yourself.

## Citing evidence

- Syntax: `[e12]` or `[e12, e15]`, never `[e12][e15]`. Cite every factual sentence in chapters and in `one_pager` (skip transitions and common knowledge per Rule 2).
- The server checks structure, evidence IDs, figure placement, and lengths, not the numbers in your prose and `text` cells: verify those against site research yourself.
- In prose, paraphrase quotes into `language`.

## Language notes

- English drafts: use standard money shorthand (`$53K/month`, `$1.2M/year`).
- Chinese drafts: use natural Chinese wording in subtitles and headings: no coined compounds, stiff four-character idioms, or translated clause patterns. Use standard ten-thousand and hundred-million units and full-width Chinese sentence punctuation.
- All languages: follow the language's own register and punctuation, and keep search terms and proper nouns (products, platforms, people) in their original spelling.
