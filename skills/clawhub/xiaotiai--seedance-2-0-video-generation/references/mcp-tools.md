# Seedance 2.0 工具与参数

## 提交新任务

使用小题 `mcp__ai_tool_center__generate_video`。顶层只传 `request`，其内必填 `model` 和 `prompt`。普通生成显式填 `request.ratio` 和 `request.resolution`。例如用户要求“尺寸 3:4、720p”，分别传 `"ratio": "3:4"` 与 `"resolution": "720p"`。需要精确像素时先确认目标宽高比，按成片实测宽高交付或说明偏差。

```json
{
  "request": {
    "model": "doubao-seedance-2-0-260128",
    "prompt": "一只橘色木球从左向右缓慢滚过浅灰桌面，固定镜头，背景简洁，柔和自然光。",
    "duration": 5,
    "resolution": "720p",
    "ratio": "3:4"
  }
}
```

| 规格 | Seedance 2.0 的范围 |
| --- | --- |
| 单段时长 | 4–15 秒。仅在用户需要自动时长且当前工具允许时使用 `-1` |
| 清晰度（分辨率） | `480p`、`720p`、`1080p`、`4K`，按任务和模型实际返回验收 |
| 画面尺寸（宽高比） | `21:9`、`16:9`、`4:3`、`1:1`、`3:4`、`9:16` 或 `adaptive` |
| 参考图片 | 最多 9 张 |
| 参考视频 | 最多 3 段，每段 2–15 秒，总计最多 15 秒 |
| 参考音频 | 最多 3 段，每段 2–15 秒，总计最多 15 秒。须与图片或视频一起提交 |

在提示词里按数组顺序说明各参考素材的用途。比如第 1 张图用于开场构图，第 2 张图用于结束画面方向，第 1 段视频只参考运镜。按实际画面核验参考效果。

## 分段和连续镜头

总时长不超过模型的单段上限时一次生成。超过上限才分段，尽量贴近上限并让每段至少 4 秒。例如 17 秒可用 13 + 4 秒。只在动作接续、同场景延长等需要连续时，将上一段已成功的视频地址加入下一段 `videos`，再核对所有参考视频时长。独立镜头使用本段所需素材。

## 参考素材与结果

- `images`、`videos`、`audios` 是按媒体类型分开的 URL 或素材标识数组。使用工具接受的公网 HTTP(S) 地址、有效的 `asset://` 素材 ID 或受支持的 Data URL。用户提供的是帖子页面时，先取得真实媒体资源。
- 需要将本地素材转成可访问 URL 时，按 `mcp__ai_tool_center__direct_upload_media` 的定义传 `request.media_type` 和实际可读的素材来源，取成功返回的 `media_url`。远程服务无法读取本地路径时，可在当前客户端具备相应执行能力时使用 `mcp__ai_tool_center__prepare_media_upload`，传 `request.system`、`request.file_paths`。完成实际上传后再使用返回的对象键及可访问资源。
- 提交后保存实际 `job_id`。状态查询使用 `mcp__ai_tool_center__get_video_generation`，直接传顶层 `{"job_id":"<已有任务编号>"}`。处理中优先按返回的 `poll_after_seconds` 查询，未返回时约每 10 秒一次，等待期间适时同步进度。若提交超时且无法确定是否建单，先核对已有任务。已有编号始终用查询工具。临时查询失败时，按同一编号继续，持续失败则保留编号和错误。
- `succeeded` 后读取返回的 `video_url`，检查访问状态和实际规格。分辨率档位可能对应不同的实际像素，要求精确尺寸时按文件实测。用户要文件且当前客户端可下载时，实际保存后再给文件链接。仅提交时交付任务编号和当前状态。等待超出当前会话能力时保留编号，便于续查。失败时保留工具返回的实际原因。
- 多段需要合并时，按 `mcp__ai_tool_center__submit_media_timeline` 使用实际 COS 对象键提交时间线，查询时用 `mcp__ai_tool_center__get_media_timeline_result`，把提交返回的任务 ID 填入 `request.task_id`。时间线需要 `request.assets` 和独立的 `request.output_key`，按素材顺序安排 `request.clips`。只有合成成功并拿到成片时才交付一条完整视频。
