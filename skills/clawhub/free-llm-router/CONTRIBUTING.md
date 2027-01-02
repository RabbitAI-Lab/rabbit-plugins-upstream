# Contributing

Thanks for helping keep free-tier info accurate — that is the hardest part.

1. **Provider updates**: edit `providers.json` and both READMEs. Link the official docs/pricing page and note the date you verified. Never guess a limit.
2. **No secrets, ever**: no real API keys/tokens in code, tests, issues or PRs. Use placeholders. If you leaked a key, rotate it first.
3. **Code**: stdlib only, Python 3.9+. Run tests before opening a PR:
   ```bash
   python3 -m unittest discover -s tests -v
   python3 free_llm_router.py chat "hi" --dry-run
   ```
4. **New provider criteria**: usable free tier, no credit card required (or clearly marked `verify`), OpenAI-compatible endpoint preferred.
