# Contributing

Thanks for helping make AI coding agents safer to use.

## Ground rules

- **Never commit a real secret** — not in code, tests, fixtures, docs, or
  commit messages. Test credentials must be assembled at runtime from
  fragments (see `tests/test_guard.py`) so no real-looking literal exists
  in the repo. If you ever expose a real credential, rotate it first.
- Keep the CLI **zero-dependency** (Python 3.9+ standard library only) and
  single-file. That constraint is the product.
- Findings must stay **redacted**: rule, `file:line`, first four characters
  plus `***`. No code path may print a full matched value.

## Development

```bash
git clone https://github.com/ruslaimob/agent-secret-guard-skill.git
cd agent-secret-guard-skill
python3 -m unittest discover -s tests -v
python3 agent_secret_guard.py scan .   # must stay clean on its own repo
```

## Adding a detection rule

1. Add the pattern to `RULES` in `agent_secret_guard.py`, ordered from most
   to least specific (specific provider rules before the generic rule).
2. Add a test with a runtime-assembled fake that asserts the rule fires,
   plus a placeholder case if the format has a common example form.
3. Document the rule in both `README.md` and `README_CN.md`, and add a
   `CHANGELOG.md` entry under `[Unreleased]`.
4. Confirm the self-scan is still clean — the scanner must not flag its
   own repository.

## Pull requests

- Small, focused changes with tests.
- Explain false-positive/false-negative trade-offs for rule changes.
- Update both READMEs when user-facing behavior changes.
