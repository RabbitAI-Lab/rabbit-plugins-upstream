---
name: code-readability-cn
description: 审查或改善代码可读性，定位阅读障碍，选择保持行为不变的改法。
metadata:
  language: zh-CN
  translation_of: code-readability
  version: 0.1.3
---

## 定位阅读障碍

从读者视角判断，只列有具体代码证据的障碍。

- **容易误解**：读者会根据名字猜错职责或行为吗？
- **难以理解**：读者读完后仍说不清意图、规则或约束吗？
- **理解费力**：读者需要额外记忆、推演或反复跳转吗？

| 阅读成本 | 典型证据 | 优先尝试 |
|---|---|---|
| 猜测 | 同名异义、裸布尔参数、单位或边界不清 | 补全单位与边界，显式命名不同操作 |
| 记忆 | 反复赋值、多个标志需要同步更新 | 缩小可变状态的作用域，优先返回结果，能推导的状态就不另存 |
| 推理 | 多重否定、分支嵌套、判断分散 | 给中间结论命名，用卫语句处理特例，集中表达同一条规则 |
| 跳转 | 逐层透传、相关代码分散、隐式回调链 | 将相关代码放在一起，内联只有一个调用方的纯转发方法 |
| 背景知识 | 隐含协议、时区约定、兼容性约束、特殊例外 | 查证来源，在接口、测试或注释中保留契约、原因与边界 |

## 用设计原则选择改法

选择能消除障碍的最小改动。

| 设计原则 | 代表观点 | 如何改善 |
|---|---|---|
| **结构表达意图** | Martin 的尖叫架构与单一抽象层次 | 按业务能力组织模块，用具体动作命名用例。 |
| **选择与统一概念** | Evans 的统一语言与限界上下文，Boswell 与 Foucher 的命名建议 | 同一语境下统一用词。选择概念时遵循熟悉、贴切、最少原则。 |
| **相关信息聚集** | Beck 的阅读顺序，Bogard 的垂直切片 | 按阅读顺序组织逻辑，集中表达相关状态与规则。 |
| **隐藏无关细节** | Parnas 的信息隐藏，Ousterhout 的深模块与注释原则，Fowler 的意图和实现 | 暴露必要契约，让读者能跳过实现。外部约束注明依据。 |
| **行为可以预测** | Meyer 的命令与查询分离，Fowler 的标志参数，Jackson 与 Meng 的同步，North 与 Matts 的行为示例 | 明示操作、副作用及后续动作，用相邻示例澄清行为边界。 |

选择概念时追问：

- **熟悉**：读者已经熟悉这个概念吗？
- **贴切**：概念的通常含义与实际行为一致吗？
- **最少**：复用已有概念能否准确表达？引入新概念能否降低整体理解成本？

## 先删减，再改写，最后添加

审查时只给建议。重构时保留全部可观察行为，发现缺陷另行处理。调整声明顺序时保留初始化语义。涉及公开接口、原子性或调用协议的调整单列为设计建议。

1. **先固定行为。** 用测试或样例记录返回值、异常和副作用，覆盖关键边界。每改一步都对照验证。
2. **删减冗余。** 清理死代码和孤立引用。确认所有入口都满足同一约束后，再删内部重复校验。
3. **改写现有表达。** 仍有障碍时才补注释或引入抽象。说明新抽象消除了哪些分支、非法状态或重复决策。
4. **从原入口复读。** 报告行为验证结果和读者省下的工作。撤销本次未改善可读性的改动。

## 参考资料

- [结构表达用途（Screaming Architecture）](https://blog.cleancoder.com/uncle-bob/2011/09/30/Screaming-Architecture.html)
- [命名建议](https://www.oreilly.com/library/view/the-art-of/9781449318482/index.html) · [统一语言](https://martinfowler.com/bliki/UbiquitousLanguage.html)
- [限界上下文](https://martinfowler.com/bliki/BoundedContext.html) · [垂直切片架构](https://www.jimmybogard.com/vertical-slice-architecture/)
- [阅读顺序](https://www.oreilly.com/library/view/tidy-first/9781098151232/ch05.html) · [语句分块](https://www.oreilly.com/library/view/tidy-first/9781098151232/ch11.html)
- [单一抽象层次](https://www.informit.com/content/images/9780132350884/samplepages/9780132350884.pdf) · [意图和实现](https://martinfowler.com/bliki/FunctionLength.html)
- [命令与查询分离](https://martinfowler.com/bliki/CommandQuerySeparation.html) · [标志参数](https://martinfowler.com/bliki/FlagArgument.html)
- [信息隐藏](https://www.cs.lafayette.edu/~gexia/cs301/resources/parnas.html) · [深模块](https://web.stanford.edu/~ouster/cgi-bin/cs190-winter18/lecture.php?topic=modularDesign)
- [注释原则](https://web.stanford.edu/~ouster/cgi-bin/cs190-winter18/lecture.php?topic=comments)
- [行为示例](https://martinfowler.com/bliki/GivenWhenThen.html)
- [结构对应行为（概念与同步）](https://essenceofsoftware.com/posts/wysiwid/)
