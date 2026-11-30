# Zhihe Eval Harness — 外部正确性门 + 判官栈 + 污染审计（open-core）

把"被外部验证的自改进闭环"本身产品化。这不是又一个 agent，而是**验证 agent 的判官**。

## 三个组件

| 文件 | 职责 |
|---|---|
| `verifier.py` | 确定性验证器。exact comparison only，无浮点、无 LLM judge。answer 类做全串精确匹配；code 类在子进程跑 `solve(input)` 比对。fail-closed：任何验证器意外=FAIL。产出机器可读 findings（verdict + evidence: ref vs got）。 |
| `tasks.py` | 锁定协议任务注册表。Pool A = 经典算法族（已知在训练/记忆文本里，in-pool 参照）；Pool B = 奇异族（必须经 contamination_audit 验证 stem+实例输入不在工作区才入池）。新 seed 让每个实例唯一。参考解只活在这里（验证侧），执行侧只拿 spec+输入。 |
| `contamination_audit.py` | 污染审计。R40 自污染教训：memory/ 是模型暴露面，修复记录会泄漏 needle。审计 stem 关键词+渲染实例是否出现在工作区。 |

## 为什么这是护城河

市面 99% 的"智能体商业"没有外部正确性门。这套东西：
- **verdict 是机器可读的**（cloudflare-style findings），可直接进 CI/计费/保险承保输入
- **ratchet 信号不被污染**（Pool B 污染审计隔离，POOL_VERSION 钉住）
- **先验审计是分布级**（200 seeds × 6 族，不是单 seed）
- **负向验证**：坏生成器必须被门抓住，否则门自身未被证明

## 用法

```python
import tasks, verifier
task = tasks.render(seed=20261129, family="B4_coin_change")
ok, evidence = verifier.verify(task, model_output)
```

## 付费层与获取

- open-core：验证器+任务池开源（引流+信任），**ratchet 基线/判官栈调参/污染审计策略**是付费层。
- 获取：联系 `mcnlzg@gmail.com`（回复含定价与交付回执约定）。结算轨：x402（USDC on Base，按次）/ PayPal Orders v2 / Stripe MPP（Tempo）——以实际开通状态为准。
- 销售一页纸：随联系提供（单位经济、验证证据、交付 SLA）。
- 权重冻结铁律：本 harness 只验证，不改模型权重。
- fail-closed 语义：全端点失败→显式 FAIL-CLOSED，不静默空 findings。
