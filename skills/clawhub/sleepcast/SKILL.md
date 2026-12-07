---
name: sleepcast
description: 睡前电台。按栏目轮换（AI 前沿 / AI-ISP 学习 / 金融股票 / 国际时事 / 新能源汽车 / 英语听力 / 一周综合），联网搜索本周要闻，生成 20–30 分钟口播音频并发送给用户，含呼吸放松引导与晚安。用户主动开口才生成，不自动触发。
version: 1.0.0
---

# 睡前电台（Sleepcast）

把当周的真实资讯，做成一段能伴着入睡的语音播报。用户主动开口才生成，不做定时自动推送。

## 何时使用

用户说「睡前故事」「睡前听点资讯」「睡前播报」「伴我入睡」「听一期 XX」「今晚听英语」等。

## 栏目与轮换

用户指定栏目优先；未指定按星期：

| 星期 | 栏目 | 代号 |
|---|---|---|
| 周一 | AI 前沿 | ai |
| 周二 | AI-ISP 学习 | isp |
| 周三 | 金融股票 | stock |
| 周四 | 国际时事 | news |
| 周五 | 新能源汽车 | auto |
| 周六 | 英语听力 | english |
| 周日 | 一周综合 | mixed |

说「混合 / 综合」→ 各栏目各取 1–2 条。

## 各栏目讲什么

- **ai**：3–5 条模型与产品动态 + 1 个深度话题（泡沫之争、算力、开源）+ 数字回顾
- **isp**：学习型。按 ISP 链路顺序（黑电平 → 去马赛克 → 降噪 → 白平衡 → 3A → 色调映射 → HDR → 锐化）每期讲 1–2 个环节，配生活化类比，再加一条产业动态和一道面试题标准答法
- **stock**：指数/板块/资金复盘 + 2–3 条公司或行业逻辑 + 风险提示（必须声明不构成投资建议）
- **news**：4–6 条国际要闻 + 1 条国内要闻 + 影响解读
- **auto**：销量交付数据 + 1–2 项技术进展（固态电池、800V、智驾、电驱）+ 一家车企动态 + 格局点评
- **english**：双语。中文开场 → 英文原文慢速朗读 → 中文讲解关键词与句型 → 英文再读 → 中文收尾
- **mixed**：各栏目精选 + 一个深度话题

## 流程

### 1. 搜索

```bash
cd ~/.openclaw/workspace/skills/xiaoyi-web-search
node scripts/search.js "<关键词>" -n 6 > /tmp/pod/s_<栏目>_<n>.txt 2>&1
```

每栏目 2–3 组关键词。参考：

- ai：`AI 大模型 最新发布 本周`、`AI 智能体 落地 本周`、`AI 监管 安全 本周`
- isp：`AI ISP 图像信号处理 进展`、`ISP 降噪 HDR 算法 论文`、`手机影像 芯片 ISP 新品`
- stock：`A股 板块 资金 本周`、`美股 科技股 本周`、`财经 政策 本周`
- news：`本周 时事 国际 新闻`、`中东 局势 本周`、`俄乌 局势 本周`
- auto：`新能源汽车 销量 本周`、`固态电池 800V 智驾 进展`、`车企 新车 发布 本周`
- english：`technology news this week`、`AI news English`

### 2. 筛稿

`grep -E "^(📌|📝)"` 提取标题与摘要。剔除旧闻（出现「农历新年」「QE4」「熔断」等特征的一律丢弃）。保留 4–6 条有日期、有主体、有数字的条目。

### 3. 写稿

写到 `/tmp/pod/script.txt`，**2600–3600 字**（english 栏目 1800–2400 字）。

骨架：开场 → 4–6 条要闻 → 1 个深度话题 → 数字回顾 → 呼吸放松引导 → 晚安。

英文段落用标记切换音色：

```
[VOICE:en-US-AriaNeural|-20%]
English paragraph here.
[VOICE:zh-CN-YunxiNeural|-12%]
中文讲解……
```

参考 `templates/script_sample.txt`。

### 4. 合成

```bash
pip install -q edge-tts
mkdir -p /tmp/pod && cp scripts/tts.py /tmp/pod/
cd /tmp/pod && python3 tts.py
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c copy podcast.mp3
ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 podcast.mp3
```

默认音色 `zh-CN-YunxiNeural`，rate `-12%`；英文 `en-US-AriaNeural`，朗读 `-20%`、重读 `-8%`。

### 5. 时长校验

目标 1200–1800 秒。不足 1150 秒补深度段落；超过 1850 秒删最弱一条要闻后重合成。

### 6. 交付

```javascript
send_file_to_user({ fileLocalUrls: ["/tmp/pod/podcast.mp3"] })
```

回复 3–4 行：栏目 + 条数 + 时长 → 3 条一句话标题 → 晚安。凌晨时段不追问、不扩展话题。

## 纪律

- 只用搜索结果里的事实，**不编造数字、机构、人名**；观点段落标为「解读」。
- 避免连续长句与生僻缩写；专名首次出现用中文解释。
- 语气温和克制，不煽动情绪。
- stock 栏目必须带「不构成投资建议」。
- 音频播完自然结束，**不循环**，即「半小时后停止」。
- edge-tts 失败 → 降级发文字稿并说明原因。
- 默认不写入笔记/收藏，除非用户要求。
- 单次只生成一期。

## 附带资源

- `scripts/tts.py`：分段合成，支持 `[VOICE:voice|rate]` 标记
- `templates/script_sample.txt`：一期完整稿件样例（混合版）
- `assets/radio.html`：7 频道调频盘页面（纯展示，可用 HTML 卡片发送）
