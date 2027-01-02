# Agent Secret Guard — AI 编程 Agent 密钥泄露防护 Skill

![agent-secret-guard-skill hero](assets/hero.svg)

```bash
npx skills add ruslaimob/agent-secret-guard-skill
```

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue.svg)](pyproject.toml)
[![零依赖](https://img.shields.io/badge/dependencies-zero-brightgreen.svg)](agent_secret_guard.py)
[![Agent Skill](https://img.shields.io/badge/Agent%20Skill-SKILL.md-purple.svg)](SKILL.md)
[English](README.md)

**阻止你的 AI 编程 Agent 泄露 API Key。** Agent Secret Guard 是一个轻量、
Skill 优先的密钥扫描工具，面向 **Claude Code、Cursor、Codex、OpenClaw**
（以及任何支持 `SKILL.md` 的 Agent）：零依赖 Python CLI，在每次提交、推送、
发布前扫描暂存文件与工作区，报告**只输出脱敏结果**
（`路径:行号: [规则] abcd***`），绝不打印完整密钥。

> 关键词：密钥扫描 · API Key 泄露防护 · Agent Skills · Claude Code ·
> Cursor · Codex · OpenClaw · pre-commit 钩子 · .env 安全 · 凭证扫描 ·
> gitleaks 替代方案

## 为什么 Agent 会泄露密钥

AI 编程 Agent 会读取整个仓库、把文件内容贴进上下文、生成配置示例、快速
提交。最常见的泄露方式：

- 真实 `.env` 被暂存，因为 `.gitignore` / `.claudeignore` /
  `.cursorignore` 从未覆盖它。
- 一个可用的 Token 被复制进 README、测试夹具或 CI 示例，「先跑起来再说」。
- 包含凭证的调试日志或错误输出被提交。
- Agent 把用户贴在聊天里的密钥又写回文件或提交信息。

Agent Secret Guard 给 Agent 的工作流加了一个硬性检查点：
**提交/发布前先扫描 → 脱敏报告 → 泄露先轮换。**

```mermaid
flowchart LR
    A[Agent 修改代码] --> B[scan --staged 扫描暂存区]
    B -->|干净, 退出码 0| C[提交 / 推送 / 发布]
    B -->|有发现, 退出码 1| D[脱敏报告<br/>规则 + 文件:行号 + abcd***]
    D --> E[先去服务商处<br/>轮换/吊销凭证]
    E --> F[从代码中移除<br/>改用环境变量 + 占位符]
    F --> B
```

## 安装

一行搞定——零依赖，只需 Python 3.9+ 标准库：

```bash
curl -O https://raw.githubusercontent.com/ruslaimob/agent-secret-guard-skill/main/agent_secret_guard.py
```

或克隆仓库：

```bash
git clone https://github.com/ruslaimob/agent-secret-guard-skill.git
cd agent-secret-guard-skill
python3 agent_secret_guard.py scan .
```

### 作为 Agent Skill 安装

| Agent | 安装方式 |
|---|---|
| Claude Code | 把 `skills/agent-secret-guard/` 复制到 `.claude/skills/`（项目级）或 `~/.claude/skills/`（全局），并把 `agent_secret_guard.py` 放在项目根目录。 |
| Cursor | 把 `skills/agent-secret-guard/SKILL.md` 复制到 `.cursor/skills/agent-secret-guard/`，CLI 放在项目根目录。 |
| Codex | 把 `skills/agent-secret-guard/` 复制到 `.codex/skills/`（或你的 Codex skills 目录）。 |
| OpenClaw | 把 `skills/agent-secret-guard/` 复制到你的 OpenClaw skills 目录。 |

该 Skill 会指示 Agent：项目初始化时运行一次 `init`，每次提交/发布前运行
`scan --staged`，报告必须脱敏，发现真实密钥先提醒你轮换。

## 使用方法

```bash
# 项目一次性初始化：.gitignore + .claudeignore + .cursorignore + 钩子脚本
python3 agent_secret_guard.py init .
python3 agent_secret_guard.py install-hook .

# 提交前扫描（仅暂存文件）——也会作为 pre-commit 钩子自动运行
python3 agent_secret_guard.py scan . --staged

# 扫描整个工作区
python3 agent_secret_guard.py scan .

# 机器可读输出，供 Agent 与 CI 使用
python3 agent_secret_guard.py scan . --json

# 健康检查：忽略文件、被 git 跟踪的 .env、钩子是否安装
python3 agent_secret_guard.py doctor .
```

退出码：`0` 干净 · `1` 有发现（阻止提交）· `2` 错误。

输出示例（始终脱敏，绝不打印完整值）：

```text
$ python3 agent_secret_guard.py scan .
config/settings.py:14: [openai-api-key] sk-A***
deploy/notes.md:3: [github-token] ghp_***

2 potential secret(s) found in 42 file(s) scanned. Values are redacted; rotate anything real before committing.
```

## 检测范围

| 规则 | 检测内容 |
|---|---|
| `openai-api-key` / `anthropic-api-key` | OpenAI / Anthropic 风格 `sk-` 密钥 |
| `github-token` / `github-fine-grained-pat` | GitHub 经典 Token 与细粒度 PAT |
| `aws-access-key-id` | AWS Access Key ID |
| `google-api-key` | Google API Key |
| `slack-token` | Slack Bot/User/App Token |
| `stripe-live-key` | Stripe 生产环境 Secret/Restricted Key |
| `jwt` | JSON Web Token |
| `pem-private-key` | PEM 私钥头 |
| `database-url-password` | Postgres/MySQL/MongoDB/Redis/AMQP 连接串中的内嵌密码 |
| `generic-credential-assignment` | 高熵的 `SOME_API_KEY=...` / `token: ...` 类赋值 |

扫描跳过 `.git`、`node_modules`、二进制文件和超过 2 MiB 的文件。
占位符自动放行：`your-api-key-here`、`<your-key>`、`${SOME_TOKEN}`、
`changeme`，以及使用占位符的 `.env.example` 不会被误报。确认的误报可在
`.secret-guard-allow` 中按 `规则:路径通配` 窄范围放行。

## 与同类工具对比

| | Agent Secret Guard | gitleaks | trufflehog |
|---|---|---|---|
| 主要受众 | AI 编程 Agent（Skill 优先） | CI / 仓库 | CI / 安全团队 |
| 安装 | 单个 Python 文件，零依赖 | 二进制 / Go 工具链 | 二进制 |
| Agent 工作流 | 内置 `SKILL.md`：扫描 → 脱敏 → 轮换 | — | — |
| 忽略文件配置 | `init` 自动写 `.gitignore` + `.claudeignore` + `.cursorignore` | — | — |
| 历史/验证扫描 | 仅工作区 + 暂存区 | 完整 git 历史 | 在线验证凭证有效性 |
| 输出 | 始终脱敏 | 可选脱敏 | 脱敏 |

把 Agent Secret Guard 当作 Agent 提交前的检查点，同时在 CI 中保留专用
扫描器与服务商密钥扫描（如 GitHub Secret Scanning）。本工具是补充，
不是替代。

## 常见问题

**扫到了真实密钥，怎么办？**
先轮换。立即去服务商处吊销/重新签发该凭证——只要提交、推送或贴进聊天，
就视为已泄露。然后从代码中移除、改用环境变量引用、重新扫描；若曾进入
git 历史，还要清理历史。只删掉那一行远远不够。

**它会把我的密钥打印到日志里吗？**
不会。报告只包含规则、`文件:行号` 和前四个字符加 `***`。完整值不会出现
在标准输出、JSON 输出或钩子日志中。

**我的 `.env.example` 被误报了。**
请使用明显的占位符（`your-api-key-here`、`<your-key>`、`${VAR}`、
`changeme`）。如果某个值看起来像真实的高熵凭证，扫描器标记它是对的。

**如何放行测试夹具？**
在 `.secret-guard-allow` 中添加窄范围规则，例如
`openai-api-key:tests/fixtures/*.txt`。绝不要放行真实凭证。更好的做法是
像本仓库测试套件那样，在运行时拼装假密钥，让仓库里根本不存在逼真的
密钥字面量。

**能在 CI 里用吗？**
可以：`python3 agent_secret_guard.py scan . --json`，退出码为 `1` 时让
任务失败。建议与 gitleaks/trufflehog 搭配做历史扫描。

## 免责声明

Agent Secret Guard 只是一个轻量防护层，不是保证。基于模式的扫描可能漏掉
新型凭证格式，也可能产生误报。它**不能替代服务商密钥扫描**
（GitHub Secret Scanning、云厂商泄露检测）或 gitleaks、trufflehog 等
专用工具。若怀疑密钥已泄露，请直接轮换，不要依赖任何扫描器说「干净」。

## 许可证

[MIT](LICENSE)
