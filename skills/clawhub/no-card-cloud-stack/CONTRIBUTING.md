# Contributing

Thanks for helping keep the free-tier data honest — that's the whole point of this repo.

## Most valuable contributions
1. **Limit/catch corrections** in `stacks.json` — link the provider's official pricing/docs page and note the date you verified it. Update `verified_as_of` only when you re-verify the whole table.
2. **New no-card providers** — must be sign-up-able without a credit card on the free tier (not a card-required trial). Include category, free limits, the catch, best-for, signup + docs URLs.
3. **New scaffold stacks** in `scaffold_files()` — must include `README.md`, `.env.example` (placeholders only), `.gitignore`, `DEPLOY.md` with the no-card signup order, and a test.

## Rules
- **Never commit real API keys, tokens, passwords, or personal data.** Placeholders only (`your_..._here`). Run `python3 no_card_cloud.py check <dir>` on scaffolds.
- Zero dependencies: Python 3.9+ standard library only.
- Keep `README.md` and `README_CN.md` in sync.
- Keep both `SKILL.md` copies identical.

## Develop & test
```bash
python3 -m unittest discover -s tests -v
python3 no_card_cloud.py list
python3 no_card_cloud.py recommend --app fullstack --db sqlite --always-on yes
python3 no_card_cloud.py init /tmp/demo --stack cloudflare-d1 && python3 no_card_cloud.py check /tmp/demo
```
