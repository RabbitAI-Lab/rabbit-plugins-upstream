# YouTube 字幕读取与整理

使用小题 `collect_overseas`，把下列命令和参数放进 `command`、`request`。

```json
{"command":"get_youtube_video_captions","request":{"videoId":"<实际视频ID>","languageCode":"en","format":"srt"}}
```

优先读取 MCP 的 `structuredContent`，没有时解析工具返回的 JSON 文本。检查 MCP 层错误及业务层 `success=true`、`code=200`，然后核对 `data.video_id`、`data.language_code`、`data.format` 和非空 `data.content`。字幕正文直接来自本次响应。

需要辨认字幕轨道时，先用 `get_social_post_detail` 传 `{"platform":"youtube","videoId":"<实际视频ID>"}`，从 `data.captions[]` 核对 `language_code`、`language_name` 和可见轨道类型。用户未指定语言时可先尝试英文；实际选择其他语言时写明。用户指定语言时，返回语言不同要标出，不把它当成指定语种已经取得。

## 文本与时间

- 确认视频链接的域名和类型。普通观看页取 `v`，短链、Shorts 或 live 地址取对应路径里的 11 位视频 ID。播放列表的 `list` 参数不能当视频 ID。
- 按 SRT 字幕块解析编号、起止时间和正文。展示时可去掉格式标签、清理相邻且时间相接的滚动重复文本，保留原字幕中不同位置的重复话语。
- 内容问答引用对应时间段并提供原视频。给短摘录时保留原语种，翻译另行注明。没有字幕的区段标为未覆盖；自动字幕中的专名和数值如无法核实，保留原词并标待确认。
- 用户要求原字幕文件时按实际返回格式另存，避免把清理后的纯文本写成 SRT。只要求总结时按目标问题给摘要即可。

成功响应没有正文、缺目标语言或工具明确返回无字幕时，说明实际状态。外层 200 仍可能只有 `available_languages`、`requested_language` 和缺语种说明；正文为空时记录为未取得。只有用户提供合法可用的字幕文本或文件时才改为基于该材料解读。连接或鉴权失败按[配置引导](auth-prompt.md)处理。
