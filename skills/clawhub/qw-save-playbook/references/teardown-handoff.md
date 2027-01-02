# Extracting playbooks from a teardown

Use this when distilling a completed teardown or Site Research (`get_site_research` / `get_teardown_report`), or when handed off right after a teardown in `qw-web-teardown`. The rules in [playbook-rubric.md](playbook-rubric.md) still decide what is worth saving, how to split independent moves, and how every field reads; this page covers the teardown evidence rules and the post-teardown offer order.

## 1. Post-teardown offer (deferred deduplication)

When offering reusable playbooks right after delivering a teardown report or chat answer:

- **Offer only what is worth keeping.** A report lists every move that worked, small ones too. The user's library takes fewer: offer a move when it passes the bar for public playbooks, which is all three baselines, at least one addition and no red flag ([playbook-rubric.md](playbook-rubric.md) §1). Hold every lead the writer returned to it (your own findings when there was no writer), by what you already know of the site, without rereading the research for more, and **never pad**. What falls short stays in the report: leave it off the list and say nothing about it.
  - Left off: `Put a link to the paid version at the top of the README`. Anyone would think of it, and whoever does not loses little.
  - Offered: `When traffic spikes, run paying customers' jobs first and let free ones wait`. It names a costly trap: Example Render let everyone in at once, and people who had paid waited for hours.
  - **You set the status** (rubric §2): most moves from a teardown are `has_cases`, because the site does them and nothing measures one alone. `proven` takes a number in Site Research that belongs to that move. Never claim an unmeasured effect, and never credit one feature with a whole-site number.
  - **If nothing passes**: skip the selection prompt and close with **one brief plain line** stating that no standalone reusable playbooks stood out from this teardown (never omit silently).
- **Zero pre-delivery deduplication**: do not call `search_playbooks`, `get_my_playbooks`, or `get_playbook` before delivering the report link or answer, and do not label candidates as new or existing yet.
- **Message first**: the report link (or answer) and brief takeaways, then the moves that passed as a numbered list, best first (a move with a result of its own before the others), in the user's chat language. One plain line each, worded as in SKILL.md Step 4: the concrete action, then why it is worth keeping, in one sentence and told through what happened on that site. No internal terms, tags, statuses, or IDs, no word on how an entry would be filed or that a result is missing. How you ask is set here, not in Step 4, and nothing is said about what you left off.
  - Bad: `2. Let visitors finish a round before sign-up. No result measured yet, so I would save it as an idea.`
  - Good: `2. When traffic spikes, run paying customers' jobs first. Example Render let everyone in at once, and people who had paid waited for hours.`
- **Then ask what to save, in the same turn**: a list without the question is only half an offer. The options are always these three, however many candidates there are and whatever the tool allows: save all (say how many) / I'll pick some / read the report first, save nothing now. With a single candidate there are two: save it / read the report first, save nothing now. A candidate is never an option of its own.
  - **With an interactive choice tool** (any tool that shows the user a question with options to click), call it right after the message: one question, single select. The message does not ask. Some clients cut or cover the message while the tool is open, so the question has to make sense by itself: say the report is saved, and name every candidate by number and short title.
    - Bad: "Save the 3 moves from this report?"
    - Good: "The example.com report is saved. Which of its moves should go into your playbooks? 1 First label without an account; 2 Watermark on the free download; 3 One page per ingredient"
  - **Without one**, or when the message is the answer to a focused question and must not be cut, close the message with one plain line: they can reply with the numbers, with "all", or skip for now.
- **After the answer**, your next message gives the report link again, because the first one may not have been seen in full.
- **If the user wants to pick**, show the numbered list once more and ask for the numbers in one plain line, without calling the tool again. Numbers they typed into the tool's own text field are already that answer. Save exactly what the numbers name, and do not ask a second time. A move they name that was not on your list is saved like the others.
- **If the user skips**, acknowledge it in one brief phrase (they can ask later to extract playbooks from this report), end the turn, and do not offer again.

## 2. After the user picks (or on a direct teardown extraction)

1. **Read what the research concluded, then what to quote**: for the research items behind each move, call `get_site_research` with `detail` `findings`, and again with `evidence` (`get_teardown_report` for an official report). Do not draft from chat memory alone. The writer's line is raw material: it has no steps, and nothing on who should skip the move or why it works.
   - **The title names an action and what it acts on.** It holds one move and carries no name of the site or of its features, and no term only this site uses.
     - Bad: `Cap full free previews at 2 and promise the watermark goes without a re-render`. Two moves, in words a builder of anything else cannot follow.
     - Good: `Show every result for free and open only the first few for download`.
   - **A finding's `statement` is what the case says.** It is what the evidence adds up to: take it as it stands and put it in `takeaway`.
     - Finding: `One clip, a near miss on the last tile, drew 1.4 million views as daily players went from 900 to 6,200 in four days.`
     - Bad: `Example Puzzle posted five clips in a week, with 12,000 to 1.4 million views each, and daily players went from 900 to 6,200.` The clip that mattered is lost in a range.
     - Good: `Example Puzzle posted five clips in a week. One, a near miss on the last tile, drew 1.4 million views as daily players went from 900 to 6,200 in four days.`
   - **The evidence is what the case quotes**: copy a sentence for every fact in it that stands on a public page (section 3).
2. **Run full deduplication**: follow SKILL.md step 3 (`search_playbooks` `mode` `catalog` -> same-tag sweep across `get_my_playbooks` `mode` `dedup` and `search_playbooks` `mode` `index` -> cards for potential matches -> one `query` search -> inspect matching entries).
   - If the user started from a direct request without naming specific tactics yet (for example, "extract playbooks from example.com"), ask once in plain words per SKILL.md step 4 before writing.
   - If the user already selected candidates from a post-teardown offer (all of them, or by number, in the tool or in a reply), act on the deduplication result directly without asking a second time where their choice already covers it:
     - **New tactic**: save it via `save_my_playbook` (`action` `create`, with the evidence per section 3) with the status its evidence supports. `has_cases`: `outcome` `reference` and no `metric`, then reply with the returned `url` as a link on the title. `proven`: verify per [reviewer-brief.md](reviewer-brief.md), then reply with the linked title. Never write in `summary` or any other field that a result is missing (rubric §4): the page shows how far an entry is proven.
     - **Official playbook already covers it** (nothing new to add): save nothing, also when the user asked to save every move, and share the linked official playbook title (optionally offer to attach it to a project).
     - **Private playbook already covers the same tactic**: when only appending this site as supporting proof (`update_my_playbook` `action` `evolve`, `evolution_action` `REINFORCE`, `change_type` `addition`, leaving existing steps intact), update directly, verify, and reply with the linked title noting the added case. When steps, scope, or the choice it is about would change (`REFINE` or `SUPERSEDE` per [editing-playbooks.md](editing-playbooks.md), or `fork` of an official playbook), confirm in one plain line before updating.

## 3. What a case from a teardown rests on

- Verified teardown evidence has `origin` `observed_external`, unless the page is something else, such as an author's post or an official rule ([playbook-rubric.md](playbook-rubric.md) §5). Attach the verified site in `proof` (`site`, `product` for what it is in a few words, `verified_at`, `data_sources` `site_research` or `official_report`). Never create brand-bound case entries.
- **Public pages**: put the original page `url` in `sources[]` and the sentence that stands on that page, as Site Research recorded it, in `quotes`. When that evidence has no title, open the page and copy it; if you cannot, leave `title` out.
- **Everything else is our own research**: automatic data, your hands-on test, and every conclusion in Site Research. State the fact in `takeaway`, and that is all: it is not a quote, and it gets no entry in `sources`. `data_sources` makes the page link the case to the user's report on that site.
  - Bad: a source `puzzle.example: clips against daily players`, published by Quiet Winners, with no `url`, and a quote from it: `The five clips drew 12,000 to 310,000 views.` The reader gets a title that opens nothing and our own sentence in quotation marks.
  - Good: the five clip pages in `sources`, each quoted in its own words, the view counts in `takeaway`, and `data_sources` `["site_research"]`.
- **Verification** (when a save asks for it): what has no public page cannot be looked up, so pass the exact Site Research excerpts behind it, labelled by case, per [reviewer-brief.md](reviewer-brief.md).
