---
slug: "smyx-reptile-thermoregulation-behavior-analysis"
name: "smyx-reptile-thermoregulation-behavior-analysis"
version: "1.0.0"
displayName: "smyx-reptile-thermor"
summary: "现有工具能力不足。增强型工具支持，smyx reptile thermoregulation behavior analysis场景优化工作流程效率。"
license: "Apache-2.0"
edition: "pro"
description: |-
  Review visible movement, hiding or resting in reptile footage. | 复核爬宠可见的移动、躲避或停留。 Use when 需要市场推广领域自动化处理、数据分析和流程编排时使用。不适用于无明确需求的模糊场景。
tags:
  - 市场推广
  - automation
tools:
  - read
  - exec
homepage: "https://skillhub.cn/skill/"
suggested_price: "19.9 CNY/per_call"
pricing_tier: "L2-进阶级"
pricing_model: "per_call"
---

# smyx-reptile-thermor

关键词：smyx, reptile, thermoregulation, behavior, analysis

## 适用场景

Review visible movement, hiding or resting in reptile footage. | 复核爬宠可见的移动、躲避或停留。 Use when 需要市场推广领域自动化处理、数据分析和流程编排时使用。不适用于无明确需求的模糊场景。

# Reptile Basking and Hiding Observation | 爬宠晒点与躲避观察

Review visible movement, hiding or resting in reptile footage. 复核爬宠可见的移动、躲避或停留。

## Run locally | 本机运行

Install Python 3.11 or newer and Ollama. Download dependencies and the model before selecting the clip. Obtain the user's explicit approval for the selected local MP4, MOV or AVI. The command runs from the installed skill folder and samples up to four frames spaced four seconds apart near the start of the clip. It reviews visual information only.

准备 Python 3.11 或更高版本和 Ollama，选片前安装依赖和模型。仅处理用户本次明确同意使用的本机 MP4、MOV 或 AVI 文件。从已安装的技能目录执行，最多抽取片段开头间隔约四秒的四帧。不处理声音。

```sh
python -m pip install -r requirements.txt
ollama pull qwen3-vl:2b-instruct
python -m scripts.smyx_reptile_thermoregulation_behavior_analysis --input ./clip.mp4 --consent
```

## Output | 输出

The JSON contains the observed category, the sample count and interval, and what needs review. If the model returns an unsupported response, the result explicitly asks for manual review. An unclear finding indicates insufficient visible evidence or a model response that needs review. Temperature, zone preference and longer behavior patterns need separate measurements.

JSON 包含观察类别、抽样帧数、间隔和待复核条件。画面证据不足时返回无法确认。模型回包异常时提示回看原片。体温、温区偏好和长期活动需另行测量。

[Privacy and local processing | 隐私和本机处理](PRIVACY.md)

---

## 输入格式

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| content | string | 是 | smyx-reptile-thermor处理的内容输入 |
| format | string | 否 | 输入格式, 可选值: json/text/markdown |
| options | object | 否 | 高级配置参数, 如输出风格、批量大小等 |

## 输出格式

```json
{
  "success": true,
  "data": {
    "result": "smyx-reptile-thermor处理结果",
    "metadata": {
      "skill": "smyx-reptile-thermoregulation-behavior-analysis",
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