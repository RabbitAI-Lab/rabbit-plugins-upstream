# Showreel —— 一条命令，把你的仓库做成电影预告片 🎬

![Showreel hero](assets/hero.svg)

[English](README.md) | **中文说明**

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![零依赖](https://img.shields.io/badge/dependencies-0-blue.svg)
![无需 API Key](https://img.shields.io/badge/API%20key-not%20needed-purple.svg)
![纯本地](https://img.shields.io/badge/runs-100%25%20local-orange.svg)

你的仓库很好，但第一屏是一堵文字墙。**Showreel 解决前 3 秒**——一条命令把任意 GitHub 仓库、照片或想法变成：

- 🎬 **15 秒竖屏（9:16）宣传视频**——动态字体、轮廓光扫射、粒子（浏览器一键录 WebM，发 X / TikTok / 小红书 / B站）
- 🖼️ **README 动态首图**（`hero.svg`，SMIL 动画，GitHub 上直接动）
- 🃏 **1200×630 社交分享卡**（`share-card.svg`）
- ✍️ **中英双语推广文案**（含话题标签）

纯本地、零 API Key、零依赖。你的照片永远不离开本机。

## 安装

```bash
npx skills add ruslaimob/showreel-skill
```

或手动：

```bash
git clone https://github.com/ruslaimob/showreel-skill
cd showreel-skill
```

通过 `SKILL.md` 兼容 Claude Code、Cursor、Codex、OpenClaw。

## 第一条提示词（复制给你的 Agent）

```text
用 Showreel skill：运行 `python3 showreel.py repo . --theme neon`，
把 hero.svg 放到我 README 顶部，并告诉我怎么录制视频。
```

## CLI

```bash
# 从你的仓库生成（自动读取 README 标题+描述）
python3 showreel.py repo /path/to/your-repo --theme neon --out showreel-out

# 从一个想法生成
python3 showreel.py make --title "My App" --subtitle "Ships while you sleep" --theme cafe

python3 showreel.py themes   # neon · cafe · sakura · studio
python3 showreel.py doctor   # 环境自检
```

用浏览器打开 `reel.html`：自动播放 15 秒视频；一键录 **WebM**，一键存 **PNG 海报**。

## 交互工作室

`demo/index.html`——改标题/副标题、切主题、**上传你的照片**（纯本地，支持拖放）、**前后对比分割**、实时 9:16 预览、录制下载。中英双语界面，无构建步骤，`file://` 离线可用。

## 主题

| 主题 | 氛围 | 适合 |
|---|---|---|
| `neon` 霓虹夜色 | 深紫底 + 品红/青轮廓光 | 开发工具、AI 产品、夜间发布 |
| `cafe` 暖调咖啡馆 | 暖琥珀、温馨光晕 | 生活方式、独立开发、温暖品牌 |
| `sakura` 樱花 | 梅子底 + 粉色花瓣 | 美妆、人像、季节活动 |
| `studio` 影棚 | 炭灰 + 金，编辑风 | 专业工具、作品集 |

## 生成文件

| 文件 | 用途 |
|---|---|
| `hero.svg` | README 第一屏（GitHub 上会动） |
| `share-card.svg` | X / OG 社交预览图源文件 |
| `reel.html` | 播放 + 录制 15 秒竖屏视频 |
| `caption.txt` | 中英双语发帖文案 + 话题标签 |

自证（dogfooding）：[`examples/softbody/`](examples/softbody/) 是 `showreel repo` 指向我们自己的 softbody 仓库直接生成的，没有手改。

## 诚实说明

- 不造假数据：生成的素材里绝不虚构星数、下载量或用户评价。
- 视频导出为 WebM（浏览器原生）；平台若只要 MP4，用本地工具转一下即可。
- SVG 动画使用 SMIL，GitHub 与现代浏览器均支持。

## $0 Agent Stack 系列

- [free-llm-router-skill](https://github.com/ruslaimob/free-llm-router-skill) —— 9 家免费大模型接口，429 自动容灾
- [no-card-cloud-stack-skill](https://github.com/ruslaimob/no-card-cloud-stack-skill) —— 免绑卡免费托管+数据库
- [agent-secret-guard-skill](https://github.com/ruslaimob/agent-secret-guard-skill) —— 防止 Agent 泄露 API Key
- [softbody-playground-skill](https://github.com/ruslaimob/softbody-playground-skill) —— 视觉物理 + 真人光影工作室

MIT 许可。如果 Showreel 让你的仓库像电影一样，点个 ⭐ 帮其他维护者找到它。
