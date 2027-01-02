# Free LLM Router Skill — Free LLM APIs, No Credit Card, Automatic Failover for AI Agents

![free-llm-router-skill hero](assets/hero.svg)

```bash
npx skills add ruslaimob/free-llm-router-skill
```

**English** | [中文说明](README_CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue.svg)](pyproject.toml)
[![GitHub stars](https://img.shields.io/github/stars/ruslaimob/free-llm-router-skill?style=social)](https://github.com/ruslaimob/free-llm-router-skill)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-SKILL.md-purple.svg)](SKILL.md)

> **One skill, 9 free LLM APIs, zero credit cards.** An open-source
> [Agent Skill](SKILL.md) (`SKILL.md`) + zero-dependency Python CLI that routes
> across free-tier, OpenAI-compatible LLM providers with **automatic failover**
> when one hits its rate limit — built for **Claude Code, Cursor, Codex,
> OpenClaw** and any agent-skills compatible tool.

Free tiers are great until one provider returns `429`. This router tries your
configured providers in priority order, cools down rate-limited ones
(honoring `Retry-After`), and keeps your agent / script running — for $0.

## Providers compared (verified 2026-12-30)

> ⚠️ Free tiers, limits, models and promos **change frequently**. The table
> below was checked on 2026-12-30; always confirm current limits, model ids
> and terms on the official page / in the provider console before relying on
> them. Nothing here is a guarantee of free quota.

| Provider | Free limits (2026-12-30) | Credit card? | Env var | Caveats |
|---|---|---|---|---|
| [Google Gemini Free](https://aistudio.google.com/apikey) | Free tier, per-model/project quotas | No | `GEMINI_API_KEY` | Free-tier data may improve Google products; quotas change; verify model is free-tier |
| [OpenRouter `:free`](https://openrouter.ai/keys) | `:free` models, ~20 req/min + daily cap | No | `OPENROUTER_API_KEY` | Upstream data policies vary by model; availability fluctuates |
| [Groq](https://console.groq.com/keys) ⭐bonus | Generous free tier, per-model RPM/RPD/TPM | No | `GROQ_API_KEY` | Very fast; strict per-minute token limits |
| [NVIDIA NIM](https://build.nvidia.com/) | Free developer access / credits | No | `NVIDIA_API_KEY` | Developer-program terms; catalog changes |
| [Adaption Labs](https://adaptionlabs.ai/) | $1,000 credits promo (2026-12-29, may end) | Verify | `ADAPTION_API_KEY` | Promo may end; free plan reported non-commercial |
| [Cloudflare Workers AI](https://dash.cloudflare.com/) | 10,000 Neurons/day free | No | `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` | Neuron cost varies by model |
| [Cohere Trial](https://dashboard.cohere.com/api-keys) | 1,000 calls/month, 20 req/min | No | `COHERE_API_KEY` | Trial = evaluation / non-commercial only |
| [Kilo AI Gateway](https://kilo.ai/) | Free models ~200 req/hour/IP, anonymous may work | No | `KILO_API_KEY` (optional) | Free use may collect data — don't send sensitive code |
| [Z.AI GLM Flash](https://z.ai/) | Flash models (e.g. `glm-4.7-flash`) free, ~1 req/sec | Verify | `ZAI_API_KEY` | Availability/limits vary by region/account |

All endpoints are OpenAI-compatible (`/chat/completions`), e.g. Gemini via
`https://generativelanguage.googleapis.com/v1beta/openai/`, OpenRouter via
`https://openrouter.ai/api/v1`. Full registry: [`providers.json`](providers.json).

## How it works

```mermaid
flowchart LR
    A[Agent / you<br/>Claude Code · Cursor · Codex · OpenClaw] --> B[free-llm-router CLI<br/>zero-dependency Python]
    B -->|1st try| C[Gemini Free]
    B -->|429 / 5xx / timeout<br/>cooldown + Retry-After| D[OpenRouter :free]
    B -->|failover| E[Groq · NVIDIA NIM · Cloudflare<br/>Cohere · Kilo · Z.AI · Adaption]
    C --> F[Response]
    D --> F
    E --> F
    B -.-> G[(~/.cache/free-llm-router/state.json<br/>cooldown state)]
```

## Quickstart

```bash
git clone https://github.com/ruslaimob/free-llm-router-skill.git
cd free-llm-router-skill
pip install -e .            # optional; or just run the .py file directly

python3 free_llm_router.py list                 # 9 providers, limits, caveats
python3 free_llm_router.py chat "hello" --dry-run   # routing plan, no key/network
```

Add keys for whichever providers you signed up for (never commit them):

```bash
export GEMINI_API_KEY="..."        # from https://aistudio.google.com/apikey
export OPENROUTER_API_KEY="..."    # from https://openrouter.ai/keys
export GROQ_API_KEY="..."          # from https://console.groq.com/keys
# ...see .env.example for all 9

python3 free_llm_router.py doctor               # which keys are set (no key characters shown)
python3 free_llm_router.py chat "Explain LLM failover in one sentence"
python3 free_llm_router.py chat "hi" --provider groq
python3 free_llm_router.py providers --json
```

Example dry-run output:

```text
Dry run — routing plan (no network, no key needed):
[TRY ] gemini       gemini-2.5-flash-lite   https://generativelanguage.googleapis.com/v1beta/openai
[SKIP] groq         llama-3.1-8b-instant    https://api.groq.com/openai/v1 (missing env key)
...
[TRY ] kilo         kilo/free               https://ai-gateway.kilo.ai/api/v1
```

## Install as an Agent Skill

**Claude Code**

The recommended way for every agent is the skills CLI shown at the top:

```bash
npx skills add ruslaimob/free-llm-router-skill
```

It installs `SKILL.md` together with `free_llm_router.py` and
`providers.json`. **Cursor / OpenClaw / other SKILL.md tools** can also point
the agent at `SKILL.md` in this repo. The skill teaches the agent the safety rules:
never ask for keys in chat, never commit `.env`, warn about non-commercial /
data-training free tiers, verify limits in the console.

## FAQ

**Is it really free / no credit card?** The providers above offered no-card
free access when checked on 2026-12-30 (Adaption/Z.AI marked "verify").
Providers can change this anytime — check the signup page. This project never
asks for your card or keys.

**Which model should I use?** Defaults in `providers.json` are examples.
Verify the exact free model id in each console (e.g. OpenRouter models ending
in `:free`), then pass `--model`.

**What happens on 429?** That provider is cooled down (honoring
`Retry-After`, state in `~/.cache/free-llm-router/state.json`) and the next
configured provider is tried automatically.

**Can I use this commercially?** Depends on each provider's free-tier terms —
Cohere Trial and Adaption free plan are non-commercial, for example. Read the
terms; when in doubt, use a paid key for production.

**Dependencies?** None. Python 3.9+ standard library only.

## Contributing

Provider limits change constantly — PRs updating `providers.json` + READMEs
with an official source link and verification date are gold. See
[CONTRIBUTING.md](CONTRIBUTING.md). Never include real API keys anywhere.

## License

[MIT](LICENSE)

---

⭐ **If this saved you a credit-card signup or a 429 headache, star the repo**
so other agent builders find it — and open an issue when a free tier changes.
