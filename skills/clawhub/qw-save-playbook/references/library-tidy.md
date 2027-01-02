# Tidying the library

Use this when the user asks to tidy up, merge, or go through their playbooks. It brings together what belongs together: the same move saved twice, two entries that say the opposite, ways of doing one thing that cannot be done at the same time. For broken or outdated entries, run the health audit instead ([editing-playbooks.md](editing-playbooks.md)).

## 1. Read before you change anything

- Take one tag at a time, and list its entries by title and summary alone: `get_my_playbooks` (`mode` `dedup`, `tags`, `limit` 50), following `next_cursor` to the end. An edit moves an entry to the front of the list and shifts the pages, so change nothing until every page is read.
- Compare the entries under that tag with each other. When one looks as if its match sits under another tag, look with one `query` search. Put an entry in one group only.
- In a library of hundreds, start with the one or two tags the user cares about and show them that table first. When they want all of it tidied, complete every entry first (section 2), one source article at a time, then go through the tags, and check again only the entries whose text changed. Where your client has subagents, give each tag to one that only reads and reports.

## 2. Find what belongs together

Look for groups by title and summary, then open every entry of a group in full before deciding. For each pair, ask the questions under "What one entry is to another" in [playbook-rubric.md](playbook-rubric.md) §2, in that order.

Go by what the entries have people do and why that works, more than by how they are worded. The cases with their `product`, `why_it_works`, `best_for` and `skip_if` tell you:

- The same thing done, working for the same reason, is the same move.
- The same move with opposite results usually means that the reason holds for one product and not for the other. That is one entry with both results, and `best_for` and `skip_if` say which products are on which side.
- Entries that solve one problem for different reasons are different moves.

An entry with no `basis` in the list, unless it is a quick idea of the user's own, was saved before its evidence was written down. Complete the entries of a group before you compare them: check them against their sources ([reviewer-brief.md](reviewer-brief.md)), which corrects them and fills in what is missing. The rest of the library can stay as it is. Where the sources can no longer be read, compare what there is.

| What you find | What to do with it |
|---|---|
| The same move, saved twice, often in two languages | Keep the entry with the strongest evidence and add what the others have: cases with their sources, steps and cautions it lacks (`evolve`, `REINFORCE`, `addition`). Mark the others replaced by it (`SUPERSEDE`, with `patch.set_superseded.by` naming the one you kept) |
| The same move with different results, on different products | The same: every result stays, with its `product` and its own `outcome` |
| Ways that cannot be done at the same time | Keep each, and link them to each other as `either_or`, each `why` saying which products should pick that one |
| Different moves that do the same job, such as two ways to win back people who left | Link them to each other as `alternative`, each `why` on how that way differs and when it is the better pick. Where many do that job, link each entry to the few that differ most from it |
| Different moves where one needs the other, or changes how the other is used | Link them both ways, with the `relation` those questions give |
| An entry a platform rule or a newer entry has overtaken | Correct it, or mark it replaced and say by what |
| Only the tag in common | Leave them alone |

- What you move keeps its quotes word for word and gets the next free `ref` in the entry it joins. Everything else is written in the language that entry is in.
- Write `basis` again for a merged entry, to tell of every product it now holds, and go over `best_for` and `skip_if` with all the cases side by side: one that went the other way often shows whom the move does not suit.
- Choose the tags of a merged entry again, in the same update (`patch.set_tags`), from those of all the entries that went into it: three at most, the main one first ([playbook-rubric.md](playbook-rubric.md) §3). A replaced entry no longer comes up under its tags, so where only that one had a tag, bring it along if people who open that tag would want this move. Example: `Remind people before a trial ends` (`free_trial`, `lifecycle_email`) takes in `Say when the first charge comes` (`free_trial`, `churn_prevention`, `product_launch`). The merged entry gets `free_trial`, `lifecycle_email` and `churn_prevention`: whoever works on cancellations would want it too. `product_launch` stays behind: it was there only because one app tried this in its launch week. When more than three fit, keep those where the move helps most.
- Leave out a case the kept entry already has. When a merged entry would run over the size limit, keep the cases that add a product or a result.
- Before you mark an entry replaced, copy the user's own `my_notes` from it to the one you keep (`save_my_playbook`, `action` `note`). Where a project is `testing` or `working` with the replaced one, log the same state for the one you keep (`save_my_project`, `append_logs`), since it does not move by itself, and say so in the table.

## 3. One table, one yes

Show one table in the user's chat language, a row per group: what the entries say, what you would do, and what will be left. Link the titles, and leave out ids, statuses and tool names. Say how many entries stay as they are.

Where the tag covers a job with stages, put the rows under them, in the order a builder gets to them, and name the entries that stay as they are under their stage too. For entries on paywalls: `1. When people see it`, `2. What it offers`, `3. Winning back those who said no`. The stages are for this table only: save them nowhere. Leave them out when the entries do not fall into any, as happens in a library of a few dozen.

Then wait: they may strike a row or change one. Their yes covers every row it names.

## 4. Do it group by group

- Update the entry you keep first, check it, then mark the others. If a step fails, leave the rest of that group as it is, go on with the next one, and report it.
- An entry whose text you rewrote needs a new check against its sources ([reviewer-brief.md](reviewer-brief.md)): right away when the update comes back with `VERIFY_PLAYBOOK`, and otherwise when the user had it checked before. One that only got a link, or was marked replaced, needs none.
- Nothing is deleted. A replaced entry can be read with `include_superseded` and brought back, and `rollback` returns an earlier text.

## 5. Report once

How many entries there were and are now, the merged ones as linked titles with a word on what went into each, and anything that still needs the user. Leave out how you went about it.
