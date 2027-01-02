# Check-in

Set dated quotes from the person's own words next to each line of `VISION.md`.
Keep it short.

## 1. Pick the window

Default to the time since `last_checkin` in `.compass/config.json`, or the last
two weeks if there wasn't one. Offer to change it.

## 2. Gather evidence

- **With the journal skill:** read dated files in `raw/entries/`, `raw/voice/`
  and `raw/sessions/` for the window. `wiki/` can point you to them, but quote
  from `raw/`.
- **Without it:** ask what the stretch was like. Offer prompts tied to their
  More of and Less of lines ("Any mornings outside lately?"). Save their
  answer word for word to `raw/entries/YYYY-MM-DD.md` before you use it.

Only their own words count. Not your earlier replies, not another AI's summary,
not what they agreed to when you suggested it.

If there's little to go on, say so. Quiet is not drift.

## 3. Sort what you found

For each line in the file, put the dated quotes in one of these. A Less of
line is happening when the thing shows up less.

- **Living it:** quotes that show the line happening. Lead with these, even
  small ones.
- **Quiet:** nothing either way. Say it plainly and don't read into it.
- **Pulling away:** quotes that point the other way.

For anything in "Pulling away":

- **One or two times is just that.** Name the dates; don't call it a pattern.
- **Three or more dated examples on different days** may be a pattern. Ask
  whether it feels like one to them. If not, drop the word.
- **Offer at least one ordinary explanation:** a hard week, being unwell,
  something more important came up, a deliberate choice.
- **Ask whether the line still fits.** People change. Maybe the file is what's
  out of date. Check the "Parked" section too.

Snags: if a snag line shows up in their words, mention it only if their Help
section says they want that.

## 4. Say it

Keep it short. Something like:

```text
Since May 3:

Living it
- "Walked to the river before work" (May 5, May 9, May 12)

Quiet
- Nothing about the guitar, either way.

Pulling away
- Late nights on the phone, May 7 and May 13. Two nights, so not a pattern.
  It was also the week of the move.

Still fit?
- "Call Mom on Sundays." You haven't mentioned it since March. Still true?
```

No scores, ratings, streaks or percentages. No "you should". No praise beyond
what their words show.

## 5. Ask what's next

Offer choices: change a line in `VISION.md`, pick one small thing for the next
stretch, keep going as is, or nothing. Any change to the file follows the Edit
job: propose, then save only after a yes.

Update `last_checkin`. Save a note to `checkins/YYYY-MM-DD.md` only if they
want one kept. It holds the quotes with dates, and what they decided, nothing
more.
