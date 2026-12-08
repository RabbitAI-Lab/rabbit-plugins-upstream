# 小艺电台（Sleepcast）· 持久运行说明

用户需求：睡前听 20–30 分钟语音资讯，主动开口才生成，不要自动触发。

## 栏目轮换（用户未指定时按星期）

| 星期 | 栏目 |
|---|---|
| 周一 | AI 前沿 |
| 周二 | AI-ISP 学习 |
| 周三 | 金融股票 |
| 周四 | 国际时事 |
| 周五 | 新能源汽车 |
| 周六 | 英语听力 |
| 周日 | 一周综合 |

用户指定则优先；说"混合/综合"则各栏目取 1–2 条。

## 生成流程（每次照做）

1. 搜索（每栏目 2–3 组关键词）：
   ```bash
   cd /home/sandbox/.openclaw/workspace/skills/xiaoyi-web-search
   node scripts/search.js "<关键词>" -n 6 > /tmp/pod/s_<栏目>_<n>.txt 2>&1
   ```
   关键词参考：
   - ai：`AI 大模型 最新发布 本周`、`AI 智能体 落地 本周`、`AI 监管 安全 本周`
   - isp：`AI ISP 图像信号处理 进展`、`ISP 降噪 HDR 算法 论文`、`手机影像 芯片 ISP 新品`
   - stock：`A股 板块 资金 本周`、`美股 科技股 本周`、`财经 政策 本周`
   - news：`本周 时事 国际 新闻`、`中东 局势 本周`、`俄乌 局势 本周`
   - auto：`新能源汽车 销量 本周`、`固态电池 800V 智驾 进展`、`车企 新车 发布 本周`
   - english：`technology news this week`、`AI news English`
   - mixed：各取一组

2. 筛稿：`grep -E "^(📌|📝)"`，剔除旧闻（出现"农历新年""QE4""熔断"等直接丢）。

3. 写稿到 `/tmp/pod/script.txt`，2600–3600 字（english 1800–2400 字）。
   骨架：开场 → 4–6 条要闻 → 1 个深度话题 → 数字回顾 → 呼吸放松引导 → 晚安。
   英文段落用标记切换音色：
   ```
   [VOICE:en-US-AriaNeural|-20%]
   English paragraph.
   [VOICE:zh-CN-YunxiNeural|-12%]
   中文讲解……
   ```

4. 合成（脚本已在此目录）：
   ```bash
   pip install -q edge-tts
   mkdir -p /tmp/pod && cp ~/.openclaw/workspace/sleepcast/tts.py /tmp/pod/
   cd /tmp/pod && python3 tts.py
   ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c copy podcast.mp3
   ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 podcast.mp3
   ```
   目标 1200–1800 秒。不足补深度段落，过长删最弱一条。

5. 交付：`send_file_to_user({fileLocalUrls:["/tmp/pod/podcast.mp3"]})`
   回复：栏目 + 条数 + 时长 + 3 条一句话标题 + 晚安。凌晨从简。

## 纪律

- 只用搜索结果里的事实，不编数字、机构、人名；观点标"解读"。
- stock 栏目必须带"不构成投资建议"。
- 音频播完自然结束，不循环。
- edge-tts 失败 → 降级发文字稿并说明。
- 默认不写入小艺帮记，除非用户要求。

## 文件

- `tts.py`：分段合成 + 音色标记解析 + 生成 list.txt
- `radio.html`：7 频道调频盘（纯展示，send_html_card 发送，链接 3 天过期）
- `script_sample.txt`：一期完整稿件样例（2026-12-07 混合版）

## 已知限制

- 公网图床（catbox / 0x0.st / tmpfiles）均不可用，音频无法嵌入 HTML 播放。
- skill 提案 `sleepcast-nightly-briefing-20261207-2aa8ac5625` 状态 pending，apply 报 "Plugin approval unavailable (no approval route)"。
