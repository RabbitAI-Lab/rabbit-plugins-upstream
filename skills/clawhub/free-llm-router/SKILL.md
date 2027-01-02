---
name: free-llm-router
description: "Free LLM API failover router skill for AI agents — no credit card required. Use when the user wants free LLM APIs, free-tier models, or automatic failover/routing across Google Gemini Free, OpenRouter :free, Groq, NVIDIA NIM, Adaption Labs, Cloudflare Workers AI, Cohere Trial, Kilo AI Gateway and Z.AI GLM Flash. Works as an Agent Skill (SKILL.md) for Claude Code, Cursor, Codex, OpenClaw and other agent-skills compatible tools. OpenAI-compatible endpoints, zero-dependency Python CLI, health check (doctor), rate-limit (429) cooldown and automatic provider switching. Keywords: free LLM API, no credit card, free tier, LLM router, failover, agent skills, Claude Code skill, Cursor skill, Codex skill."
---

# Free LLM Router Skill

Route chat requests across **free, no-credit-card** OpenAI-compatible LLM APIs
with automatic failover: if one provider is rate-limited (429), down (5xx) or
times out, the next configured provider is tried automatically, and the failed
one cools down (honoring `Retry-After`).

Providers: Google Gemini Free · OpenRouter `:free` · Groq · NVIDIA NIM ·
Adaption Labs · Cloudflare Workers AI · Cohere Trial · Kilo AI Gateway ·
Z.AI GLM Flash. See `providers.json` / README for limits and caveats
(verified 2026-12-30; **free tiers change — always verify in the console**).

## When to use

- User wants a free LLM API / free model without binding a credit card.
- A free provider hit its rate limit and the user wants automatic switching.
- User asks which free providers exist, their limits, or signup links.
- An agent workflow needs a cheap/free fallback model via an
  OpenAI-compatible endpoint.

## Safety rules (must follow)

1. **Never ask the user to paste an API key in chat.** Tell them to put keys in
   environment variables or a local `.env` file (see `.env.example`), which
   must never be committed (`.gitignore` already covers it).
2. **Never print, log or commit real keys.** `doctor` reports only whether each key is set or missing and never shows any part of a key; keep it that way.
3. **Check provider terms before use**: some free tiers are non-commercial
   (e.g. Cohere Trial, Adaption free plan), some may train on free-tier data
   (e.g. Kilo free/anonymous, some OpenRouter `:free` upstreams, Gemini free
   tier). Warn the user; never send secrets/sensitive code to such providers.
4. **Free tiers change.** Limits, models and promos (e.g. Adaption $1,000
   credits) may end without notice. Verify model ids and quotas in each
   provider console; do not promise a limit is guaranteed.
5. Do not sign up for accounts, bind cards, or accept paid plans on the user's
   behalf. Signup is the user's own step; provide the link from `providers.json`.

## Workflow for the agent

1. Show options: `python3 free_llm_router.py list`
2. Check what is already configured (set/missing only, no network):
   `python3 free_llm_router.py doctor`
3. For missing providers, give the signup URL from `list`/`providers.json` and
   the exact env var name to set (e.g. `export GEMINI_API_KEY=...` in their
   shell / `.env`). Do not ask them to share the value.
4. Preview routing without spending quota or needing keys:
   `python3 free_llm_router.py chat "hello" --dry-run`
5. Run a real request with failover:
   `python3 free_llm_router.py chat "Explain failover in one sentence"`
   Optional: `--provider groq`, `--model <model-id>` (verify the model is
   actually free in that provider's console first).
6. If all providers fail, report each attempt (provider, status) and suggest:
   check `doctor`, verify model id is free-tier, wait out cooldowns, or add
   another provider key. Do not retry in a tight loop against a 429.

## Commands

```bash
python3 free_llm_router.py list                 # providers, limits, caveats
python3 free_llm_router.py doctor               # which env keys are set (no key characters shown)
python3 free_llm_router.py doctor --probe       # + one tiny live request
python3 free_llm_router.py chat "prompt"        # failover chat
python3 free_llm_router.py chat "prompt" --dry-run
python3 free_llm_router.py chat "prompt" --provider openrouter
python3 free_llm_router.py providers --json     # machine-readable registry
```

Cooldown state: `~/.cache/free-llm-router/state.json` (safe to delete).

## Notes

- Zero dependencies: Python 3.9+ stdlib only (`urllib`).
- Cloudflare needs both `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
  (account id is substituted into the base URL template).
- Kilo free models may work anonymously (`KILO_API_KEY` optional) — with the
  data-collection caveat above.
- Default model ids in `providers.json` are examples; verify in the console.
