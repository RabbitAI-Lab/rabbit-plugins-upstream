# EduSpark 新年学霸实验室 — 把难题变成孩子能玩的实验室 🧧


> **Phase 1 进行中**：`lab.html` 拍照/输入变实验室（8 大模板）、Lesson DSL + 求解器复算（`lesson_dsl.py`）、识题流水线（`pipeline.py`、`worker/`）。见 `docs/PHASE1.md` 与 `docs/FLAGSHIP-PLAN.md`。

> **数据流向**：生成的课程页和 `index.html` 完全离线。`lab.html` 只有在用 `?api=<Worker 地址>` 打开时才会上传照片；可选的 `worker/` 网关会把压缩后的照片发给 Google Gemini API 识别，且不保存原图。详见 [SECURITY.md](SECURITY.md)。

![EduSpark hero](assets/hero.svg)

[English](README.md) | **中文说明**

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![零依赖](https://img.shields.io/badge/dependencies-0-blue.svg)
![无需 API Key](https://img.shields.io/badge/API%20key-not%20needed-purple.svg)
![离线可用](https://img.shields.io/badge/works-100%25%20offline-orange.svg)

孩子学不会鸡兔同笼，不是笨，是公式太抽象。**拖动滑块，亲眼看小鸡小兔
变出来**，原理一秒就懂。EduSpark 把中小学生经典难题、必背古诗、口算单词
和错题，变成单文件互动页面——免下载 App、免注册、免翻墙、纯前端离线可用，
直接部署 GitHub Pages，手机点开链接就能玩。

## 🎆 春节家庭演示页（`index.html`）

过年聚会拿手机打开，三个模块轮着玩：

- 🧮 **数学难题可视化实验室**：鸡兔同笼拖头数/脚数，小鸡小兔实时变化，
  假设法一步步拆解，还能让孩子先猜兔子只数；行程相遇/追及拖速度、
  播放双车动画，公式自己长出来。
- 📜 **古诗沉浸剧场**：王安石《元日》、李白《静夜思》《望庐山瀑布》，
  中式意境场景、逐句白话注释、浏览器语音朗读、遮字背诵、填空闯关。
- 🏆 **亲子 PK + 新年奖状**：60 秒口算/英语单词轮流对决（奶奶 vs 孩子
  同屏），结束输入名字一键生成「2027 新年学习小达人奖状」图片，
  保存发家族群，排面拉满。

还有烟花、音效和「长辈陪玩指南」。所有数据只在本机，孩子名字不上传。

## 安装

```bash
npx skills add ruslaimob/edu-spark-skill
```

或手动：

```bash
git clone https://github.com/ruslaimob/edu-spark-skill
cd edu-spark-skill
```

通过 `SKILL.md` 兼容 Claude Code、Cursor、Codex、OpenClaw。

## 第一条提示词（复制给你的 Agent）

```text
用 EduSpark skill：我家孩子四年级，鸡兔同笼总做错。
帮我生成一个 12 个头、34 只脚的互动页面，并告诉我怎么用 3 分钟陪她弄懂。
```

## 命令行：一句话生成专属微课

```bash
# 经典难题可视化
python3 edu_spark.py make --topic "鸡兔同笼" --heads 12 --feet 34

# 行程相遇问题
python3 edu_spark.py make --topic "相遇问题" --distance 300 --v1 60 --v2 40

# 古诗剧场（内置元日 / 静夜思 / 望庐山瀑布）
python3 edu_spark.py make --topic "静夜思"

# 任意知识点 / 错题 → 分步讲解 + 闯关题
python3 edu_spark.py make --topic "分数加减法" --grade 5 \
  --points "先通分;再相加;最后约分" \
  --question "1/2 + 1/3 = ?" --answer "5/6" --choices "2/5,5/6,1/6,2/6"

python3 edu_spark.py list    # 查看模板
python3 edu_spark.py doctor  # 环境检查
```

每条命令生成一个自包含 `.html`（CSS/JS 全内联，零外部请求），
双击打开或放 GitHub Pages 都能用。

## 为什么长辈看了放心

| 家长痛点 | EduSpark 的解法 |
|---|---|
| 鸡兔同笼讲十遍还是懵 | 孩子自己拖滑块，看懂假设法，再复述出来 |
| 背古诗 = 死记硬背 | 意境场景 + 朗读跟读 + 遮字 + 填空闯关 |
| 口算单词练习像打仗 | 60 秒亲子 PK，连对奖励，输赢都有奖状 |
| App 要注册要付费还收集数据 | 一个链接，课程页离线可用，无需注册账号 |

## 测试

```bash
python3 -m unittest discover -s tests -v
```

## 许可

MIT。愿每个家庭过年都能一起玩、一起学。🧧
