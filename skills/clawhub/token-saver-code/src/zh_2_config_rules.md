## 交付案例｜配置与规则文件 · Markdown规则

### 真实输入节选

人说清想要的产出约束，AI 为按规则执行去读常驻技能规则文件；投喂前只留影响输出格式的必要条款：

```md
---
name: config-rules
display_name: "规则配置样例"
display_name_en: "Rules - Token Saver"
description: "数据瘦身与 token 节省技能，把 csv/pdf/text/json/OCR 在进入上下文之前压缩。触发词：省 token、压缩数据、瘦身文件、压一压、省上下文、减 token、精简文件、缩小体积、裁剪数据、估算 token、语义压缩、提炼要点、LLM 瘦身。默认关闭，需用户显式说「启用规则」或「开启 config-rules」才生效。"
description_zh: "Token 智能节省，省下的 Token 看得见、可度量。四层压缩覆盖空白压缩、结构化、规则去客套与语义压缩，本地离线运行、零联网保隐私，原文件只读不改、产物另存副本。实测扫描件经 OCR 抽取文本层可省 70%–80%，长文语义压缩约省 68%，实际比例随文件类型与冗余度而定。每次处理给出前后体积与 token 对照，累计用量可随时查看汇总。默认关闭，需显式说「启用瘦身」才生效。"
description_en: "Compress CSV/PDF/text/JSON before they enter the context window — typically 50-80% fewer tokens. Local-only, offline, read-only on originals."
examples_zh:
```

### 真实产出节选

AI 为完成该意图读取这份材料时，经锚点调用链最小裁剪后的投喂结果：5,997 token → 5 token，省 99.9%，关键信息保留 100.0%，语法错误增量 0。

```md
name: config-rules
```

> 说明：仅对本地路径与内部编号做脱敏，代码行与裁剪结果保持原样；完整逐格指标见实测总表。
