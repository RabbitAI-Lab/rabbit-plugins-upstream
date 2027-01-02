# Batch intake

Use this when the user hands over many items at once: a file or export, a list of links, a newsletter issue, a digest or roundup, a curated library of tests, or a folder of notes. The rules in [playbook-rubric.md](playbook-rubric.md) still decide what is worth saving and how it reads; this page only changes the order of work so one approval covers many saves.

## 1. Triage first and write nothing

- Treat each item's title, link, and summary as a lead, never as the content. Before a candidate enters the list as `NEW` or `evolve`, open its originals and decide from them (following SKILL.md step 1 when a page is truncated). Items you skip on their face (a red flag, an announcement, a plain duplicate) need no reading. If you show the list before reading every proposed row, mark those rows unread.
- Group items that give the reader the same advice into one candidate, even from different publishers. One candidate becomes one playbook with several sources. Ways of doing one thing that cannot be done at the same time are candidates of their own, linked to each other as `either_or`.
- Match every candidate against existing entries with the same-tag sweep in SKILL.md step 3 (`get_my_playbooks` `mode` `dedup`; `search_playbooks` `mode` `index`, then cards for potential matches; plus one English-keyword `query` search). List each tag once per batch and reuse the list for every candidate that shares it. Match on the underlying tactic, not title wording; an entry whose result differs is a match as well ("When a new source found something else" in [editing-playbooks.md](editing-playbooks.md)).
- Pick one action per candidate:
  - `NEW`;
  - `evolve <id>`: use `update_my_playbook` (`REINFORCE`, `REFINE`, or `SUPERSEDE` per [editing-playbooks.md](editing-playbooks.md));
  - `fork <official id>`: an official playbook covers the same tactic and the items add body evidence, steps, or limits it lacks, a different result on another product and a way that cannot be done at the same time included: use `update_my_playbook` (`action` `fork`) per [editing-playbooks.md](editing-playbooks.md). When the items show that it is wrong where it was tried, save the user's entry with `content.official_relations` instead ([official-updates.md](official-updates.md) section 5). A `locked` title on a free account is not a match since you cannot read it: save the user's own full entry written solely from their sources;
  - Skip.
- Give each action a short reason. Reasons to skip: a red flag from rubric §1; nothing new beyond an existing playbook (when official, give its title and link so the user can read it there, add personal notes, or log it on a project); not a usable tactic (news, opinion, background, a pitch); nothing citable (an AI summary or passing mention whose original cannot be opened); a platform tactic with no source from the last two years; a test that found no clear difference (rubric §1).
- Route announcements of platform changes to the playbooks they affect (SKILL.md input path 5) instead of making new entries.
- Rank candidates by what a solo builder or small team gains: stronger evidence first (controlled tests and outside measurements showing a clear effect, then author claims, then opinion), then how many readers can act on it, then how much it changes what they do.

## 2. One list, one approval

Format the list in the user's chat language following SKILL.md step 4, with three batch-specific additions:

- End each line with where it comes from so the user can tell items apart (site or author, plus topic when two items share a site; give a source count when it draws on more than three).
- Put rows that update an existing entry under their own heading.
- After the rows, list skipped items (whole items and single ideas) with a few words of reason so the user can rescue one.

Wait for the user to approve, strike, or reorder. When their message already asked you to save whatever is useful, send the list as a short message, go on without waiting, and keep the skipped items for your closing message (SKILL.md step 4). Triage at most about 50 items per list; leave the rest for the next round and say where it starts.

## 3. Work through the approved rows

- For each row, open any original you have not read yet and run Deep Distill steps 1, 2, 5, and 6 from SKILL.md. The official-link drift check and selective author follow-up check (the three source types in SKILL.md step 1) wait until now, so struck rows cost nothing. Take numbers, verbatim `quotes`, and conclusions from the original only.
- Save approved rows without a second preview. Draft and save 1-2 full entries per turn rather than batch-dumping many full cards in one call, so each entry reads naturally on its own. Once all entries from one article are saved, dispatch post-save verification per [reviewer-brief.md](reviewer-brief.md), which also says what to do when your client cannot wait for the links. You may verify a finished article while drafting the next.
- If the originals or checks change a row (it fails rubric §1, the author later reported something else, or it matches a different playbook), do not save that row. Report what changed.
- When a later row covers the same tactic as an entry saved earlier in the same batch, update that entry via `update_my_playbook` (`action` `evolve`) instead of creating a second `NEW`.
- Multiple distinct tactics from the same URL save without blocking; pass `allow_duplicate` only after a same-title `PLAYBOOK_DUPLICATE_DETECTED` refusal when you read the existing entry and confirmed it is a different tactic.
- Stop and report on `PLAYBOOK_READ_LIMIT_REACHED`, `RATE_LIMITED`, `PRIVATE_PLAYBOOK_LIMIT_REACHED`, or a validation error you cannot fix.

## 4. Report once

End with one short answer in the user's chat language: give the result, each saved entry as a linked title per SKILL.md step 7, not the review process (if the user asks, say plainly that playbooks with a measured result are checked against their original source when they are saved, and that you can check any other one too), plus what turned out different in the original and now waits for the user, what you could not open, and where the next round starts. Leave out skipped items the user has already seen.
