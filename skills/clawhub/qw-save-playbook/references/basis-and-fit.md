# Where a result comes from, and where it carries over: `basis`, `best_for`, `skip_if`

Readers want to know what someone else's result is worth on their own product. `basis` says where the evidence comes from, and every word of it is on record. `best_for` and `skip_if` say which products the move suits and which it does not. That part is your judgment. Write all three once `proof` and `sources` are done.

## `basis`: where the evidence comes from

Readers see this sentence next to the status. It tells them who tried the move, on what product, how it was measured and in which year, so that they can judge how close that is to their own case. Write one short sentence, under 300 characters and far fewer in most entries, and leave out a year or a product the source does not give. The year an article came out is when something was published, not when it was done.

| What is on record | Avoid | Write instead |
|---|---|---|
| A test on one product | `Backed by real measured results.` It fits any entry | `Example Ski, a ski tracking app, ran a controlled test in 2021.` |
| Numbers someone published | `Example Calc raised sign-ups by 34%.` The result is in `summary` | `Example Calc, a freelance invoicing app, reported its own before-and-after numbers in 2026.` |
| Real sites, with no number of this move's own | `Only two small apps do it, so results may vary.` It rates the evidence | `Example Puzzle, a daily word game, and Example Forms, a form builder, both do this.` |
| Two products that went different ways | `Results were mixed.` | `A word game gained subscribers from it, and a photo editor lost some.` |
| Three or more cases | `A ski tracker and a word game gained, a photo editor lost ratings, an email client saw no difference, and a notes app only does it.` It recites the cases | `Five apps tried it, and it went both ways.` |
| Done long ago, told later | `Example Cards did this in 2026.` That is when the interview came out | `The founder of Example Cards, a bingo card maker, told of it in a 2026 interview.` |
| A platform's own numbers, or a study | `Example Billing and Example Lab both do this.` Neither is a product that does it | `Example Billing compared the apps on its own platform in 2025, and Example Lab studied 400 shops.` |
| An `idea` | `Suggested by several experts.` | `Ann Lee suggested it in her newsletter in 2026.` |
| An `idea` that comes from a platform's rules or help pages | `Example Store does this.` It tells others how to | `Example Store recommends it in its help pages for sellers.` |
| A `claim_check` | `App store rules, controlled test, 2026` A list is no sentence | `The app store's own rules say so, and Example App saw it in a test in 2026.` |

## `best_for` and `skip_if`: where the move carries over

The cases show where the move was tried. These two say where else it works and where it does not, so they may reach further than the cases. What was seen stays in `proof` and `basis`: never tell a judgment as something a product did.

Before you write them, think the move through from first principles: what makes it work, and for which products is that missing, or turned around? Draw on the cases (what the product is, how it charges, what people had just done) and on what is commonly known about how such things work, such as that ads are sold at auction. Bring in no number, and no fact about a product, that the sources do not give. Then write down where that led you, not how you got there. Add a few words on why where readers would not see it themselves, unless `why_it_works` already says it: one of the two is enough.

- **`best_for`**: the products and the situation the move suits, in one sentence.
- **`skip_if`**: the products it does nothing for or works against, and what happens there. Write it only when there are such products, and leave the field out when there are none.

Say as much as the move needs. Some are told in one line, others take two or three kinds of product to tell apart. Readers should know from it which side their own product is on.

Example Ledger, an accounting tool, paid 22% less per click in the last two weeks of December:

| Field | Avoid | Write instead |
|---|---|---|
| `best_for` | `Accounting tools that advertise in December` It only repeats the case | `Products that have little to do with Christmas, such as tools for businesses: other advertisers pull back in those weeks, and the same money buys more clicks` |
| `skip_if` | `It may not work for every product` It fits any playbook | `Products in season, such as Christmas gifts: everyone bids for the same buyers, so ads only cost more` |
| `skip_if` | `Products that sell for Christmas` It only turns `best_for` around: say what happens there, or leave it out | The same as above |
| `skip_if` | `Gift shops paid more for the same ads` It tells a judgment as something that was seen | The same as above |

Asking on the cancel page why people leave is a move with nothing more to say: `best_for` is `Subscription products with a cancel page of their own`, and there is no `skip_if`.

## What goes where

Where an official rule, a platform's numbers, a special fact about one case, an opposite result or an objection goes is in [playbook-rubric.md](playbook-rubric.md) §4.

| What you know | Where it goes |
|---|---|
| Why it works, as the source tells it, where `best_for` does not already say it | `why_it_works`, with its quote |
| Nobody can start without it, such as an account, a permission, or customers to ask | `how_to.prerequisites`, as a state readers can hold their own product against, not a task |
| It can be done, but does nothing or backfires | `skip_if` |
| What goes wrong along the way | the `caution` of that step |
| Another way of making the same decision, or another move that does the same job | a playbook of its own, linked as `either_or` or `alternative` ([playbook-rubric.md](playbook-rubric.md) §2) |

A `claim_check` has no `skip_if`, and its `best_for` names who tends to make the mistake.
