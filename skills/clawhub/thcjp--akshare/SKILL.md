---
slug: "akshare"
name: "akshare"
version: "1.0.0"
displayName: "akshare"
summary: "工作流程缺乏自动化。流程自动化改造，akshare场景优化工作流程效率。"
license: "MIT"
edition: "pro"
description: |-
  使用 akshare 获取中国金融市场实时数据和历史数据。当需要查询A股、港股、美股、指数、基金、期货等金融产品的实时行情、历史数据、财务报表时使用该技能。 Use when 需要开发工具领域自动化处理、数据分析和流程编排时使用。不适用于无明确需求的模糊场景。
tags:
  - 开发工具
  - automation
tools:
  - read
  - exec
homepage: "https://skillhub.cn/skill/"
suggested_price: "19.9 CNY/per_call"
pricing_tier: "L2-进阶级"
pricing_model: "per_call"
---

# akshare

## 适用场景

使用 akshare 获取中国金融市场实时数据和历史数据。当需要查询A股、港股、美股、指数、基金、期货等金融产品的实时行情、历史数据、财务报表时使用该技能。 Use when 需要开发工具领域自动化处理、数据分析和流程编排时使用。不适用于无明确需求的模糊场景。

## 核心功能

- **实时行情 (realtime)**: 获取股票/指数的实时行情数据
- **历史数据 (history)**: 获取股票/指数的历史K线数据
- **指数行情 (index)**: 获取各类指数（上证、深证、创业板等）的行情
- **板块数据 (sector)**: 获取行业板块和概念板块数据
- **财务数据 (financial)**: 获取个股财务指标和报表数据

## 使用方法

### 命令行接口

---

## 输入格式

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| content | string | 是 | akshare处理的内容输入 |
| format | string | 否 | 输入格式, 可选值: json/text/markdown |
| options | object | 否 | 高级配置参数, 如输出风格、批量大小等 |

## 输出格式

```json
{
  "success": true,
  "data": {
    "result": "akshare处理结果",
    "metadata": {
      "skill": "akshare",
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
| 数据源 | 数据 | 必需 | 来自modelscope来源: https://github.com/arcaneorion/alice-single/tree/main/skills/akshare |
