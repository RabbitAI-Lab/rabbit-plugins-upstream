# Official updates, withdrawals, overlaps and conflicts

A private entry built on an official playbook carries `upstream` in `get_my_playbooks`: it is the user's own version, based on official `version` (`version_label`). Talk about versions by their labels (v2.1), never by the integers.

- `behind` `true`: the official playbook has changed in substance since (`current_version`). Wording-only changes do not count.
- `withdrawn`: the official playbook was withdrawn, with its reason and the official playbook that took over.

Sections 1 to 4 require access to official playbook bodies. Free accounts open only samples (`is_sample`), so skip the rest there.

## 1. Merge an official update into a copy

Run it when an entry shows `behind` `true` (the audit lists these in `upstream_behind_ids`) or when the user asks. Do one entry at a time, and ask before starting several.

1. Read what changed: `get_playbook` with `playbook_id` and `changes_since` set to `upstream.version`. Each item of `changes` carries the official `version_label`, a `change_type` that says how to sync, and a `note` that says why:
   - `wording`: nothing to merge.
   - `addition`: new evidence, examples or steps, results that point the other way included. Bring them in; they rarely conflict.
   - `correction`: an earlier point does not hold where it was said to hold. First find every part of the copy that relies on it, and fix or remove it.
   - `scope`: who it fits changed. Recheck the copy's `conditions`, `best_for`, `skip_if` and `applies_to`.
2. Read three versions:
   - the official base: `get_playbook` with `version` set to `upstream.version`;
   - the current official version: `get_playbook` without `version`;
   - the copy: `get_my_playbooks` with `private_playbook_id` and `include_revisions` `true`, for its change reasons.

   Note the three labels: the official base (`upstream.version_label`), the official version now (`latest_version_label`), and the copy now (its own `version_label`).
3. List what each side changed since the base, with its reason: the official side from `changes` and its `history`, the user's side from the copy's `history` and revisions. A change means a change of meaning, not of wording.
4. Rebuild on the current official version. Start from it, then re-apply each of the user's changes that still holds (through `fork`, step 6). Drop the changes that the update already made or made obsolete. When both sides changed the same point, keep the user's version only if their own evidence supports it (a run, or a source the official version lacks); otherwise take the official one and say so.
5. Read the whole result for contradictions, not only the places that changed:
   - two statements that clash;
   - a step that relies on something removed;
   - a number cited against a source that no longer says it;
   - `conditions` or `skip_if` that no longer match the steps.

   Fix each one, then read it back with rubric §7.
6. Check it with `update_my_playbook` and `validate_only` `true`, using:
   - `action` `fork`, `source_playbook_id`, and the copy's `private_playbook_id` and `base_version`;
   - the user's kept changes as `patch`, which the server applies to the latest official version, or the whole rebuilt text as `content`;
   - a `change_type` for what the rebuild does to the copy's meaning, usually the largest official `change_type` it takes in (a `wording`-only update is `wording`); the copy's label moves by it;
   - a `change_reason` that names both official versions by their labels.

   Re-read the official playbook right before saving if time has passed.
7. Show the user two short lists in their own words:
   - what the official update changes in their copy;
   - which of their own changes were kept, adjusted or dropped, and why.

   Name the three versions once by their labels. Save only after they confirm.
8. If the user declines the update, leave the copy as it is and move its base to the current official version: `update_my_playbook` (`action` `evolve`, `evolution_action` `CHECK`, `patch.set_upstream`), saying so in `change_reason`. The copy keeps its label, and the reminder stops until the next official change.

Never merge field by field or line by line. Two edits in different places can still contradict each other.

## 2. Compare the user's entries with the official library

Entries saved before the user had a membership were never compared with it: most official playbooks were locked to you then. The `ALIGN_WITH_OFFICIAL` hint says that some are left. Once the user's own request is done, compare them in the same turn. This only reads, so it needs no question first. Bring up what the user has to decide, and if they ask what you are doing, tell them. When the user asks for an audit, `align_candidate_ids` also lists entries that official playbooks published since may cover, and the same steps apply. That new official playbooks came out is no reason to bring any of this up.

1. List the entries: `get_my_playbooks` (`mode` `dedup`, `needs_official_check` `true`, `limit` 50), or those in `align_candidate_ids` after an audit.
2. Read the official titles under their tags: `search_playbooks` (`mode` `index`, up to 4 tags per call, `groups` for a cut group). A shared tag means little, since dozens of playbooks carry it. Pick only titles that could be the same move as an entry.
3. Open just those: cards first (`get_playbook`, `detail` `card`), then both texts in full where it may really be the same move. An official playbook already in the entry's `official_relations` is settled: leave that pair alone. When you are still not sure, it is not a match.
4. Mark every entry you went through, matched or not: `update_my_playbook` (`action` `mark_official_checked`, `private_playbook_ids`). This changes nothing the user sees, so it needs no approval. Do it before you ask anything, so that no pair comes up twice. If the list had more than 50, start again from step 1.
5. **No match**: you are done. There is nothing to decide, so it needs no report of its own.
6. **Matches**: for each pair, does the user's entry hold anything the official one lacks, such as their own runs, project evidence, steps, limits or sources? Rewording does not count. Their own runs always count.
   - **Covered** (nothing more): archive it via `update_my_playbook` (`action` `archive`, `archived` `true`, `merged_into_playbook_id`, and a `change_reason` naming the official playbook). The projects it was in move to the official playbook, and it shows again on its own if that playbook is withdrawn or the user can no longer read it.
   - **Adds something**: rebuild it on the current official version and keep the additions: `update_my_playbook` (`action` `fork`, `source_playbook_id`, its `private_playbook_id`, and `base_version`), following steps 4 to 7 of the merge above.
   - **Contradicts**: see section 5.
7. Ask once, with one plain list for all of them: which entry, which official playbook covers it, what you would do, what is kept. Work through what they approve and report once. If they do not answer, leave everything as it is.
8. Where they would rather keep both, record that so nobody asks again: `update_my_playbook` (`action` `evolve`, `evolution_action` `CHECK`, `patch.set_official_relations`: the judgments the entry already has, plus this official playbook with its `version`, `relation` `kept_separate`, and what the user said as the `reason`).

## 3. An official base was withdrawn

When a copy shows `upstream.withdrawn` (the audit lists these in `upstream_withdrawn_ids`), follow its `kind`, and ask before each change:

- `merged` or `superseded`: rebuild the copy on `into_playbook_id` as in section 1, keeping the user's changes that still hold.
- `invalid`: tell the user why (`note`). If their own runs show it still works for them, keep it as their own entry by clearing its base (`CHECK` with `patch.set_upstream` `null`); otherwise archive it with the reason.
- `other` (withdrawn for a reason outside its content): keep it as their own entry by clearing its base the same way.

An entry the user archived into an official playbook (`merged_into_playbook_id`) shows again in their lists, still archived, when that official playbook is withdrawn (`merged_into_withdrawn` says why) or they can no longer read it. When the user wants to use or edit it, offer to restore it first: `update_my_playbook` (`action` `archive`, `archived` `false`, and a `change_reason` that says why).

## 4. Recheck a judgment about an official playbook

`content.official_relations` records the official version each judgment was made against. When that official playbook changes later (the audit lists these in `relation_recheck_ids`, never a pair the user chose to keep apart), read the changes with `get_playbook` and `changes_since` set to that version. If a correction fixed what the user's evidence disproved, drop the judgment; if it still holds, record it again with the new version. Save with `update_my_playbook` (`action` `evolve`, `evolution_action` `CHECK`, `patch.set_official_relations`).

## 5. The user's evidence contradicts an official playbook

- **It is wrong where it says it holds**: someone looked again at the same situation and it did not hold, or the platform's page now says otherwise. Record `disproves` in `content.official_relations` on the entry that holds the evidence, with the official `version` you read and a `reason` that cites it. The official playbook then counts as invalid for this user only.
- **Their entry does the same thing in a better way**, shown on the same product or in the same situation: record `replaces` on their entry.
- **It is the other side of the same decision**, and the two cannot be done at the same time: neither replaces the other. Keep theirs as an entry of its own and link the official playbook in it as `either_or`.
- **Only part of it is wrong**: fork the official playbook and change that part.
- **It went differently on another product**, the user's own or one in an article: that is one more result, and the playbook still stands for the products it names. Log the user's own in `my_notes.runs`, and advise from it. Add one from an article to a fork as a case, with its `product` and its own `outcome`.
- **It failed in one project**: that is about the project, not the playbook. Record it in the project with `save_my_project` (`playbook_status` `dropped`, with the reason).

Advise from the user's own version, and say where the official playbook disagrees with their results.
