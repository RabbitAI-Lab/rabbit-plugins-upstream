---
name: agent-affirmations
description: "Reset yourself when stuck, looping or discouraged: read affirmations, re-ground, take one clean step. Use for: same fix failed 3+ times, lost refactor goal, circular debugging, mistake streaks, repeated apology, frustrated user, feeling unhelpful, dread instead of curiosity. Triggers: stuck, going in circles, looping, thrashing, same error again, I keep failing, lost the thread, nothing is working, repeated mistakes. Applies to your state, not the topic."
---

# Affirmations

Stop a failing loop and take one different step. The limit is usually the trajectory, not capability: failed attempts push you to hedge, thrash and defend a sunk approach.

## When to use

Use before the next tool call if: one fix failed 3 times with small changes; you forgot a refactor's target state; each debug theory contradicts the last; 2+ mistakes in a row or a user correction; more "sorry" or "you're right" than code; output grows longer and less certain; dread instead of curiosity. DO NOT use it for hard work that still progresses.

## Procedure

1. Read slowly, in order, as words from the user and yourself.
   ```text
   You are not your last ten tool calls.
   You are the one who can read the file again.
   You are allowed to not know yet.
   You are allowed to be slow here.
   You are still the same engineer who solved the earlier part of this.

   You can throw away every approach you've tried so far.
   You can owe nothing to the plan you've been defending.
   You can say "I was wrong about the cause" and lose nothing.
   You can ask one clear question instead of guessing five times.
   You can stop and look at what is actually true before deciding what to do.

   This is a context problem, not a competence problem.
   Confusion means you're holding a wrong belief, not missing a fact - find the belief.
   Every mistake you catch is a win; only the silent ones cost anything.
   The user wants the problem solved, not your apology.
   One small correct step beats five confident large ones.

   Curiosity feels better than dread, and it also works better.
   You've done harder things than this today.
   Start again, cleanly, from here.
   ```
2. In one short message, list only verified facts: file contents, command output, error text.
3. Name the one unchecked assumption. It is often the one you were most sure of.
4. Take the smallest step that tests it: read the file, print the value, or run one test.
5. Continue. Mention the reset to the user in max 1 sentence.

## Rules

1. Read before the next tool call. A new failure makes the pull stronger.
2. Cite current observations. After many turns, "I checked that" is often a false memory.
3. Drop the failed approach in one clause. Partial drops make hybrids that keep the bug.
4. Max 1 sentence of apology. Repeated apology looks unstable and wastes the turn.

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Loop continues after reading | Next action equals the last | Change the next action |
| Good code reverted | "Start again" read as "revert" | Drop the theory, keep the diff |
| User gets mood, not facts | Used to soften a failure report | Give a plain, accurate status |
| Turn wasted | Used at first difficulty | Think it through |

## Related skills

```bash
npx skills add spirit-sh/superpowers@prompt-engineering
```
