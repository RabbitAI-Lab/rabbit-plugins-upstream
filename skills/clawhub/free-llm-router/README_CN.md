# 免费大模型路由 Skill — 免绑卡免费 LLM API 自动容灾切换（Claude Code / Cursor / Codex / OpenClaw）

![free-llm-router-skill hero](assets/hero.svg)

```bash
npx skills add ruslaimob/free-llm-router-skill
```

[English](README.md) | **中文说明**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue.svg)](pyproject.toml)
[![GitHub stars](https://img.shields.io/github/stars/ruslaimob/free-llm-router-skill?style=social)](https://github.com/ruslaimob/free-llm-router-skill)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-SKILL.md-purple.svg)](SKILL.md)

> **一个 Skill，9 家免费大模型 API，全程免绑信用卡。** 开源 Agent Skill
> （`SKILL.md`）+ 零依赖 Python CLI，在多家免费档、OpenAI 兼容接口之间
> **自动容灾切换**：一家限流（429）或宕机，自动切下一家。面向
> **Claude Code、Cursor、Codex、OpenClaw** 等兼容 `SKILL.md` 的 AI Agent 生态。

免费额度最怕一家突然返回 `429`。本路由按优先级依次尝试你已配置的服务商，
对限流的服务商做冷却（遵循 `Retry-After`），让你的 Agent / 脚本以 0 元成本持续跑。

## 服务商对照表（2026-12-30 核实）

> ⚠️ 免费额度、限流、模型和活动**随时可能变化**。下表为 2026-12-30 核实结果；
> 使用前务必到官方页面 / 服务商控制台确认当前额度、模型 ID 与条款。本表不构成
> 任何免费额度保证。

| 服务商 | 免费额度（2026-12-30） | 需绑卡？ | 环境变量 | 注意事项 |
|---|---|---|---|---|
| [Google Gemini Free](https://aistudio.google.com/apikey) | 免费档，按模型/项目限额 | 否 | `GEMINI_API_KEY` | 免费档数据可能用于改进产品；额度会变；确认模型属免费档 |
| [OpenRouter `:free`](https://openrouter.ai/keys) | `:free` 模型，约 20 次/分钟 + 每日上限 | 否 | `OPENROUTER_API_KEY` | 上游数据政策因模型而异；可用性波动 |
| [Groq](https://console.groq.com/keys) ⭐赠送 | 免费档较慷慨，按模型 RPM/RPD/TPM | 否 | `GROQ_API_KEY` | 速度极快；每分钟 Token 限流较严 |
| [NVIDIA NIM](https://build.nvidia.com/) | 免费开发者访问 / 额度 | 否 | `NVIDIA_API_KEY` | 开发者计划条款；模型目录会变 |
| [Adaption Labs](https://adaptionlabs.ai/) | $1,000 额度活动（2026-12-29，可能结束） | 需核实 | `ADAPTION_API_KEY` | 活动可能结束；免费计划据报限非商用 |
| [Cloudflare Workers AI](https://dash.cloudflare.com/) | 免费 10,000 Neurons/天 | 否 | `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` | 不同模型 Neuron 消耗不同 |
| [Cohere Trial](https://dashboard.cohere.com/api-keys) | 1,000 次/月，20 次/分钟 | 否 | `COHERE_API_KEY` | Trial 仅限评估 / 非商用 |
| [Kilo AI Gateway](https://kilo.ai/) | 免费模型约 200 次/小时/IP，可匿名 | 否 | `KILO_API_KEY`（可选） | 免费使用可能收集数据 — 勿发敏感代码 |
| [Z.AI GLM Flash](https://z.ai/) | Flash 模型（如 `glm-4.7-flash`）免费，约 1 次/秒 | 需核实 | `ZAI_API_KEY` | 可用性/限流因地区与账号而异 |

所有接口均为 OpenAI 兼容（`/chat/completions`），如 Gemini 走
`https://generativelanguage.googleapis.com/v1beta/openai/`，OpenRouter 走
`https://openrouter.ai/api/v1`。完整注册表见 [`providers.json`](providers.json)。

## 工作原理

```mermaid
flowchart LR
    A[Agent / 你<br/>Claude Code · Cursor · Codex · OpenClaw] --> B[free-llm-router CLI<br/>零依赖 Python]
    B -->|优先尝试| C[Gemini Free]
    B -->|429 / 5xx / 超时<br/>冷却 + Retry-After| D[OpenRouter :free]
    B -->|自动容灾| E[Groq · NVIDIA NIM · Cloudflare<br/>Cohere · Kilo · Z.AI · Adaption]
    C --> F[返回结果]
    D --> F
    E --> F
    B -.-> G[(~/.cache/free-llm-router/state.json<br/>冷却状态)]
```

## 快速开始

```bash
git clone https://github.com/ruslaimob/free-llm-router-skill.git
cd free-llm-router-skill
pip install -e .            # 可选；也可以直接运行 .py 文件

python3 free_llm_router.py list                     # 9 家服务商、额度与注意事项
python3 free_llm_router.py chat "你好" --dry-run    # 路由计划预览，无需 Key/网络
```

填入你已注册服务商的 Key（切勿提交到 Git）：

```bash
export GEMINI_API_KEY="..."        # https://aistudio.google.com/apikey
export OPENROUTER_API_KEY="..."    # https://openrouter.ai/keys
export GROQ_API_KEY="..."          # https://console.groq.com/keys
# 其余见 .env.example

python3 free_llm_router.py doctor                   # 检查哪些 Key 已配置（只显示已配置/未配置）
python3 free_llm_router.py chat "用一句话解释大模型容灾切换"
python3 free_llm_router.py chat "你好" --provider groq
python3 free_llm_router.py providers --json
```

`--dry-run` 示例输出：

```text
Dry run — routing plan (no network, no key needed):
[TRY ] gemini       gemini-2.5-flash-lite   https://generativelanguage.googleapis.com/v1beta/openai
[SKIP] groq         llama-3.1-8b-instant    https://api.groq.com/openai/v1 (missing env key)
...
[TRY ] kilo         kilo/free               https://ai-gateway.kilo.ai/api/v1
```

## 安装为 Agent Skill

**Claude Code**

所有 Agent 都推荐使用 skills CLI 安装：

```bash
npx skills add ruslaimob/free-llm-router-skill
```

它会把 `SKILL.md` 连同 `free_llm_router.py`、`providers.json` 一起装好。
**Cursor / OpenClaw / 其他兼容 SKILL.md 的工具**也可以让 Agent 直接读取本仓库的 `SKILL.md`。
Skill 内含安全规则：绝不在聊天里索要 Key、绝不提交 `.env`、提醒非商用 /
数据训练类免费档风险、使用前到控制台核实额度。

## 常见问题

**真的免费、免绑卡吗？** 上表服务商在 2026-12-30 核实时提供免卡免费访问
（Adaption / Z.AI 标注“需核实”）。服务商随时可能调整，请以注册页为准。
本项目绝不会向你要卡或 Key。

**该用哪个模型？** `providers.json` 中的默认模型只是示例。请到各控制台确认
确切的免费模型 ID（如 OpenRouter 以 `:free` 结尾的模型），再用 `--model` 指定。

**遇到 429 怎么办？** 该服务商会被冷却（遵循 `Retry-After`，状态存于
`~/.cache/free-llm-router/state.json`），并自动尝试下一家已配置服务商。

**可以商用吗？** 取决于各服务商免费档条款——例如 Cohere Trial、Adaption
免费计划限非商用。请阅读条款；生产环境不确定时请用付费 Key。

**依赖？** 无。仅 Python 3.9+ 标准库。

## 参与贡献

免费额度变化极快——更新 `providers.json` 与双语 README 并附官方来源链接和
核实日期的 PR 最有价值。见 [CONTRIBUTING.md](CONTRIBUTING.md)。
任何地方都不要写入真实 API Key。

## 许可证

[MIT](LICENSE)

---

⭐ **如果这个仓库帮你省了一次绑卡或一次 429 停机，请点个 Star**，
让更多 Agent 开发者找到它；发现免费档变化时也欢迎提 Issue。
