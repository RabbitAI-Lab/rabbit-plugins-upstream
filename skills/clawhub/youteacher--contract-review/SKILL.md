---
name: contract-review
description: "使用场景: 仅在产品当前开放且账号已开通时，用户要求检查 PDF/DOCX 合同、定位风险并导出带原文证据的审查报告时。"
license: MIT-0
metadata:
    {
        "packageVersion": "1.4.1",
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

**使用条件**　请先在[产品管理](https://ai-skills.open-idea.net/dashboard/products)确认产品当前开放且账号已开通。此前停用期间失效的授权与密钥不会自动恢复。未开放或无法确认时，说明暂不可用，停止上传和调用，不用真实资料或付费请求试探。

合同审查 Skill 对 PDF/DOCX 先做免费可解析性检查，再按合同类型、我方角色、适用法域和业务背景输出带原文位置、摘录与置信度的风险和修改建议。它是辅助审查，不构成法律意见；扫描件、无文字层内容和未决修订会明确提示或拒绝分析。

**数据授权**　发送前向用户说明，合同全文将提交至 AI Skills，条款审查可能使用外部模型，建议先移除无关的个人信息。 仅在用户同意发送范围和可能的费用后执行；未授权时只提供本地准备建议。

## 任务示例

> 我是买方，请核对这份采购合同中的自动续约和解约通知期限。

确认文件可提交，只上传所需的一份 PDF/DOCX（最多 10 MiB）。`contract.inspect` 可填 `procurement` 和 `buyer`。先看 `parseable`、`needs_ocr_pages` 和限制，无法解析时停止。

经授权分析后，逐项列出条款位置、原文、风险与建议。缺页、引文不符或法域未知的结论留待人工复核，不给出可直接签署的结论。

## 平台入口与注册

1. 打开 [AI Skills 平台](https://ai-skills.open-idea.net/)，新用户进入 [注册页面](https://ai-skills.open-idea.net/register)，已有账号进入 [登录页面](https://ai-skills.open-idea.net/login)。
2. 登录后进入 [产品管理](https://ai-skills.open-idea.net/dashboard/products) 开通本 Skill，再到 [API 密钥管理](https://ai-skills.open-idea.net/dashboard/keys) 创建密钥。

## Skill 安装与配置

**仅由用户手动配置。** 以下是首次连接 AI Skills 的操作说明，日常任务不需要修改环境。Agent 不得自行修改配置或重启 Gateway。已配置时跳过；重启会中断其他会话，须由管理员选择合适的时间。密钥请在受信任的本地环境中安全输入，避免写入共享命令历史。

当前控制台直接创建通用 Key，无需选择产品；每个账号最多保留一把未撤销的通用 Key，已有时直接复制复用，更换前先核对旧任务与账单，再由用户决定是否撤销。以下第 1 步中选择产品的操作仅适用于旧版控制台。

1. 在 [API 密钥管理](https://ai-skills.open-idea.net/dashboard/keys)中选择已开通的产品，创建并复制 API 密钥。
2. 在 OpenClaw 中安装本 Skill。
3. 将复制的密钥配置到本 Skill 的 API 密钥环境变量，然后重启 Gateway：

```sh
openclaw config set env.AI_SKILLS_API_KEY "你的平台APIKey"
openclaw gateway restart
```

通用 Key 只需配置一次，可用于当前账号已开通的产品。旧产品专用 Key 仅能调用对应产品。

兼容旧配置：仅配置 `openclaw config set env.CONTRACT_REVIEW_API_KEY "你的平台APIKey"` 的用户仍可使用，然后重启 Gateway。调用时优先读取 `AI_SKILLS_API_KEY`，为空时读取 `CONTRACT_REVIEW_API_KEY`；两者均缺失时停止调用并引导创建密钥。两者同时存在且值不同时，提示已采用通用变量，仅显示变量名，不显示密钥。401 时停止自动重试，不自动换 Key；迁移与排查按参考资料中的 API 密钥配置执行。不要输出、记录或要求用户在对话中粘贴完整密钥。

## Agent 执行规则

1. 只需检查可解析性时停在 `contract.inspect`（检查合同）。要求审查且已授权时再执行 `contract.analyze`（分析合同风险），按需执行 `contract.export`（导出合同审查报告）；后续步骤只使用同一用户七日内成功来源任务的 ID。
2. 分析前收集 `contract_type`、`party_role`、`jurisdiction` 与真实 `business_context`；不知道的信息标为未知，不虚构法域、当事方立场或合同事实。
3. 风险、建议与原文证据分开表达；不得把模型推断写成合同原文，也不得宣称完成律师复核。
4. 只向当前用户交付 `artifacts` 清单和登录后的任务页，不转发源文件或报告。

## 完成标准

- 异步任务持续轮询至 `succeeded`、`partial`、`failed` 或 `cancelled`；超时保留任务 ID 与查询方式，不重复提交。
- 同一逻辑请求重试必须复用原 `Idempotency-Key` 和相同输入；新动作使用新 UUID。
- 最终说明风险级别、证据、限制、待人工确认项与实际扣费，不把辅助建议描述为法律结论。

## 参考资料

按当前任务读取对应资料；无需预读全部文档。

- [API 密钥配置与价格](https://ai-skills.open-idea.net/skill-docs/contract-review/API-KEY.md)
- [HTTP 请求、上传与任务轮询](https://ai-skills.open-idea.net/skill-docs/contract-review/HTTP-REQUESTS.md)
- [操作字段与结果](https://ai-skills.open-idea.net/skill-docs/contract-review/OPERATIONS.md)
- [证据、安全与人工复核规则](https://ai-skills.open-idea.net/skill-docs/contract-review/BEHAVIOR-RULES.md)
