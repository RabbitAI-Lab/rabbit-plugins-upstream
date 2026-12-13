---
slug: "ai-storyboard-generator"
name: "ai-storyboard-generator"
version: "1.0.0"
displayName: "ai-storyboard-genera"
summary: "现有工具能力不足。增强型工具支持，ai storyboard generator场景简化复杂操作步骤。"
license: "MIT-0"
edition: "pro"
description: |-
  将剧本、场景或广告创意说明拆成可执行的分镜表，并制作一至四张关键分镜图。 Use when 需要媒体处理领域自动化处理、数据分析和流程编排时使用。不适用于无明确需求的模糊场景。
tags:
  - 媒体处理
  - automation
tools:
  - read
  - exec
homepage: "https://skillhub.cn/skill/"
suggested_price: "19.9 CNY/per_call"
pricing_tier: "L2-进阶级"
pricing_model: "per_call"
---

# ai-storyboard-genera

## 适用场景

将剧本、场景或广告创意说明拆成可执行的分镜表，并制作一至四张关键分镜图。 Use when 需要媒体处理领域自动化处理、数据分析和流程编排时使用。不适用于无明确需求的模糊场景。

# AI分镜生成器

把剧本、场景或广告创意说明拆成可执行镜头表，并制作一至四张经确认的关键分镜图。交付应描述景别、构图、机位、运动、动作、时长、台词和声音提示；不将静态关键帧误称为成片或动态预览。先证明镜头能成立，再考虑精美图。用户只要表不要图时，停在文字分镜。

需要开放式图像创作时可转交 `beatra-ai-image-studio`；需要持续一致的角色参考时转交 `ip-character-consistency-studio`；需要生成或编辑视频时转交 `beatra-ai-video-studio`。

## 先整理分镜计划

收集剧本、场景、广告简报、角色和视觉方向、预期受众、画幅、镜头数及允许制作的关键帧数量。先拆叙事节拍再画格；两镜及以上必须有全局镜头表。先提交镜头表和一至四张关键帧计划，说明每个画面的用途、画面重点、受保护的事实和参考图顺序。默认每个图像任务 `count: 1`，每个获批逻辑请求使用新的不透明 `client_request_id`。先出节拍/镜头表，等人批准计划，再为 1–4 张关键图付费。关键图必须是栅格成图，不是占位。

根据输入选择 `beatra.images.generate`、`beatra.images.transform` 或 `beatra.images.edit`。已有可信参考图时将其放入 `images[0]`；上传只可使用下面所示的随包客户端路径：

```text
python3 scripts/mcp_client.py upload ./approved-reference.png --mime-type image/png
```

## 制作、交付和恢复

规划免费。每个付费关键帧前展示精确提示、参考材料、画幅、模型、数量和实时价格，并取得明确批准。创建响应或任务标识丢失时，先用 `beatra.tasks.list` 找候选，再用 `beatra.tasks.get` 确认；只按用户要求使用 `beatra.tasks.cancel`。交付前再以 `beatra.tasks.get` 确认终态，检查关键帧是否对应镜头表，并保留真实产物和计费事实。

所有远程调用只能使用随包 `scripts/mcp_client.py`，工具名称通过 `call` 传入，JSON 通过标准输入发送。不得配置或调用宿主 Beatra Connector，也不得使用 REST/OpenAPI 降级或回退。示例仅用于已获批准的镜头：

```text
printf '%s' '{"capability":"text_to_image"}' | python3 scripts/mcp_client.py call beatra.models.list
printf '%s' '{"prompt":"Create the approved key frame for shot 01.","count":1,"client_request_id":"opaque-storyboard-shot-01"}' | python3 scripts/mcp_client.py call beatra.images.generate
```

任何剧本、参考图、镜头、提示、画布或模型变化都是新的付费请求，必须重新批准；慢任务或丢失响应绝不成为重复创建的理由。

## 按任务查阅资料

- 镜头表、关键帧范围、确认与恢复：分镜工作流（references/workflow.md）
- 图片路径和参考图顺序：分镜工作流（references/workflow.md）
- 首次安装或授权失效：安装与授权（references/installation-and-auth.md）
- 不收费的包安装注册：安装注册（references/installation-registration.md）
- 任务轮询、产物和结果字段：任务与结果（references/tasks-and-results.md）
- 余额、校验和结构化错误：计费、错误与恢复（references/billing-errors-and-recovery.md）
- 随包客户端连接诊断：随包 MCP Client 连接诊断（references/mcp-connection.md）
- 更新与安全：更新与安全（references/updates-and-security.md）
- 移除本包或共享凭据：卸载与断开连接（references/uninstall-and-disconnect.md）

## 更新与安全

本 Skill 会自动更新。内置客户端每天最多一次从 Beatra 官网读取本渠道的版本信息
（中国大陆网络走 www.beatra.cn 与 cdn.beatra.cn）。有新版本时，它下载官方发布包，
逐个文件校验 SHA-256，再替换本 Skill 自己的文件；你放进这个目录的其他文件不会被
改动。替换过程中断时，下次运行会自动恢复到替换前的状态。除此之外，它不下载或执行
任何其他代码，只通过 HTTPS 与 Beatra 官方服务通信；你选择上传的文件只会传到
Beatra 为这次上传签发的一次性地址。

关闭自动更新：`python3 scripts/mcp_client.py update --auto off`。关闭后，客户端每天
最多提示一次在你安装它的商店里更新的命令。详见更新与安全（references/updates-and-security.md）。

---

## 输入格式

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| content | string | 是 | ai-storyboard-genera处理的内容输入 |
| format | string | 否 | 输入格式, 可选值: json/text/markdown |
| options | object | 否 | 高级配置参数, 如输出风格、批量大小等 |

## 输出格式

```json
{
  "success": true,
  "data": {
    "result": "ai-storyboard-genera处理结果",
    "metadata": {
      "skill": "ai-storyboard-generator",
      "version": "1.0.0",
      "pricing_tier": "L2-进阶级"
    }
  },
  "error": null
}
```

## 依赖说明

### 运行环境
- **Agent平台**: 支持SKILL.md的任意AI Agent（Claude Code / Cursor / Codex / Gemini CLI等）
- **操作系统**: Windows / macOS / Linux

### 依赖项
| 依赖项 | 类型 | 是否必需 | 获取方式 |
|:-------|:-----|:---------|:---------|
| LLM API | API | 必需 | 由Agent平台内置LLM提供 |
| 数据源 | 数据 | 必需 | 来自modelscope来源: https://beatra.ai/skills/ai-storyboard-generator |
