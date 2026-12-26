# Tests

Run from the skill folder:

```text
python3 -m unittest tests.test_memory -v
```

Stdlib `unittest` only, no installed packages. Each test builds its
own temporary store and drives the real CLI through `subprocess`, so
the cross-session test is honest: a record written by one process is
read back by a later, separate process.

Covered: init, remember/recall round-trip, duplicate refusal,
cross-process persistence, recall ranking, scope isolation, supersede
history, forget tombstone, TTL expiry, secret refusal, brief budget,
session-end episodes, audit pass/fail, export digest.
