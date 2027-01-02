# ✨ Softbody Playground — 强视觉交互游乐场与软体物理 Agent Skill

![softbody-playground-skill hero](assets/hero.svg)

```bash
npx skills add ruslaimob/softbody-playground-skill
```

![Softbody Playground 演示 — 粒子星系中晃动的果冻](assets/demo.svg)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue.svg)](pyproject.toml)
[![GitHub stars](https://img.shields.io/github/stars/ruslaimob/softbody-playground-skill?style=social)](https://github.com/ruslaimob/softbody-playground-skill)

[English](README.md) | **中文说明**

> **▶ 立刻试玩——10 个可交互场景，一个文件，零依赖：**
> **https://ruslaimob.github.io/softbody-playground-skill/**
> （或离线打开 [`demo/index.html`](demo/index.html)）。拖拽晃动的果冻、
> 用光标弯曲粒子星系、点击发射烟花、搅动流体团、画一幅万花筒曼陀罗，
> 或走进**写实真人光影工作室**：电影级轮廓光、氛围调色、胶片颗粒与
> 光斑洒在真人男女影棚肖像上——还能**上传 / 拖拽你自己的照片**，
> 一键同款电影海报光影，全程**本地处理、绝不上传**。然后点
> **📸 截图** 或 **⏺ 录制 WebM**，复制可分享的预设链接，
> 导出 **Unity、Godot 或 Three.js** 可用的 JSON。支持触摸与全屏，
> 全部在你的浏览器本地运行。

弹簧-质点 + Verlet 软体物理，打包成 **Agent Skill**（`SKILL.md`），
兼容 **Claude Code、Cursor、Codex 与 OpenClaw**，外加零依赖 Python
预设 CLI。为需要可信次级运动的游戏与动画开发者而做——史莱姆敌人、
披风与旗帜、马尾辫、弹簧天线——不用先修一门物理引擎。全年龄、
非性化设计。

## 一行安装

```bash
git clone https://github.com/ruslaimob/softbody-playground-skill.git && cd softbody-playground-skill && python3 softbody.py preset list
```

作为 Agent Skill 安装（把 skill 目录拷进你的 Agent）：

| Agent | Skill 路径 |
|---|---|
| Claude Code | `~/.claude/skills/softbody-playground/SKILL.md` |
| Codex | `~/.codex/skills/softbody-playground/SKILL.md` |
| Cursor | 项目内 `.cursor/skills/softbody-playground/SKILL.md`（或在 rules 中引用根目录 `SKILL.md`） |
| OpenClaw / 其他 | 把 `skills/softbody-playground/` 拷进 Agent 的 skills 目录 |

## 场景一览

| 场景 | 玩法 | 物理 / 技术 |
|---|---|---|
| 🍮 果冻 | 拖拽甩动团子 | 弹簧-质点环 + 压力 |
| 🏳️ 布料 | 把风力拉满 | Verlet 网格、固定边、阵风 |
| 💇 发丝 | 看梢部滞后跟随 | 固定根部 Verlet 链、抗弯 |
| 📡 天线 | 戳一下晃很久 | 短而硬的链、低阻尼 |
| 🌌 粒子星系 | 按住吸住 420 颗星 | 鼠标引力、轨道粒子 |
| 🫧 流体团 | 搅动融合的流体 | 叠加径向渐变 goo 效果 |
| 🎆 烟花 | 点击发射 | 弹道火箭 + 火花爆发 |
| 🧲 磁场 | 光标即移动磁极 | 偶极子磁场流线 |
| 🔮 万花筒 | 画一幅曼陀罗 | 镜像笔触、色相循环 |
| 📸 真人光影工作室 | 写实女性/男性影棚肖像；上传或拖拽**你自己的照片**；调轮廓光强度、美颜柔光、光线角度、氛围粒子；循环咖啡馆/霓虹/樱花/影棚调色 | Canvas 照片合成：Ken Burns 推镜 + 鼠标视差、电影级轮廓光扫过与漏光光晕、氛围调色、胶片颗粒、暗角、光斑/樱花粒子、柔光美颜叠加——全程本地，不上传 |

所有场景共用同一套滑杆、URL hash 预设分享、截图（PNG）、录屏
（WebM，基于 `canvas.captureStream` + `MediaRecorder`，不支持时有
友好提示）与全屏。粒子数量有上限，手机上也流畅。

### 📸 真人光影工作室——你的照片，电影海报光

最容易转发的玩法：把任意人像照片拖到画布上（或点**上传你的照片**），
立刻获得跟随鼠标的电影级轮廓光、四种氛围调色（暖调咖啡馆、霓虹
夜色、樱花、影棚）、美颜柔光、胶片颗粒、暗角与漂浮光斑——再点
**📸 截图**或 **⏺ 录制 WebM** 就能发出去。内置写实女性/男性影棚
肖像（`assets/portrait-female.webp`、`assets/portrait-male.webp`）
开箱即有效果；图片缺失时场景会优雅降级为上传提示。**隐私：上传的
照片用 `FileReader` 读取、全程在浏览器本地处理，不发送到任何地方，
无网络、无遥测。**

## 预设一览

| 预设 | 模型 | 适用场景 | 刚度 | 阻尼 | 标志性参数 |
|---|---|---|---|---|---|
| 🍮 `jelly` | 弹簧-质点环 + 压力 | 史莱姆 / 果冻团子、挤压拉伸 | 0.55 | 0.04 | `pressure`（面积保持） |
| 🏳️ `cloth` | Verlet 网格、固定一边 | 旗帜、披风、横幅 | 0.90 | 0.02 | `wind` + 阵风 |
| 💇 `hair` | 固定根部 Verlet 链 | 马尾 / 发丝次级运动 | 0.70 | 0.08 | 抗弯约束 |
| 📡 `antenna` | 短而硬的链 | 机器人天线、弹簧配饰 | 0.95 | 0.015 | 低阻尼 = 晃个不停 |

预设文件在 [`presets/`](presets/)，纯 JSON——可 diff、可分享、
与引擎无关。

## CLI

```bash
python3 softbody.py preset list
python3 softbody.py preset validate presets/jelly.json
python3 softbody.py preset export --name jelly --format unity    # SpringJoint 弹簧/阻尼
python3 softbody.py preset export --name cloth --format godot    # SoftBody3D / SpringBoneSimulator3D
python3 softbody.py preset export --name hair  --format threejs  # Verlet 求解器参数
```

导出的 JSON 包含原始物理参数、引擎风格字段与接线说明，Agent（或你）
可以直接把数值填进对应组件。

## 物理原理

- **Verlet 积分**——基于位置、天然友好：
  `x' = x + (x − x_prev)·(1 − damping) + a·dt²`，`dt` 做钳制。
- **距离约束**——每根弹簧把两端向静止长度拉回一半，乘以
  `stiffness`，每步重复 `iterations` 次。迭代越多越硬、越稳。
- **果冻压力**——环上点绕质心按 `sqrt(目标面积 / 当前面积)` 缩放，
  团子被压扁但不塌陷：一个平方根换体积感。
- **布料风力**——水平加速度加正弦阵风项；固定边让它变成飘扬的旗。
- **链条**——固定根部 + 相邻约束 + 弱隔点抗弯约束；Demo 会摆动根部，
  静止时也能看到次级运动。

```mermaid
flowchart LR
  A[选原型<br/>jelly / cloth / hair / antenna] --> B[在 Demo 调参<br/>滑杆 + 拖拽]
  B --> C[分享预设链接<br/>URL hash]
  B --> D[导出预设 JSON]
  D --> E[softbody.py preset validate]
  E --> F[导出: Unity / Godot / Three.js]
  F --> G[接进引擎组件]
```

## 常见问题

**这是完整的物理引擎吗？** 不是——它是调参游乐场 + 预设格式。
它帮你找到手感并产出数值；生产级模拟与碰撞交给你的引擎。

**为什么预设进引擎就爆炸？** 先加求解迭代或子步，再加刚度，
并钳制 `dt`。先用 `preset validate` 检查参数范围。

**能加自己的预设吗？** 可以：复制 `presets/` 里的文件，保持 schema
（`name`、`type`、`physics{...}`），跑校验器，开 PR。欢迎新原型
（绳子、尾巴、气球等）。

**Demo 会联网吗？** 不联网、无 CDN、无遥测——单个 HTML 文件，
`file://` 直接跑。你上传的人像照片全程在浏览器本地处理，
绝不离开你的设备。

## 贡献与许可

见 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [CHANGELOG.md](CHANGELOG.md)。
MIT 许可。如果这个果冻让你笑了，点个 ⭐ 能帮更多游戏开发者找到它。
