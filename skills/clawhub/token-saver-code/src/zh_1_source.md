## 交付案例｜源码文件 · JavaScript

### 真实输入节选

人用文字说出要实现的功能，AI 编程助手为执行任务去读项目里的真实源码；投喂前按锚点调用链最小裁剪，只留与问题相关的定义与引用：

```js
// FILE: auto_runner.js
'use strict';
/**
 * 自动真问执行器（联网搜索官方口径）
 * 官方联网搜索服务，功能标识 ai_search：
 * 12 道锁定题 × 每题 2 轮独立请求 = 24 条真实回答；
 * 逐条留回答原文、搜索关键词、引用资料（标题＋URL）、采集时间与官方响应编号；
 * 默认 2 QPS，串行节流。
```

### 真实产出节选

AI 为完成该意图读取这份材料时，经锚点调用链最小裁剪后的投喂结果：21,102 token → 105 token，省 99.5%，关键信息保留 100.0%，语法错误增量 -4。

```js
// SYMBOL readKey @ 24-34
function readKey() {
  if (process.env.REDACTED_KEY) return process.env.REDACTED_KEY.trim();
  const candidates = [
    process.env.REDACTED_KEY_FILE,
    path.join(process.env.HOME || '', '.workbuddy', 'REDACTED_KEY_PATH'),
  ].filter(Boolean);
  for (const file of candidates) {
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  }
  return '';
}
```

> 说明：仅对本地路径与内部编号做脱敏，代码行与裁剪结果保持原样；完整逐格指标见实测总表。
