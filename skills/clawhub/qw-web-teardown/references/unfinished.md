# When a teardown of this site is not finished

Read this when `plan_teardown` returns `unfinished`, before you ask, and when `confirm_teardown_plan` answers `TEARDOWN_ELSEWHERE`. It changes what you say and offer in the **Ask** step of the skill, not how you ask: with an interactive choice tool, call it with the question and options below, and never list or number the options in the message. They also replace the options for an official report; name such a report in one sentence at most.

A site has one teardown at a time. Confirming a new quote ends the unfinished one: its answers and evidence are kept and used, what it had not collected is not charged, and whoever still works on it is told to stop. So ask every time, even at 0 credits.

## Is someone still working on it?

`unfinished.last_active_minutes_ago` is the time since its agent last did anything. An agent at work is seldom quiet for more than a few minutes.

- **About ten minutes or less**: another conversation is probably working on it right now, so it is still running.
- **Longer**: it stopped partway.
- You ran it yourself in this conversation, or the user says the other one is closed: it stopped partway, whatever the minutes say.

## What to say and offer

Your quote is for the scope of your call. When the call had no `mode` and no `focus`, that is the scope of the unfinished teardown, and the price is what finishing it still costs. It is a full teardown only when `scope.mode` says `full`.

The message is one or two plain sentences: what was started and when ("a quick check, about two hours ago"), how far it got, what it has cost, and how much of their own AI your quote uses. Say how far in words, going by `answered` and `questions`, not as a count of research items. Bad: "40 of 101 are answered." Good: "A bit under half of the research is in, and nothing is written yet." When it is less than a full teardown and the user named no scope, add that they can have the full one instead; for that, call `plan_teardown` again with `mode` `full` and ask with its price. What each option is and costs goes into the tool, not into a list in the message.

The question says how it stands first, then the price with its cap, the balance and the minutes of your quote:

- Stopped partway: "The teardown of example.com stopped partway. Finishing it costs 45 credits, at most 68, and takes 20–40 minutes. You have 640 credits. What would you like?"
- Still running: "Another conversation is working on the teardown of example.com, last active 2 minutes ago. Moving it here costs 45 credits, at most 68, and takes 20–40 minutes. You have 640 credits. What would you like?"
- When your quote is 0 credits, say that finishing costs nothing more, leave out the cap and keep the minutes.

Say times the way people do, and call it the teardown: no ids, no field names.

Three options, the recommended one first:

| The user asked for | It stopped partway | It is still running |
| --- | --- | --- |
| a teardown, no scope named | finish it / start over / not now | let it finish there / move it here / not now |
| another scope than `unfinished` has | what they asked for / finish the unfinished one / not now | let it finish there / what they asked for, here / not now |
| to start over | start over / finish it instead / not now | let it finish there / start over here / not now |

- **Finish it**, **move it here**: the quote of a call without `mode`, `focus` and `start_over`.
- **Start over**: the price and minutes in `unfinished.start_over`. Everything is looked up again; the old answers stay on file as older versions.
- **What they asked for**: its own quote. It uses what the unfinished one found and ends it.
- **Let it finish there**: nothing is started or paid for here.
- Whatever starts here while the other conversation is still at work says so in the option itself: "stops the other conversation; what it has not saved yet is lost".

Every option that costs something carries its price. When you lack one, call `plan_teardown` once more for it: quoting is free.

## After the answer

- **Finish it, move it here, or what they asked for**: `confirm_teardown_plan` with the `plan_token` of that quote. Its cards cover only what is still open.
- **Start over**: if your quote was not made with `start_over`, call `plan_teardown` again with the same scope and `start_over` `true`, then confirm that one. Ask again only when it costs more than you said.
- **Let it finish there**: confirm nothing, and leave its cards alone. When the user asks something about the site meanwhile, answer from `get_site_research` with only the `site`: it shows what has been saved so far. Say what is not known yet. If they need one more figure right away, `query_site_data` gets it outside the teardown and charges per call: quote it and ask first.
- **Not now**: confirm nothing. The unfinished teardown stays as it is.

## When confirming answers `TEARDOWN_ELSEWHERE`

Another conversation changed something at this site after your quote. Nothing was started or charged here.

- `state` `running`: it has just started a teardown. Call `plan_teardown` again and ask as above.
- `state` `finished`: it has just finished the one you asked about. Tell the user, with the report's `url` when there is one, and stop there. Plan again only if they want it done anew.
