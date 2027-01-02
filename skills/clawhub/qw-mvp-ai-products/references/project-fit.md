# Does this playbook fit the user's product?

Use this when the user asks whether a tactic suits their product, and whenever you recommend one. Claim checks have nothing to carry out, so they have no fit.

A playbook says what others tried and on what product. Whether it fits does not turn on how alike the two products look: products of different kinds can meet the same conditions, and two of the same kind can differ on the one that matters. Ask whether what makes the move work is true of the user's product.

## Work it out

1. **What makes it work.** Take the reason from `why_it_works`. When the source gives none, work it out from the cases and say that it is your reading.
2. **What has to be true for that.** Start from `best_for` and `skip_if`: the playbook's own judgment of which products it suits, and which it does nothing for or works against. Whoever wrote it did not have this product in mind, so go on to the conditions that decide it here. Read them off the cases (`product`, how it charges, what people had just done, how much traffic it had), `conditions`, `prerequisites`, each step's `caution`, and `sources[].note`.
3. **Check each one against the user's product**: met, not met, or not known. Look up what you can (`get_my_projects`, the workspace, their site, their own numbers) and ask one short question about what is left and matters. Never guess.
4. **Look at it from three sides**, and keep what changes the answer:
   - *The product*: where it would sit, what it interrupts, what it clashes with.
   - *Running it*: whether they have the traffic, the channel and the hands it takes, and enough users for the effect to show in their numbers.
   - *The person using it*: what they are after at that moment, and whether they would react as the people in the cases did.
5. **Say which it is, with the condition that decides it**: it fits as it stands (`good_fit`), it fits once something changes (`conditional_fit`, and what), or it does not fit (`poor_fit`).
6. **Give the smallest test**: one change, who sees it, the number to watch, the line where it counts as working, and the line where they stop. Offer to keep it in `my_notes.first_test`.

A read also brings the playbooks it links to (`related_playbooks`). Look at them before you answer:

- **What this one builds on** (`prerequisite`): see whether the user has that already. If not, that is where they start.
- **The other side of the same decision** (`relation` `either_or`): say which of the two to try first, by the condition that sets them apart. More cases on one side do not make it the better one for this product.
- **Other ways to do the same job** (`alternative`): name them whether or not this one suits the product, each with how it differs (`why`), so that the user does not settle for the first move they came across. When this one does not suit, read the one that looks the better pick and offer it.
- **The others** may change how this one is used.

When you find a kind of product that a playbook of the user's own works against and that its `skip_if` leaves out, offer to add it (`patch.set_at_a_glance`), without anything about their product.

Answer in that order, in plain words: the verdict, the conditions one line each with where they stand, the test, then the other ways to do the job. Leave the names of fields and ratings out. The rating belongs to this user's product, so it never goes into the playbook itself.

## When you recommend a playbook

Say three things with every one you name, without being asked, in a sentence or two:

- **where its evidence comes from**: `basis`, put into the user's language. When it has none, say the same from `proof` and `sources`: who tried it, on what product, how it was measured and when;
- **whether it suits the user's product, and why**: which side of `best_for` and `skip_if` it is on, and the condition it may not meet, or that it meets them all;
- **what to try first**.

Example, to the maker of an invoicing tool: `Put a working calculator on the landing page. Example Calc, a freelance invoicing app, says its organic sign-ups rose 34% in six weeks. It already had 40,000 newsletter readers to send there, and you start from search alone, so begin with one calculator for the query you already rank for and give it a month.`
