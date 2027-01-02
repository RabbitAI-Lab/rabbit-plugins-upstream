# No-Card Cloud Stack Skill — 免绑卡免费部署与免费数据库速配

![no-card-cloud-stack-skill hero](assets/hero.svg)

```bash
npx skills add ruslaimob/no-card-cloud-stack-skill
```

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue.svg)](pyproject.toml)
[![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](no_card_cloud.py)
[![Agent Skill](https://img.shields.io/badge/Agent%20Skill-SKILL.md-purple.svg)](SKILL.md)
[English README](README.md)

**0 元部署真实应用——免绑信用卡、免「试用转付费」、休眠/暂停限制提前说清。**

面向 **Claude Code、Cursor、Codex、OpenClaw** 等兼容 `SKILL.md` 的 AI Agent 的 [Agent Skill](SKILL.md) + 零依赖 Python CLI。横向对比真正**免绑卡**可用的免费云：Cloudflare Pages/Workers/D1/KV、Railway Free、Neon Postgres、Turso、Supabase Free、GitHub Pages/Codespaces；按你的应用形态推荐架构选型，一键生成可部署脚手架，并给出免卡注册/部署的准确顺序。

> ⭐ 如果它帮你省下一次绑卡注册，点个 Star 能让更多开发者找到它。

## 快速开始（一行命令）

```bash
git clone https://github.com/ruslaimob/no-card-cloud-stack-skill.git && cd no-card-cloud-stack-skill && python3 no_card_cloud.py recommend --app fullstack --db sqlite --always-on yes
```

免安装、零依赖——仅用 Python 3.9+ 标准库。

```bash
python3 no_card_cloud.py list                                   # 全部免卡免费云 + 坑点
python3 no_card_cloud.py recommend --app bot --db postgres      # 选型推荐（含警告）
python3 no_card_cloud.py init my-app --stack cloudflare-d1      # 生成可部署脚手架
python3 no_card_cloud.py check my-app                           # 校验文件 + 扫描密钥泄露
```

## 作为 Agent Skill 安装

把 skill 文件夹复制到你的 Agent 的 skills 目录（各工具/版本路径不同，请查其官方文档）：

```bash
# Claude Code（项目级或用户级 skills 目录）
cp -r skills/no-card-cloud-stack ~/.claude/skills/
# Cursor / Codex / OpenClaw：将 skills/no-card-cloud-stack/ 复制到该工具
# 文档所述的 skills 目录，或让它直接读取本仓库根目录的 SKILL.md
```

然后对 Agent 说：*「帮我免费部署这个应用，不要绑卡」*——该 Skill 会让它先确认应用形态、给出带警告的选型、生成脚手架并按顺序引导注册部署，同时拒绝索要你的信用卡与密钥。

## 免绑卡免费云全景（2026-12-30 实测核对）

| 服务商 | 类别 | 免费额度 | 绑卡？ | 坑点 | 最适合 |
|---|---|---|---|---|---|
| **Cloudflare Pages** | 静态托管 | 无限带宽，500 次构建/月 | 否 | 构建次数有上限 | SPA、文档、落地页 |
| **Cloudflare Workers** | 无服务器 API | 10 万请求/天，10ms CPU/请求 | 否 | 10ms CPU 较紧 | 边缘 API、Webhook——**不休眠** |
| **Cloudflare D1** | SQLite 数据库 | 5GB，500 万读/天，10 万写/天 | 否 | SQLite 方言，按行计量 | 与 Workers 同地部署的 DB |
| **Cloudflare KV** | KV 存储 | 1GB，10 万读/天，1 千写/天 | 否 | 最终一致，写额度低 | 配置、开关、缓存 |
| **Railway Free** | 容器托管 | $5/月用量，约 0.5GB 内存 | 否 | 空闲/额度耗尽会**休眠** | Docker 应用、机器人 |
| **Neon** | Postgres | 100 个项目，1GB，100 CU-时/月 | 否 | 缩容到零，冷启动 | 无服务器 Postgres + 分支 |
| **Turso** | SQLite/libSQL | 100 个 DB，5GB，5 亿读/月 | 否 | libSQL 模型 | 多个小库 / 按租户分库 |
| **Supabase Free** | Postgres+Auth | 2 个项目，500MB，含 Auth/存储 | 否 | **闲置约 1 周暂停** | 一站式后端 |
| **GitHub Pages** | 静态托管 | 1GB 站点，约 100GB/月软带宽 | 否 | 免费版需公开仓库，仅静态 | 文档、个人站 |
| **GitHub Codespaces** | 开发环境 | 每月免费时长（以官方为准） | 否 | 额度有限，非生产托管 | 浏览器开发机 |
| **Render Free**（附赠） | 容器托管 | 免费服务，时长上限（查官方） | 否 | 会停机，冷启动慢 | 能容忍冷启动的 Web 服务 |

机器可读完整数据（含注册/文档链接）：[`stacks.json`](stacks.json) · `python3 no_card_cloud.py list`

## 我该选哪套架构？

```mermaid
flowchart TD
    A[你要上线什么?] --> B{纯静态站?}
    B -->|低流量| C[github-pages]
    B -->|中流量 / 以后要后端| D[cloudflare-d1<br/>Pages + Workers + D1]
    B -->|否| E{需要现成 Auth/存储?}
    E -->|是| F[pages-supabase<br/>警告: 闲置1周暂停]
    E -->|否| G{长驻进程 / 轮询机器人?}
    G -->|是| H[railway-neon<br/>警告: 休眠, $5用量]
    G -->|否| I{需要真 Postgres?}
    I -->|是| J[cloudflare-neon<br/>Workers + Neon]
    I -->|SQLite / 无| D
```

```mermaid
flowchart LR
    U[用户] --> P[Cloudflare Pages<br/>无限带宽]
    P --> W[Cloudflare Workers<br/>10万请求/天, 不休眠]
    W --> D1[(D1 SQLite 5GB)]
    W --> KV[(KV 1GB)]
    W -.-> N[(Neon Postgres)]
    P -.-> S[(Supabase Auth/DB)]
```

## 脚手架模板

| 模板 | 生成内容 | 注意 |
|---|---|---|
| `cloudflare-d1` | `wrangler.toml`、Worker API（`/api/health`、`/api/items`）、`schema.sql`、`DEPLOY.md` | 10ms CPU/请求 |
| `cloudflare-neon` | Worker + Neon 密钥注入、无服务器驱动说明 | Neon 冷启动 |
| `railway-neon` | `railway.json`、零依赖 Python `app.py`、变量配置指南 | 休眠 + $5 用量 |
| `pages-supabase` | Pages 站点 + Supabase RLS 优先指南 | 闲置 1 周暂停 |
| `github-pages` | `index.html` + GitHub Actions Pages 工作流 | 仅静态 |

每套脚手架都含 `README.md`、`.env.example`（仅占位符）、`.gitignore` 与写明**免卡注册顺序**的 `DEPLOY.md`。`init` 默认拒绝覆盖非空目录（`--force` 除外）；`check` 校验必备文件并扫描明显密钥泄露（API Key、Token、私钥）。

## 示例

```bash
# 常开全栈 + SQLite → Cloudflare Workers + D1（不休眠）
python3 no_card_cloud.py recommend --app fullstack --db sqlite --traffic medium --always-on yes

# 需要 Postgres + Auth → Pages + Supabase（带暂停警告）
python3 no_card_cloud.py recommend --app fullstack --db auth

# Telegram/Discord 机器人 → Railway + Neon（带休眠警告与 Webhook 替代方案）
python3 no_card_cloud.py recommend --app bot --db postgres
python3 no_card_cloud.py init my-bot --stack railway-neon
python3 no_card_cloud.py check my-bot
```

## 常见问题

**真的免费且免绑卡吗？**
截至 2026-12-30，上表每家都提供无需绑卡即可注册的免费档。免费政策常变——CLI 与 Skill 都会提醒你去官网核对当前价格/绑卡要求；若注册流程索要信用卡，立即停下换一家。

**最佳默认 0 元全栈是哪套？**
Cloudflare Pages + Workers + D1：无限带宽、10 万请求/天、5GB SQLite，且**不休眠不暂停**。短板是每请求 10ms CPU。

**Supabase、Neon、D1、Turso 怎么选？**
要现成 Auth/存储 → Supabase（会暂停）。要真 Postgres 特性/分支 → Neon。SQLite 放 Workers 旁 → D1。多个小库 → Turso。

**能免费跑机器人吗？**
Webhook 机器人放 Workers 最稳。轮询/长驻机器人适合 Railway，但它会休眠——休眠期间可能漏消息。

**本仓库含真实密钥吗？**
不含。只有 `.env.example` 占位符。提交前可用 `check` 扫描脚手架。

## 免责声明

免费档额度、配额与绑卡要求经常变化，且因账号/地区而异。本文数据于 **2026-12-30** 依据各服务商官方文档核对整理；使用前请务必到官网价格页确认当前条款。免费档无生产 SLA——请提前知道哪个上限会先撞到、升级路径是什么。

## 参与贡献

额度/坑点纠错是最有价值的 PR——见 [CONTRIBUTING.md](CONTRIBUTING.md)。更新日志：[CHANGELOG.md](CHANGELOG.md)。

## 许可证

[MIT](LICENSE)
