# What proof each kind of work needs

Read this when the work is not just "a web page changed".

## By kind of work

| Work | Minimum proof | Easy to forget |
|---|---|---|
| Web UI change | tests + `--url` on all devices + you looked at the screenshots + you clicked the changed control | iPhone size, landscape iPad, the empty and error states |
| Bug fix | a test that failed before and passes now (show both runs) + the original steps no longer break | the same bug in a sibling code path |
| API or backend | tests + one real request against staging with real-shaped data | auth, pagination, empty results, timeouts |
| Integration (payments, email, AI, shipping) | one real sandbox call and its response | mocked tests prove only your own code |
| CLI or script | run it on a real input, show stdout and the exit code, run `--help` | bad input, missing file, re-running twice |
| Config or deploy | the running service answers (status + a body check), logs have no new errors | the environment you did not test (prod vs preview) |
| Data migration | row counts before and after on a copy, one sample row compared | rollback |

## Traps that produce false "done"

1. "Tests pass" while the suite ran zero tests, skipped everything, or you changed the tests. `proof.py` catches the zero-tests case and a green build with no test count (`BUILD SUCCESS`) only.
2. Checking one screen size. An app checked only at iPad width was broken on an iPhone.
3. A page that loads (HTTP 200) with the wrong thing on it. Use `--expect-text` for the words you changed, and click the control.
4. A preview that is not the build you changed. Confirm the deployed commit or the new text is really there.
5. Cached pages. If the page looks old, add a cache-busting query string and say so.
6. Console errors from your own code dismissed as "just warnings". First-party errors are failures; another site's blocked analytics script is only a warning.
7. A screenshot you did not open. The file existing is not the same as the page looking right.
8. "It worked once." Run the check twice when the code involves timing, animation or network.

## Reading the device table

- Overflow `+Npx`: the page is N pixels wider than the screen. Phones show it zoomed out or scrolling sideways. Find the element named under "cut off".
- Cut off at the right edge: an element sticks out past the screen. Rows meant to swipe sideways, and marquees inside a clipped box that fits the screen, are ignored.
- Small taps: under 44px is hard to hit with a thumb. A warning by default, a failure with `--strict`.
- Third-party failures: another site's file failed to load. Could be your ad blocker or DNS filter. A warning.
- No viewport meta tag: phones render the desktop layout shrunk. A warning.

## What this skill does not prove

Real device behavior (browsers are emulated), logged-in flows, performance under load, accessibility, security, and whether the design is good. If the user cares about one of these, say it was not checked.
