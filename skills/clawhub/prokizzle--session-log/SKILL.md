---
name: session-log
description: Turn journal entries or voice-note transcripts into a readable, dated log for a therapist, a coach or the person's own review. Use when the user wants to prepare for a session or share a stretch of notes. Cleans up transcription only; never summarizes or interprets.
license: MIT-0
---

# Session log

Make a stretch of notes readable for someone else, without changing what was
said.

Read `references/safety.md` first. It overrides everything here.

## Steps

1. **Find the range.** Look in `exports/` for the last log and start the day
   after it ends. If there isn't one, offer choices: last week, last two weeks,
   last month, or other dates.
2. **Find the notes** in `raw/entries/` and `raw/voice/`, or wherever the person
   points. If the same recording appears twice, use it once.
3. **Ask what to leave out** if some notes are clearly about something else, such
   as work or errands. Offer: leave those out, keep everything, or let me choose.
4. **Clean up the text** using the rules below.
5. **Show it before saving.** The person decides what someone else gets to read.
6. **Save** to `exports/session-log-YYYY-MM-DD-to-YYYY-MM-DD.md`. Don't send it
   anywhere.

## Clean up

- Words the transcription clearly got wrong. If you're unsure, keep the word and
  add `[unclear]`.
- Punctuation and paragraph breaks.
- Stutters, and filler that makes it hard to read. Leave enough that it still
  sounds like them.

## Leave alone

- Every idea, including the ones that repeat.
- Their words. "Gonna" stays "gonna".
- Changes of mind and corrections.
- Pauses, sighs and laughter, if the transcript has them.
- Anything dark, blunt or uncomfortable. Don't soften it. If it suggests they may
  be in danger now, follow `references/safety.md` before going on.

No summary, no themes, no comments. If they want those, that's a separate
request and a separate file.

## Format

```markdown
# Session log: March 2 to March 14, 2026

*Transcription cleaned up. Nothing summarized.*

---

## Monday, March 2, 2026

### 9:40 PM

Text.

---

## Left out

- March 5, 1:10 PM: work call notes
```

Always include **Left out**, even if it only says "Nothing". Whoever reads the
log should know if something is missing. If the person wants an item kept
private, write "One note, by choice" and don't describe it.

Tell them where the file is, the dates it covers, how many notes went in and how
many were left out.
