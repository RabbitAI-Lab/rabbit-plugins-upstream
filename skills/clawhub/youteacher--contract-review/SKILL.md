---
name: contract-review
description: "使用场景: 用户要求检查 PDF/DOCX 合同、定位风险并导出带原文证据的审查报告时。"
license: MIT-0
metadata:
    {
        "packageVersion": "1.3.1",
        "openclaw": {
            "emoji": "⚖️",
            "homepage": "https://ai-skills.open-idea.net",
            "primaryEnv": "CONTRACT_REVIEW_API_KEY",
            "requires": {
                "bins": ["curl"]
            },
            "envVars": [
                {
                    "name": "AI_SKILLS_API_KEY",
                    "required": false,
                    "description": "优先使用的通用平台 Key；旧产品变量仅作兼容兜底。"
                },
                {
                    "name": "CONTRACT_REVIEW_API_KEY",
                    "required": false,
                    "description": "AI Skills 平台合同审查 API 密钥。"
                },
                {
                    "name": "AI_SKILLS_API_URL",
                    "required": false,
                    "description": "可选 API 根地址。"
                }
            ]
        }
    }
---

# 合同审查

## Skill 简介

合同审查 Skill 对 PDF/DOCX 先做免费可解析性检查，再按合同类型、我方角色、适用法域和业务背景输出带原文位置、摘录与置信度的风险和修改建议。它是辅助审查，不构成法律意见；扫描件、无文字层内容和未决修订会明确提示或拒绝分析。

## 平台入口与注册

1. 打开 [AI Skills 平台](https://ai-skills.open-idea.net/)，新用户进入 [注册页面](https://ai-skills.open-idea.net/register)，已有账号进入 [登录页面](https://ai-skills.open-idea.net/login)。
2. 登录后进入 [产品管理](https://ai-skills.open-idea.net/dashboard/products) 开通本 Skill，再到 [API 密钥管理](https://ai-skills.open-idea.net/dashboard/keys) 创建密钥。

## Skill 安装与配置

当前控制台直接创建通用 Key，无需选择产品；每个账号最多保留一把未撤销的通用 Key，已有时直接复制复用，更换时先撤销旧 Key。下列产品选择说明适用于旧版控制台。

1. 在 [API 密钥管理](https://ai-skills.open-idea.net/dashboard/keys)中选择已开通的产品，创建并复制 API 密钥。
2. 在 OpenClaw 中安装本 Skill。
3. 将复制的密钥配置到本 Skill 的 API 密钥环境变量，然后重启 Gateway：

```sh
openclaw config set env.AI_SKILLS_API_KEY "你的平台APIKey"
openclaw gateway restart
```

推荐创建账号通用 Key，以上全局变量只需配置一次即可供各 Skill 使用；仍需在产品管理中开通目标产品。原有产品专用 Key 仅能调用对应产品。

兼容旧配置：仅配置 `openclaw config set env.CONTRACT_REVIEW_API_KEY "你的平台APIKey"` 的用户仍可使用，然后重启 Gateway。调用时优先读取 `AI_SKILLS_API_KEY`，为空时读取 `CONTRACT_REVIEW_API_KEY`；两者均缺失时停止调用并引导创建密钥。两者同时存在且值不同时，提示已采用通用变量，仅显示变量名，不显示密钥。401 时停止自动重试，不自动换 Key；迁移与排查按参考资料中的 API 密钥配置执行。不要输出、记录或要求用户在对话中粘贴完整密钥。


## Agent 执行规则

1. 必须依次执行 `contract.inspect`（检查合同）、`contract.analyze`（分析合同风险）、按需执行 `contract.export`（导出合同审查报告）；后续步骤只使用同一用户七日内成功来源任务的 ID。
2. 分析前收集 `contract_type`、`party_role`、`jurisdiction` 与真实 `business_context`；不知道的信息标为未知，不虚构法域、当事方立场或合同事实。
3. 风险、建议与原文证据分开表达；不得把模型推断写成合同原文，也不得宣称完成律师复核。
4. 只把私有 `artifacts` 下载地址交付当前用户，不转发源文件或报告。

## 完成标准

- 异步任务持续轮询至 `succeeded`、`partial` 或 `failed`；超时保留任务 ID 与查询方式，不重复提交。
- 同一逻辑请求重试必须复用原 `Idempotency-Key` 和相同输入；新动作使用新 UUID。
- 最终说明风险级别、证据、限制、待人工确认项与实际扣费，不把辅助建议描述为法律结论。

## 参考资料

按当前任务读取对应资料；无需预读全部文档。

- [API 密钥配置与价格](https://ai-skills.open-idea.net/skill-docs/contract-review/API-KEY.md)
- [HTTP 请求、上传与任务轮询](https://ai-skills.open-idea.net/skill-docs/contract-review/HTTP-REQUESTS.md)
- [操作字段与结果](https://ai-skills.open-idea.net/skill-docs/contract-review/OPERATIONS.md)
- [证据、安全与人工复核规则](https://ai-skills.open-idea.net/skill-docs/contract-review/BEHAVIOR-RULES.md)
