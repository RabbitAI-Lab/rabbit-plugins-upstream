# Playbook rubric

Section 4 is what readers see on the page; read it before drafting any field.

A playbook holds one move a reader can try on their own product, and what came of it for those who tried: `proof` says on what product, and with what result. Never save a brand case study, and never audit one product's numbers in a `claim_check`.

## Contents

1. Is it worth saving?
2. Tactic or claim check?
3. Tags and conditions
4. How to write it
5. Evidence and sources
6. Examples
7. Read it back before you save it

## 1. Is it worth saving?

- **Private `idea`**: save it as it is; this section is advice.
- **Private `has_cases` or `proven`**: say what looks weak (fluff, missing baseline, survivorship bias) and suggest skipping it, then respect the user's choice. A move seen on one product is no weakness: write down what product that was.
- **Public**: an `idea`, a `has_cases`, and a `proven` entry alike, once checked against its sources. It must pass all three baselines and at least one addition, with no red flags. An `idea` needs a source readers can open, and quotes for every table or objection it holds; one without such a source stays private. Write `basis` on all of them: without it readers see one bare word.

**Baselines**: (1) it changes what a builder runs, skips or stops; (2) it rests on something inspectable (a page readers can open where someone argues for it, docs, live pages, metrics, first-party logs); (3) it is one move that readers can decide on by itself and try on their own product.

**Additions** (at least one): overturns an assumption or shows where it fails; explains a cause that transfers; names a costly trap or a stop-loss; brings an official rule, a test, a measurement, a verified site or a counter-example.

**Red flags** (advise skipping, unless correcting a market-wide belief or stashing a private `idea`): generic listicle; big causal claim from one spike or revenue screenshot; restatement with nothing new; disguised pitch; illegal, harmful, account-killing or dead methods.

**A test that found no clear difference** does not support the tactic, even when its write-up claims a gain. When the library already has the tactic, add the test to it as a `mixed` case: where a move made no difference is worth knowing. Otherwise leave it out and tell the user why, unless it corrects a market-wide belief (a claim check) or they want it kept anyway: then it is `has_cases`, with the flat numbers in `takeaway`.

### Risk, in proportion

Solo builders have little attention to spare. Warn about high-enforcement, irreversible harm: fraud, payment fines or bans, store removal, uncapped API bills. Do not police widely used growth tactics that merely sit near broad platform wording: judge them on mechanism, cost and the cheapest test. One `caution` on the step is enough when a platform does throttle or penalize something. Do not hunt uncited policy pages, and skip pages behind 403 or bot checks.

| Situation | Do this |
|---|---|
| Paid creator pushes, launch bursts | Focus on cost per result and a small batch; one `caution` on staggering timing and copy |
| Comment-keyword auto-DM | Focus on product gaps that break the flow and on conversion |
| Cold email, cold DM | Focus on targeting signals, reply rate and caps; one `caution` on a separate sending domain |
| Early MVP on standard tools | Put validation speed first; warn only about payments, moderation and API caps |

## 2. Tactic or claim check?

Ask what the reader does differently afterwards.

- **They carry something out: `tactic`.** It has `conditions`, `how_to.steps`, and evidence in `proof` (or the user's own `my_notes.runs`).
- **They stop believing or measuring something: `claim_check`.** It has the belief, what is true, the evidence, and (when stated in the source) where the belief still applies. It has no `conditions`, `skip_if`, `why_it_works`, `flow`, or `how_to`. Its `summary` says in one sentence what to look at instead.

Never invent steps to fill out a claim check. When the source also gives a real procedure, save that as its own tactic and link the two in `related`. Use `claim_check` only for beliefs held across a market or platform. A saved entry keeps its type: when one turns out to be the other, create a new entry and archive the old one.

### Splitting one source

Extract every independent tactic the source supports; never pad.

1. Strip brand specifics before listing candidates.
2. **One playbook = one move a builder can independently decide to adopt or skip, carry out alone, and observe its effect separately.** Test every pair A and B with two questions: *would a builder adopt just one of them?*, and *can its effect be observed separately once shipped?*
   - If both answers are yes, save them as separate playbooks. That holds for two ways that cannot be done at the same time as well (ask for payment before the first use, or after it): link them to each other as `either_or`.
   - One move that did well on one product and badly on another is one playbook, with both results.
   - Keep changes that ship together and are measured together in one playbook (such as several changes bundled into a single test), and never split sequential sub-steps of one tactic. Merge candidates that would give the reader the same advice (such as one belief told from two sides).
   - Put only the cases and numbers that prove that entry's own move in each playbook, and never pile another tactic's evidence into it.
   - Link entries split from the same source in `related` rather than merging them into one broad entry (what goes in `relation` is below).
   - *Example*: if a checkout study separately tests guest checkout, removing optional form fields, and showing total cost before checkout, save three playbooks, each with its own test numbers, linked in `related`.
3. Fold a passing mention into a parent tactic, save it as an `idea`, or skip it.
4. Check existing playbooks first and route matches to `update_my_playbook`.

### What one entry is to another

Ask in this order, and stop at the first yes:

| Ask | If so |
|---|---|
| Is it the same move? | One entry |
| Can one product do only one of the two? | Link them both ways as `either_or` |
| Do both do the same job, each on its own? | Link them both ways as `alternative` |
| Can B not be done without A, or does it not work without it? | On B, link A as `prerequisite`; on A, link B as `next_step` |
| Does one change how the other is used, or do both come from one source? | Link them with no `relation` |

- **Readers see the `why` of a link that has a `relation`**, under the title of the linked entry. Write it for them, never as a note to yourself such as `Sibling tactic from the same article`: on an `either_or` it says which products should pick that one, on an `alternative` how that way differs and when it is the better pick, on the other two what one needs from the other. Without a `relation`, only AI reads it: say in a few words what the two have to do with each other.
- **Two sides of one decision** each suit different products, and `best_for` and `skip_if` of each say which. The link lets readers weigh them: on `Ask for payment before the first use`, the `why` of `Ask after the first use` is `For apps people try out of curiosity: they pay once they have seen it work`. With three ways or more, link each to all the others.
- **Another way to do the job** is there for every reader, whether or not this one suits them: it shows a way they did not think of. `Show a streak counter` and `Email players who stayed away for a week` both bring players back, and a game can do both. On the first, the `why` of the second is `Reaches players who no longer open the game, if you have their email address`. The job is the narrow one both do, not the aim of a whole tag, such as more paying users. When there is no such entry, link none.
- **What B needs from A** goes into the `prerequisites` of B as well, as a state: readers see that line ahead of the steps, and the link only at the end of the page.
- **Earlier is not the same as needed.** A company that did A and, two years later, B says nothing about the two. Mark it when the source says that B only worked because of A, or when the steps of B start from what A brings about: a referral offer in the monthly report takes a report that people open.
- **Who marks it**: whoever saves an article marks the entries split from it. Links across articles are marked when a tag is tidied ([library-tidy.md](library-tidy.md)).

### How far is it proven?

`knowledge_status` says it, and readers see it on the page under Evidence. Ask yourself: *which number in the entry did this move itself bring about?*

| Status | What is on record | Example |
|---|---|---|
| `idea` | No site is known to do it: someone reasoned it out. It has no `proof`, and what someone only advises is in `basis` | A streak counter might bring players back |
| `has_cases` | A real site does it, with its case in `proof`, and no number is this move's own | Example Puzzle lets visitors finish a round before sign-up |
| `proven` | A number is this move's own: a controlled test, published before-and-after numbers, or the user's own runs | Example Shop split its traffic: with shipping shown on the cart page, drop-off went from 68% to 59% |

| What the source says | Avoid | Write instead |
|---|---|---|
| `Example Puzzle lets visitors play first and has 6,200 daily players.` The number is the whole site's | `proven` | `has_cases` |
| `Example Calc published 69 calculators.` It counts the work, not what came of it | `proven` | `has_cases` |
| `A new price, a shorter form and a trial together raised sales 30%.` | `proven` for each of the three | `has_cases` for each, or `proven` for one entry on the whole bundle |
| `Every shop should show shipping early.` No shop is named that did | `has_cases` | `idea` |
| `Keep product titles under 65 characters`, in the store's help pages. It is a rule, and names nobody who tried it | `has_cases` | `idea` |
| `Apps that ask for payment first turn 11% of installs into payers, the others 2%.` A billing service compared different apps, not one app before and after | `proven` | `has_cases` |
| `Half our visitors saw the yearly price first: 14% of them paid, 9% of the others.` A test of this move alone | `has_cases`, because it is only one shop | `proven` |
| `We moved the sign-up wall behind the first result, and sign-ups went from 3% to 5% of visitors.` The founder counted before and after | `has_cases`, because it was no split test | `proven` |

- Most moves from a teardown are `has_cases`: a site's growth comes from everything it did.
- An official rule is no case on a `tactic`, and what a platform counted is one ([§4](#official-rules-reports-and-a-platforms-own-numbers)). On a `claim_check` an official rule settles the belief, which makes the entry `proven`.
- Sources that disagree do not lower the status. Put each result in `proof` with the product it came from, and go by the strongest one.
- You set the status: do not ask the user about it or explain it in the entry.

## 3. Tags and conditions

Call `search_playbooks` (`mode` `catalog`) for the live tags, their `parent_id`, `aliases`, and `ai_note`. Never guess slugs when the catalog is available. When the catalog is empty (such as on a self-hosted server), use 1 to 3 short lowercase `snake_case` English tags, reusing tags already in your library first. Put the primary tag first, add at most two more, use a parent tag only when no child fits (never both), and follow each `ai_note`. Personal labels go in top-level `custom_tags`.

Tactics carry all four `conditions`. Follow the source when it states one; otherwise judge for a small team that uses AI coding and writing tools, not for the company in the story. Use `null` only when a field cannot be judged.

| Field | Values |
|---|---|
| `budget` | Extra cash beyond hosting and tools already paid for: `zero_budget` none, `low_budget` a first test up to 1,000 USD, `high_budget` more. Commission after a sale does not count. |
| `cadence` | How often the work comes back: `one_off` (set up once, occasional tweaks), `monthly`, `weekly`, `daily`. |
| `team_size` | Your own people: `solo` 1, `small_team` 2 to 5, `large_team` 6 or more. |
| `time_to_results` | `short_term` within 2 weeks, `mid_term` 2 weeks to 3 months, `long_term` longer. `null` on an `idea`: nobody has seen results yet. |

Set `applies_to` (`markets`, `languages`) only when the tactic is tied to a specific market or language.

## 4. How to write it

Write as an experienced builder sharing practical notes with a peer who never saw the source or this chat and may not work in this field. Keep simple tactics brief, and explain complex ones thoroughly enough to carry out.

### What each field holds

| Field | Role |
|---|---|
| `title` | Standalone, reusable title drafted freshly from this language's body: one move (with scope, purpose, or boundary when helpful), or the targeted truth on a `claim_check`. Like `summary`, it reaches no further than the cases or, without one, than what the source argues for |
| `summary` | What to do and one observed result taken from `proof` (or `my_notes.runs`), or, when none is known, what to do; when cases ended differently, both results, each with the kind of product. It names no company or person: `basis` and the cases do. On a `claim_check`, what to look at or do instead |
| `at_a_glance` | `best_for` (required, one sentence): the products and the situation the move suits. `skip_if`: the products it does nothing for or works against, and what happens there, only when there are such products. Both are your own judgment and may reach further than the cases ([basis-and-fit.md](basis-and-fit.md), with a list of what goes where) |
| `basis` | Where the evidence comes from, in one sentence that readers see next to the status ([basis-and-fit.md](basis-and-fit.md)) |
| `proof` | What someone tried or counted: real sites, studies, a platform's own numbers and, on a `claim_check` only, official rules. One row per case, with the fields below, its `quotes` and, for the few that need one, a `caveat` (see below) |
| `proof[].subject` | The name alone; for a report, whoever published it; when the source names nobody, what it was, such as `A furniture shop` |
| `proof[].product` | What the product is, in a few words the source supports, such as `ski tracking app, subscription`: what it does and, when the source says so, how it charges or how big it is |
| `proof[].site` | The website of exactly what `subject` names, which the page takes the logo from: the address the source gives (in the text, as the link on the name, or as their own page), or one you have opened and seen to be the one the source means. Leave it out when you cannot tell, and for a person or an unnamed case; an app that has none goes without, even when the company that makes it has one |
| `proof[].when` | When it happened: `2021`, `2021-02` when the source tells the month, or `2021-2022` when it ran across years, such as a winter season or a two-year study. Only where the source says so, and never the day an article came out: the page shows no year without it. The day you checked the case, if you note it, is `verified_at` (`YYYY-MM-DD`) |
| `proof[].data_sources` | The Quiet Winners data the case draws on, if any: `site_research` (a teardown or Site Research of the site), `official_report` (`get_teardown_report`), `live_traffic_lookup` (visits from `lookup_site_traffic`), `traffic_history` (monthly visits from `query_site_data`), `leaderboard` (`search_leaderboard`), or `public_playbook_stats` (`stats` of `get_playbook`). A self-hosted server has only `site_research` |
| `claim_verdict` | `claim_check` only: `statement`, `verdict`, `reasoning`, and optional `exceptions` (see Field notes) |
| `how_to` | Optional `prerequisites` (only what nobody can start without, such as a specific tool, a permission, or an audience, told as a state, not a task) and ordered `steps`, each with one clear action as its `title` (optional `detail`, `caution` and `examples`) |
| `why_it_works` | Optional; include only when the source explains why, readers would not see it themselves, and `best_for` does not already say it, paired with verbatim `why_it_works_quotes`. What you work out yourself shows only in `best_for` and `skip_if` |
| `comparison_table` | Use it only when one case, main or supporting, holds three or more pairs of numbers (before and after, version A and B, a site and its industry average; prices and terms count) or compares three or more options on two or more metrics: readers compare those far faster in a table than in a sentence. One table per entry, with at least 2 `columns` and 2 `rows` (one of `cells` per column), and the longer list in rows: a phone fits about 4 columns. Leave out rows that do not help the reader decide. `summary`, `takeaway`, and `caveat` then name only the headline pair; every other number stays in the table. Skip it for one or two pairs, for lifts with no baseline, and for setting several cases side by side |
| `flow` | Only when the source lays out a real multi-stage funnel or loop: each stage with a `label` of a few words and, if it helps, a short `sub` under it |
| `objections` | Who argues against the playbook: `by` names the person or publication, with a few words on who they are where readers would not know, `says` gives what they say and why in a sentence or two, and `quotes` holds their own words (required on `proven`). A result that points the other way is a case in `proof`, with its `product` and its own `outcome`, and for which products an objection is right goes in `at_a_glance` |
| `sources[].note` | AI-facing provenance notes only (such as commercial interest, a login wall, or how reliable the source is); never shown on the page |
| `my_notes` | Separate personal layer (never in the body): project-tailored `step_notes`, user-product examples, `first_test`, and first-party `runs` |

### Quotes and links

- Attach verbatim `quotes` (`{ ref, text, from_image? }`) directly on every field that states outside-source facts: `proof[].quotes`, `why_it_works_quotes`, `comparison_table.quotes`, and `objections[].quotes`.
- Copy one continuous sentence per quote, in the source's original language, only as long as needed. Never join passages with "...", quote each list item separately, and keep the punctuation exactly as it appears. A standalone line of data (such as "Click-through rate: 2.4%") counts as a quote. If your page-reading tool caps verbatim quotes shorter, split into multiple quote entries instead of paraphrasing.
- **Exact source URL match**: every quote's `ref` must point to the exact source page where that verbatim sentence actually appears, never to a different product or homepage URL. For a sentence from a retelling, roundup, or saved transcript, see "Primary sources" in §5; when a page cannot be fetched, keep the exact source passages for whoever checks the entry with `verify_my_playbook`.
- **Quote every public page a case draws on, and public pages only.** What Site Research or a report says is our own wording: state the fact in `takeaway` and name `site_research` or `official_report` in `data_sources`, with no quote and no entry in `sources`. The page links the case to the report on that site.
- Some words readers see are not in the text of the page: they stand in an image or a chart, or in a part that only shows up with scripts, such as a footnote that opens on a click. Copy them exactly as the page shows them and set `from_image` `true` on that quote: a check does not look for it in the page text. Every other quote goes without it.
- Every number and causal claim in `takeaway`, `summary`, `why_it_works`, or `claim_verdict.reasoning` must appear in the attached `quotes`, or in the research a case names in `data_sources`; if it is in neither, leave it out.
- When covering official rules of platforms, card networks, or app stores, state every condition and exception completely (such as price increases vs. decreases, all selectable durations, monthly vs. annual billing, or pause/eligibility limits): never write half a rule. A step has no `quotes`: link the rule to its source there ("Official rules, reports, and a platform's own numbers" below).
- User-run experiment results belong in `my_notes.runs` without quotes; a `proven` tactic backed only by `my_notes.runs` is valid with `proof: []`.
- `[their spam policy](R2)` links words inline to a source (`ref` in parentheses, never a URL). Never write `R1`, `[R1]`, `[Inference]`, or `[Unverified]` in the body: readers never see `ref` ids. Name the source, or who reported an unverified claim, in words ("In its public write-up, Example reported...").
- Keep schema keys, tag slugs, condition enums, and `[link text](R2)` `ref` ids in ASCII in every language. Wrap code and HTML in backticks.

### Writing rules

1. **Draft directly in the user's language from the substance**: do analysis and fact-checking however works best, then set the source wording aside and write every reader-facing field natively in the target language. Draft each language's `title` freshly from that language's completed body: never translate a title or carry over foreign phrasing. Use one name for one thing throughout, matching the catalog tag name in that language when one exists.
2. **Steps stay strictly on how to do it**: one step if one suffices. You may add practical execution advice (the actions and order to carry the tactic out), but never invent strategies, features, or premises the source did not mention. Put what the source observed in `proof`, never retold in `steps`. Any number in `steps` or `caution` must come from platform rules or a quote in `proof`.
3. **Keep optional fields genuinely optional**:
   - Write `caution` only for an official rule the step has to follow, terms it rests on that may change (§5), traps the source named, or mistakes that cause real loss (follow the same number rule as `steps`).
   - When a step asks the reader to write copy, lay out a page, or paste code, give one short example with a made-up product: `kind` `compare` with `bad` and `good`, or `snippet` with `text` to copy and, if it matters, `style` (`prose` or `code`), and a `label` that says what it shows. Otherwise leave examples out. Put user-product examples in `my_notes` (do not write both copies, and never invent prices, quotas, policies, or results for any real site or the user's product).
   - Do not write `first_test` during intake; write `my_notes.first_test` only when the user asks to try the tactic on their product.
   - Omit a step's `detail` when its `title` already says enough.
4. **Stay honest and self-contained**: credit a tactic for a number only when the source does; when metrics stayed flat or several changes ran together, report what happened before and after without claiming cause. Every `proof` row must stand on its own (who they are, what they did, and before/after merged per site, without internal version names like "v7"), and the sentence that reports something also says who said it and how many people. No to-dos.
5. **No em dashes in English**: in an entry written in English, nothing you write yourself has one (—), from `title` to the `why` of a link, examples included. Put a comma, a colon, parentheses, or two sentences instead, whichever keeps the meaning; a hyphen or a short dash there is no better. Words that are not yours stay as they are: quotes, the title and author of a source, names, copy a case really used. So do ranges, with their short dash (`2025–2026`, `$4.99–$7.99`), and a lone dash in a table cell that has nothing to show.

### Official rules, reports, and a platform's own numbers

Ask what the page tells you. Did somebody do this move, does it tell others how, or did somebody count what came of it?

- **Somebody did it: a case**, also when a company tells of its own product on its own pages, such as a game that explains on its about page how it makes the daily round.
- **It tells others how: an official rule, and no case on a `tactic`.** A platform's policy, help page, review guideline, or notice of a new feature says how something works or has to be done, and nobody tried it there. Put what it says in the `caution` or `detail` of the step it governs, or in `best_for` or `skip_if` when it decides who can use the move at all, with a link on its name. An entry left without a case is an `idea`, and `basis` says whose rules or help pages it comes from. On a `claim_check` the rule is the evidence: it stays in `proof`, with its quote.
- **Somebody counted it: a case.** That goes for a report, a survey, a study, and a platform's numbers on its own customers. `subject` is whoever published it, `product` says what they are, `takeaway` what they counted and over how many, and `when` the time the numbers cover, not the day the report came out. When the numbers are a platform's own, `takeaway` and `basis` both say so. When they set products that do this beside others that do not, `caveat` says that. When they are about something else than what came of the move, such as why people cancel, `outcome` is `reference`.

| The source | Avoid | Write instead |
|---|---|---|
| The app store's rules for subscription screens | A case named `Example Store`: `Its rules ask for the price, the length and a way to cancel on the subscription screen.` | On the step that builds the screen, **Caution:** `Show the full price, how long it lasts and how to cancel on this screen: [the store's subscription rules](R2) ask for all three.` |
| The app store's help page on short titles, and nobody who tried them | A case named `Example Store help: short titles` | On the step that writes them, **Detail:** `Keep each under 65 characters, as [the store's help page](R1) asks.` No case is left, so the entry is an `idea`, with **`basis`:** `Example Store recommends it in its help pages for sellers.` |
| A billing service compares the apps on its platform | A case named `Example Billing subscription app report`, with **Caveat:** `This is a correlation, so the cause is not proven.` | **Case:** `Example Billing`, `product` `billing service for subscription apps`, `when` `2025`, `outcome` `positive`, and no `metric`, which is for what this move itself brought about / **Takeaway:** `Example Billing compared the 4,000 apps it bills for: those that ask for payment before the first use turned 11% of installs into payers within 35 days, the others 2%.` / **Caveat:** `It compares different apps, not one app before and after the change.` |

### `caveat`: one concrete fact, or nothing

Put who did what, the number, and what else happened then in `takeaway`: a reader who has that can weigh the case. `caveat` is for one fact that changes how someone would use the tactic, and most cases have none.

Never write a sentence, or the tail of one, that only says the evidence is thin, in `summary`, `takeaway`, `metric`, `caveat`, or anywhere else: a few people's own words, not true of everyone, cause unproven, effect not measured or published. The page already shows how far an entry is proven. When a claim goes further than its source, reword the claim.

| What you know | Avoid | Write instead |
|---|---|---|
| Two users describe a habit | **Caveat:** `These are two players' own accounts and do not reflect overall retention.` | **Takeaway:** `In App Store reviews of Example Puzzle, a daily game, one player says they play every morning, another that they compare scores with friends.` |
| No result was published | **Summary:** `Example Puzzle lets visitors play first; it has not published any sign-up figures.` / **Metric:** `Not measured` | **Summary:** `Example Puzzle lets visitors finish a round before it asks for an account.` / `outcome` `reference`, no `metric` |
| Two things happened at once | **Caveat:** `The link is inferred from timing, so the cause is not proven.` | **Caveat:** `Example Puzzle also cut its price from $9 to $5 that week.` |
| A number counts something unusual | **Caveat:** `The figure is self-reported, so read it with care.` | **Caveat:** `Example Puzzle counts a player only when a score is submitted, so people who quit midway are missing.` |

### Clear on the first read

Write like a teammate, not a marketing deck. Nobody should have to stop or read a line twice:

| Where readers stop | Avoid | Write instead |
|---|---|---|
| **Stacked nouns** | `monetization friction audit` | `check where people drop off before paying` |
| **A word the entry depends on**, such as an abbreviation, an in-house name, a figure of speech, a little-known product or person. Use a plain one, or say what it is where it first comes up, from common knowledge or the source. Words every builder knows (SEO, API) need nothing | `Start dunning within a day` | `Start dunning (reminders to customers whose card payment failed) within a day` |
| **A line with two readings**, above all one that tells a result | `Sign-ups rose 3% to 5%` *(by that much, or from one to the other?)* | `Sign-ups rose from 3% to 5% of visitors` |

### Good vs. bad

| Part | Avoid | Write instead |
|---|---|---|
| **Title** (`tactic`) | `Use streamlined single-track onboarding lifecycle sequences to boost activation` | `Keep onboarding emails on one activation track instead of complex branches` |
| **Title** (`claim_check`) | `Good onboarding emails work well` *(drops the target audience)* | `Helpful, restrained onboarding emails still perform well with developers` |
| **Proof** | `Team reported v3-v5 ran with a 7-day trial and 11% conversion. Later v7 switched to annual-only.` | `In its public write-up, Northwind, a habit-tracking app, reported 11% trial-to-paid conversion when offering trials on both monthly and annual plans. After limiting trials to the annual plan, conversion reached 15% and revenue per 100 installs rose 38%.` *(with verbatim `quotes`)* |
| **Case name** | `Example Credit Union (via Example Agency, resource-page outreach)` | `Example Credit Union`, with `product` `credit union`. The agency and what it did are in `takeaway` |
| **Case website** | `example-focus.com` for `Example Focus`, guessed from the name: two apps are called that, and readers see the logo of the other one. `example-studio.com` for `Example Puzzle`, a game without a website: that is the studio that makes it | `example-ski.com` for `Example Ski`, the link on its name in the article, and `example-studio.com` for a case on `Example Studio` itself. For `Example Focus`, no `site` until you have opened the right one; for `Example Puzzle`, none |
| **Dashes** *(English)* | `Example Puzzle dropped its sign-up wall—plays per visitor rose from 1.2 to 2.1—but only 3–4% of players signed up.` | `Example Puzzle dropped its sign-up wall. Plays per visitor rose from 1.2 to 2.1, but only 3–4% of players signed up.` |
| **Year** | `2021-22` *(reads as a month)*, `2021/22 season`, or `2021-11` for a test that ran from November 2021 to February 2022 | `2021-2022`, with both years in full |
| **Words the page text lacks** | A footnote that opens on a click, quoted without `from_image`: a check does not find it | The same words, `Example Board data, January to July 2025, 1,200 ad groups.`, with `from_image` `true` |
| **Numbers that line up** | **Takeaway:** `Completion went from 48% to 57%, time to pay from 190 to 125 seconds, and refunds from 6% to 4%.` | **Takeaway:** `Example Shop, an online store, merged checkout into one page and completion rose from 48% to 57%.` / **`comparison_table`:** one row per metric under `Metric`, `Three pages`, `One page` |
| **Step** | **Title:** `Add a pre-billing notification trigger` / **Detail:** `Send users an automated notification trigger before their free trial ends so they know a charge is coming.` | **Title:** `Email trial users before their first charge` / **Detail:** *(none: the title says it all)* / **Caution:** `Link directly to one-click cancellation; burying the cancel link triggers chargebacks instead of saving renewals.` |
| **Prerequisites** | `Do SEO first` *(a task: readers cannot tell whether theirs is done)* | `Steady traffic from search every month` |
| **Example** | `snippet`: `"Hi {{name}}, your [Product] trial ends in [X] days. Click here to manage [plan]."` | `compare`, **Bad:** `"Your trial is ending soon. Upgrade today to keep enjoying all Pro features."` / **Good:** `"Your PulseMail trial ends Friday, and we will charge $29 for the annual plan then. Keep using it to stay on, or cancel in two clicks here."` |

### Field notes

- **`proof`**: results first, then `reference` rows (a live example with no reported result). `metric` is a result of this tactic, never overall site traffic; without one, leave it out. Report what the site actually did, even if your steps improve on it. A `cautionary` case is one that went wrong, with the move or without it, and `takeaway` says which. On a `claim_check`, `cautionary` speaks against the belief, `positive` for it, and one site is enough when the belief is market-wide.
- **`claim_verdict`**: `statement` uses the words people say; `verdict` must be one of `supported`, `partially_supported`, `contradicted`, or `insufficient_evidence`; `reasoning` explains what is true, with only facts backed by `proof` or `comparison_table`, and adds to the title (never just "false", since the page shows both side by side); `exceptions` appears only when the source gives one. `at_a_glance.best_for` names who tends to make this mistake.

## 5. Evidence and sources

Each entry of `sources` is one page you read, under its own `ref` (`R1`, `R2`, ...):

- `title`: readers see it. Copy it from the page (or the first line of a post that has none), leave it out when there is none or you could not open the page, and never make one up from the URL.
- `author`: who signed the page or, when nobody did, as on a help page, a rule or a company report, the organization behind it, such as `Example Store`. `publisher`: the publisher or platform, which may be the same name (default: its domain). Both fill themselves in on the user's own data and on `synthesis`.
- `url`: the public address, or null with a `locator` that says where to find a source that has none.
- `published_at`: `YYYY-MM-DD`. When the page gives less, `YYYY-MM` or null, either one with a `date_note` on what the page says about its date, such as `Dated September 2026, no day given` or `Undated help page, read in December 2026`. `verified_at`: the day you read it (default: today).
- `origin`: what kind of evidence it is: `official_doc` (a platform's own rules or docs), `controlled_test` (the page reports a test against a control group), `author_claim` (what an author says), `observed_external` (seen live or measured from outside), `synthesis` (deduced from several sources), or `first_party_internal`. `first_party_internal` is only the user's own unpublished data, such as their analytics, and nothing that stands on a public page: a founder's post on the numbers of their own app is an `author_claim`, or a `controlled_test` when it reports one.

A tactic that rests only on `synthesis` is an `idea`. A `claim_check` that rests only on `author_claim` and `synthesis` needs two such sources to be `proven`.

**Primary sources.** Cite where the evidence first appeared. An AI summary, a chat export, or notes about someone else's article point to that article: open it and cite it, never the summary. A published retelling (a digest, roundup, curated test library, or news write-up) points to an original: open it and take the numbers, quotes, and the author's own conclusions from there. Where the two differ, the original wins. If the original cannot be opened, cite the retelling as an `author_claim` and name what it retells in `sources[].note`. The user's own results stay first-party sources in `my_notes.runs`.

Check every outside source for these six issues and record what you find in `sources[].note`, which readers never see. Only what changes what a reader does goes into the playbook itself: a concrete fact about the case in `proof[].caveat` (`Example Calc already had 40,000 newsletter readers.`), and who should skip it or what to watch out for in `skip_if` or a `caution`:

1. Survivorship: one winner shown, failures hidden.
2. Hidden head start: aged domain, audience, newsletter, budget, brand.
3. Mixed attribution: undisclosed ads, seeding, or press; look at the author's other posts only when the source covers platform rules, tells of a plan or an early test, or is over 6 months old.
4. Commercial interest: sells a tool, course, agency, or slot.
5. Missing denominators: relative lifts or gross revenue without baseline, churn, refunds, or spend.
6. Age and drift: age alone is no reason to skip, since a move on pricing or testing can hold for decades. Ask whether a builder can still do it today: when the platform, channel, tool, price or rule it rests on is gone, leave it out. Open the official page the source cites; when it changed after publication, write the steps to the current version. A tactic that depends on a platform's ranking, ad auction, store review, or policy needs a source from the last two years or the platform's current page; with neither, skip it, or keep it private if the user wants it.

**When a number, or the move itself, rests on terms somebody else sets**, such as a store's commission, a payment fee, a court order or a regulation, look up how they stand now. What changes a reader's sums, or whether they can do this at all, goes where readers see it: in `skip_if` when it decides who should do it, in the `caution` of the step it touches, or in `prerequisites`. Say which month it was so, what may change, and what to work out again, and list the official page or a solid report in `sources`. While it is still being argued, tell how it stood by that month and leave the end open. The note keeps the rest. An entry that rests on no such terms needs none of this.

| What you know | Avoid | Write instead |
|---|---|---|
| Example Reads kept 17% more of a yearly plan sold on its website than of one sold in the Example Store, which may not charge for sales behind a link. A court has since allowed the store a fee, and nobody has set it yet | The body says only `A yearly plan earns 17% more on the website`, and a note that readers never see says `Check the commission before doing this.` | On the step that sends buyers to the website, **Caution:** `As of December 2026 the Example Store takes nothing on sales behind a link. [A court has allowed it a fee](R3) that is not set yet. Once it is, work out again whether the website still earns more.` |

## 6. Examples

A tactic (`title` and `summary` are top-level arguments; the JSON below is `content`):

- **Title:** Put a working calculator on the landing page for task queries
- **Summary:** Replace static how-to guides with a free calculator for each narrow search task, then offer your product under the result. Organic sign-ups rose 34% in the six weeks after the switch.

```json
{
  "entry_kind": "tactic", "knowledge_status": "proven",
  "tags": ["free_tools", "programmatic_seo"],
  "conditions": { "budget": "zero_budget", "cadence": "one_off", "team_size": "solo", "time_to_results": "mid_term" },
  "at_a_glance": {
    "best_for": "Products whose users look up a quick calculation first, such as invoicing and tax tools",
    "skip_if": "Calculations that take files or an account: visitors leave before they see a result"
  },
  "basis": "Example Calc, a freelance invoicing app, reported its own before-and-after numbers in 2026.",
  "why_it_works": [
    "Visitors typing an exact tax formula want the number immediately rather than a long guide, so answering on the page makes them more willing to click through."
  ],
  "why_it_works_quotes": [
    {
      "ref": "R1",
      "text": "People typing an exact tax formula want the number immediately, not a long guide, and getting the answer right on the page made them far more willing to click through."
    }
  ],
  "proof": [
    {
      "subject": "Example Calc", "site": "example-calc.com", "product": "freelance invoicing app", "outcome": "positive",
      "metric": "Organic sign-ups +34% in six weeks",
      "takeaway": "In its blog post, Example Calc, a freelance invoicing app, reported replacing static tax guides with interactive calculators. Organic sign-ups rose 34% in six weeks while paid conversion stayed flat.",
      "when": "2026-08",
      "caveat": "The calculators launched the same week as an annual discount campaign.",
      "quotes": [
        {
          "ref": "R1",
          "text": "Six weeks after replacing our static tax guides with live calculators in August, organic sign-ups were up 34%, though free-to-paid conversion stayed flat."
        },
        {
          "ref": "R1",
          "text": "We launched the calculators the same week as our annual discount campaign."
        }
      ]
    }
  ],
  "how_to": {
    "steps": [
      {
        "title": "Put one working calculator above the fold for each search query",
        "detail": "Render `<div data-calc></div>` with realistic defaults and no login wall."
      },
      {
        "title": "Place one product next step directly under the computed result",
        "examples": [
          {
            "kind": "compare",
            "label": "Next-step button copy",
            "bad": "Sign up free to learn more about our platform",
            "good": "Save this tax estimate and track quarterly invoices"
          }
        ]
      },
      {
        "title": "Link related calculators under each result and add a sitemap"
      }
    ]
  },
  "sources": [{
    "ref": "R1", "title": "How we replaced guides with calculators", "author": "Author", "publisher": "Example Blog",
    "url": "https://example.com/post", "origin": "author_claim",
    "published_at": "2026-10-01", "verified_at": "2026-12-01",
    "note": "Author sells a related invoicing tool."
  }]
}
```

A claim check (`title` and `summary` are top-level arguments; the JSON below is `content`):

- **Title:** More page views do not always mean growth: they can rise while sign-ups fall
- **Summary:** Track sign-ups and completed tasks instead of raw page views when judging whether a redesign helped.

```json
{
  "entry_kind": "claim_check", "knowledge_status": "proven",
  "tags": ["analytics"],
  "at_a_glance": { "best_for": "Teams that report page views as growth" },
  "basis": "Example App, a project tracker, ran a controlled test on its pricing page in 2026.",
  "claim_verdict": {
    "statement": "More page views mean the product is growing",
    "verdict": "contradicted",
    "reasoning": "In Example App's test, splitting one pricing page into five sub-pages raised page views 60% while completed sign-ups fell 4%, showing page views can climb even as conversions drop."
  },
  "proof": [
    {
      "subject": "Example App", "site": "example-app.com", "product": "project tracker", "outcome": "cautionary",
      "metric": "Views +60%, sign-ups -4%",
      "takeaway": "Example App, a project tracker, tested splitting one pricing page into five sub-pages. Page views rose 60% the same week while sign-ups fell 4%.",
      "quotes": [
        {
          "ref": "R1",
          "text": "Splitting our single pricing page into five sub-pages lifted page views 60% in the test week, while completed sign-ups dropped 4%."
        }
      ]
    }
  ],
  "sources": [{
    "ref": "R1", "title": "What our redesign did to the numbers", "author": "Author", "publisher": "Example Blog",
    "url": "https://example.com/redesign", "origin": "controlled_test",
    "published_at": "2026-09-12", "verified_at": "2026-12-01"
  }]
}
```

## 7. Read it back before you save it

Set the source aside and read the draft in the target language as a peer seeing it for the first time:

1. **Clear on the first read**: Would someone from another field have to stop anywhere, at a word nothing explains, a line with two readings, or one thing under two names? Does every field, `title` included, read like prose written directly in this language, free of translated phrasing or repeated templates from earlier entries? In English, is every em dash gone?
2. **Honest and self-contained**: Are results credited only where the source credits them, and does every `proof` row make sense without opening the source or decoding internal version names? Is every `caveat` a concrete fact about its case? Delete any line, there or elsewhere, that only says the evidence is thin. If the status is `proven`, point to the number that is this move's own; if you cannot, it is `has_cases`.
3. **Clean separation and examples**: Are steps strictly how-to with no retold source facts or invented numbers, and is everything from the user's project profile, words, or data in `my_notes` rather than the playbook body? Does every step that asks the reader to write copy, lay out a page, or paste code carry one short example?
4. **Numbers that line up sit in a table**: Count the pairs in every case, supporting ones too. Three or more go in the table, and the text keeps only the headline pair.
5. **Clean structure and sources**: No steps or conditions inside a `claim_check`, no official rule among the cases of a `tactic`, no unbacked numbers or claims, and no contradictions across fields or sources.

Then open the source again for the last check:

6. **True to the source**: Check every claim and number in `title`, `summary`, `proof`, `why_it_works`, `comparison_table`, `objections`, `claim_verdict`, and any figures or rules in `how_to.steps` and `caution` against verbatim `quotes` copied directly from the page rather than recalled (for a case that rests on Site Research or a report, against that). If the page does not say it, remove it or omit the field. (Practical traps that prevent real loss may be written in `caution` from general experience without a source quote, but any number, limit, or claim attributed to the source or platform must come from a platform rule or a quote in `proof`.) Then check each quote against the prose beside it:
   - a percentage keeps what it is a share of: `18% of shoppers surveyed have abandoned an order over X` is not `18% of abandoned orders come from X`, and figures from two different counts are never nested in each other;
   - `title` and `summary` reach no further than the cases or, without a case, than what the source argues for, and each case says what product it was when the source does;
   - `basis` tells of the same cases, with how they were measured and the year;
   - `best_for` and `skip_if` go against no case, tell no judgment as something that was seen, and name the products for which the move plainly turns around;
   - a sentence about two groups, sites, versions, or periods holds for each of them;
   - it is no stronger than the page: `a few` stays a few, one site's story stays that site's story, and a guess (`I think`, `maybe`, `likely`) is told as a guess, with whose it is;
   - what the author advises is told as advice, never as something a site did or measured;
   - a result on the same page that points the other way is in the entry too;
   - a fact from another page has that page in `sources`.

   `examples` in the body have no source behind them, so they claim nothing about a real site and give the user's own product no figure the user did not supply.
