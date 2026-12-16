---
name: shift-scheduler
description: "使用场景: 仅在产品当前开放且账号已开通时，用户要求通过平台按员工可用性、班次和约束生成、调整或导出智能排班时。"
license: MIT-0
metadata:
    {
        "packageVersion": "1.6.1",
        "openclaw": {
            "emoji": "📅",
            "homepage": "https://ai-skills.open-idea.net",
            "primaryEnv": "SHIFT_SCHEDULER_API_KEY",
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
                    "name": "SHIFT_SCHEDULER_API_KEY",
                    "required": false,
                    "description": "AI Skills 平台智能排班 API 密钥。"
                },
                {
                    "name": "AI_SKILLS_API_URL",
                    "required": false,
                    "description": "可选的自托管 API 根地址；未设置时使用官方平台。"
                }
            ]
        }
    }
---

# 智能排班

## Skill 简介

**使用条件**　请先在[产品管理](https://ai-skills.open-idea.net/dashboard/products)确认产品当前开放且账号已开通。此前停用期间失效的授权与密钥不会自动恢复。未开放或无法确认时，说明暂不可用，停止上传和调用，不用真实资料或付费请求试探。

智能排班 Skill 用于根据员工、班次、不可用日期和明确约束生成、读取、人工调整及导出排班，并提供结构化结果、私有 PDF 和 CSV。

**数据授权**　发送前向用户说明，所选人员、班次和可用时间将提交至 AI Skills 服务器计算，建议以内部代号代替姓名。 仅在用户同意发送范围和可能的费用后执行；未授权时只提供本地准备建议。

## 任务示例

> 排下一周夜班，22 点到次日 6 点，每班两人，班间至少休息 12 小时。

确认日期、IANA 时区和不可用日。只传必要的员工代号与排班资料，`schedule.generate` 设 `required_count=2`、`minimum_rest_hours=12`。最多 31 天、50 人、10 种班次。

复核跨日休息、每班人数与 `unfilled_count`。有人手缺口就列出日期和班次，不虚构人员。改班前读取最新版本和完整分配，不能用截断的预览覆盖全表。

## 平台入口与注册

1. 打开 [AI Skills 平台](https://ai-skills.open-idea.net/)，新用户可进入 [注册页面](https://ai-skills.open-idea.net/register)，已有账号进入 [登录页面](https://ai-skills.open-idea.net/login)。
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

兼容旧配置：仅配置 `openclaw config set env.SHIFT_SCHEDULER_API_KEY "你的平台APIKey"` 的用户仍可使用，然后重启 Gateway。调用时优先读取 `AI_SKILLS_API_KEY`，为空时读取 `SHIFT_SCHEDULER_API_KEY`；两者均缺失时停止调用并引导创建密钥。两者同时存在且值不同时，提示已采用通用变量，仅显示变量名，不显示密钥。401 时停止自动重试，不自动换 Key；迁移与排查按参考资料中的 API 密钥配置执行。不要输出、记录或要求用户在对话中粘贴完整密钥。

## Skill 使用

配置完成后，用户可以直接说明排班周期、人员、班次和规则，例如：

- “为 6 名门店员工生成下周排班，每天早晚两班，每人最多 5 班。”
- “小王周三不可用，请重新安排并列出仍未填补的岗位。”
- “把当前排班导出为 PDF 和 CSV。”

## 完成标准

- 在用户已授权范围内完成请求；收到异步任务时持续轮询任务状态，按 HTTP-REQUESTS.md 的终态与等待上限停止。未规定上限时，开始轮询前设定有限等待预算；超时保留任务 ID、最后状态与查询方式，不宣称成功或失败、不重复提交。
- 429/503 等可恢复错误按参考规则有限退避；同一逻辑请求复用原 `Idempotency-Key` 和相同输入。结果不确定或规则要求人工核对时停止自动重试；已授权范围内的安全续查无需重复确认。
- 多文件或多步骤任务完成后逐项交付结果；部分失败、仍在处理或等待人工核对的项目分别说明，并给出下一步。

## 参考资料

按当前任务读取对应资料；无需预读全部文档。

- 首次配置或排查鉴权时：[API 密钥配置](https://ai-skills.open-idea.net/skill-docs/shift-scheduler/API-KEY.md)
- 选择当前操作后，查其字段与结果：[操作契约](https://ai-skills.open-idea.net/skill-docs/shift-scheduler/OPERATIONS.md)
- 调用 API 前，确认请求、响应与重试规则：[HTTP 请求与任务轮询](https://ai-skills.open-idea.net/skill-docs/shift-scheduler/HTTP-REQUESTS.md)
- 执行前，确认本次授权、安全与结果解释边界：[行为与错误规则](https://ai-skills.open-idea.net/skill-docs/shift-scheduler/BEHAVIOR-RULES.md)
