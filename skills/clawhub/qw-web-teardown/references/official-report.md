# When an official report exists

Cloud version only. `official_report.exists` `false` (and `on_board` `false`) only means that this account cannot see one. There may still be one, so never tell the user there is none, and do not bring the subject up; if they ask, say that this account sees none. Bad: "example.com has no official report yet, so I will tear it down from scratch."

Read the rest when `plan_teardown` returns `official_report.exists` `true`, before you quote. However old the report is, the user hears that it exists, what date its data is from, and what it costs. It changes what you say and offer in the **Ask** step of the skill, not how you ask: with an interactive choice tool, call it with the question and options below, and never list or number the options in the message. Without one, the message says what the question would.

- **Already bought** (`official_report.purchased` `true`)
  - Message: they can read the official report first with `get_teardown_report`, before spending on a fresh run, and how much of their own AI that run uses.
  - Question: that they own the official report, that reading it is free, the date of its data and, over 30 days, how many days ago that is; what a fresh teardown costs, at most, and how long it takes; their balance.
  - Options: read the official report (no cost, recommended) / run a fresh teardown (price and minutes) / not now.
- **Not bought**
  - Message: compare what two ways give, in plain sentences, not as a list, and bring up no third one. The official report has all six chapters, hands-on testing and the scorecard, and uses none of their AI. A fresh teardown in the scope they asked for uses their own AI (say how much), and everything in it is gathered today. Name as extra only what that scope lacks: `full` has all three too, except hands-on testing when there is no browser; `quick` has none of them. `official_report` already carries what you need, so do not open the report to quote it.
  - Question: what the two cost and how old the report's data is, worded like the examples below. The official report: `official_report.price_credits`, opens at once, data as of `official_report.data_as_of`. The fresh teardown: `quote.credits`, at most `quote.max_credits`, `host_effort.minutes_low`–`minutes_high` minutes. Then their balance.
  - Options: unlock the official report (price, opens at once) / run a fresh teardown (price and minutes) / a lighter scope or not now.

`official_report.freshness` says which of those two to recommend and put first, and how the question speaks of its data:

- `current` (up to 30 days): the official report. Say what date its data is from, without a warning. "The official report on example.com costs 90 credits and opens at once, with data as of 30 November. A fresh teardown costs 120 credits, at most 180, and takes 40–60 minutes. You have 640 credits. Which one?"
- `aging` (31 to 60 days): the official report. Say what date its data is from, how many days ago that is (`official_report.data_age_days`), and that it leaves out what changed since. "The official report on example.com costs 90 credits and opens at once. Its data is from 10 November, 51 days ago, so it leaves out what changed since: monthly visits went from 3.2 million in September to 4.1 million in November. A fresh teardown costs 120 credits, at most 180, and takes 40–60 minutes. You have 640 credits. Which one?"
- `dated` (over 60 days): the fresh teardown, with the official report as the other way, never left out. "A fresh teardown of example.com costs 120 credits, at most 180, and takes 40–60 minutes. There is also an official report for 90 credits that opens at once, but its data is from 20 August, 133 days ago: monthly visits went from 1.1 million in August to 4.1 million in November. You have 640 credits. Which one?"

`official_report.monthly_visits` has the visits of the report's month and of the latest one. When it is there, say in one clause how they moved, as above; when it is not, say nothing about visits, and never fill the gap from another source.

When the balance does not cover the report, still offer both, with the fresh teardown first, and say in the question how many credits are missing.

When the user asked for a scope narrower than `full`, you may add in one sentence what a full run would cost (`full_mode_comparison`).
