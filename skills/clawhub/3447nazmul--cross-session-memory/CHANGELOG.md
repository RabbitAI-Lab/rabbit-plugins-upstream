# Changelog — cross-session-memory

## 0.1.0 — data update 2026-11-28 (no code change)

- Star counts re-verified via GitHub API 2026-11-28: Mem0 69,564
  (was 69,290), Letta 25,570 (was 25,505), Zep/Graphiti 33,151
  (was 32,971). Updated in SKILL.md, README.md and MEASUREMENTS.md.
- Tests re-run 2026-11-28: 14/14 green. No version bump.

## 0.1.0 — data update 2026-11-21 (no code change)

- Star counts re-verified via GitHub API 2026-11-21: Mem0 69,290
  (was 69,116), Letta 25,505 (was 25,470), Zep/Graphiti 32,971
  (was 32,885). Updated in SKILL.md, README.md and MEASUREMENTS.md.
- Tests re-run 2026-11-21: 14/14 green. No version bump.

## 0.1.0 — data update 2026-11-17 (no code change)

- Star counts re-verified via GitHub API 2026-11-17: Mem0 69,116
  (was 68,802), Letta 25,470 (was 25,415), Zep/Graphiti 32,885
  (was 32,741). Updated in SKILL.md, README.md and MEASUREMENTS.md.
- Tests re-run 2026-11-17: 14/14 green. No version bump.

## 0.1.0 — 2026-11-11 (sample)

First sample build. File-first memory store (`scripts/memory.py`,
stdlib only): `init`, `remember`, `recall`, `brief`, `forget`,
`supersede`, `expire`, `session-end`, `audit`, `export`, `status`.
Secret refusal on write, scope isolation, TTL expiry, history kept
on supersede and forget, token-budgeted resume brief. 14 tests
(see `MEASUREMENTS.md` for the real run).
