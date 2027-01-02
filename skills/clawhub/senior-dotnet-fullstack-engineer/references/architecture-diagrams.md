# 架构图与流程图规范

目标：让图成为**可评审、可追溯、可维护**的工程资产，而不是装饰性截图。核心要求——**图与代码同源变更**，任何架构改动必须同时更新对应图，否则评审不通过。

## 1. 视图体系（C4 分层）

| 视图 | 回答的问题 | 读者 | 数量 | 更新频率 |
| --- | --- | --- | --- | --- |
| L1 系统上下文图 | 系统边界、与谁交互、信任边界在哪 | 业务方、架构师 | 1 张 | 边界变化时 |
| L2 容器图 | 有哪些可独立部署单元、如何通信、数据落在哪 | 架构师、开发 | 1–3 张 | 新增/拆分服务时 |
| L3 组件图 | 某个容器内部由哪些组件构成、依赖方向 | 开发、Reviewer | 每个关键切片 1 张 | 结构调整时 |
| L4 代码图 | 类/接口关系 | 开发 | 一般不产出（用 IDE 导航） | — |

补充视图（非 C4，但 .NET 项目常用）：

| 图 | 用途 | 工具 |
| --- | --- | --- |
| 业务流程图 | 跨角色、跨系统的业务流（泳道图） | Mermaid `flowchart` + `subgraph` 泳道 |
| 时序图 | 关键调用的顺序、超时与重试点 | Mermaid `sequenceDiagram` |
| 状态机图 | 关键实体状态流转与允许的迁移 | Mermaid `stateDiagram-v2` |
| ER 图 | 核心数据模型与关系 | Mermaid `erDiagram` |
| 部署图 | 环境拓扑、网络分区、依赖中间件 | Mermaid 或 draw.io |
| 数据流图 | 数据采集、处理、落地与脱敏 | Mermaid `flowchart` |

## 2. 工具选型

| 场景 | 首选 | 理由 |
| --- | --- | --- |
| 存于仓库、随代码评审 | **Mermaid**（`.md` 内嵌或 `.mmd` 文件） | 纯文本、可 diff、GitHub/GitLab/Azure DevOps 原生渲染、无需额外工具 |
| 需要精确布局、多页大图、对外汇报 | PlantUML（`.puml`） | 语法严谨，支持 C4 插件（`C4-PlantUML`），可导出 PNG/SVG |
| 需与代码强绑定 | Structurizr / C4-PlantUML + 架构即代码 | 图由 DSL 生成，可与源码同仓演进 |
| 手绘草图与讨论 | draw.io / Excalidraw | 快速表达，不作为最终归档物 |

**统一约定**：仓库内架构图以 Mermaid 或 PlantUML 源文件形式存在，渲染产物（PNG/SVG）由 CI 生成并放 `docs/architecture/diagrams/generated/`；**不手工维护 PNG**，避免图与代码脱节。

## 3. Mermaid 风格规范

### 3.1 通用约定

- **节点命名**：`<类型>.<名称>`，类型用后缀区分——`<System>ERP`、`<Container>Order.Api`、`<Component>OrderRepository`、`[Database]PostgreSQL`、`<Queue>OrderCreated`、`<Person>用户`。类型前缀让读者一眼看出层级与职责。
- **方向**：L1/L2 图用 `flowchart LR`（左→右展示边界流向）；流程图用 `flowchart TD`；组件图用 `flowchart TB`。
- **连线标签**：必须写协议与方向，如 `HTTP/JSON`、`gRPC`、`SQL`、`事件(异步)`、`TCP`；不写无意义的箭头。
- **图例**：图例放在图下方或单独 `legend.md`，不要塞进图里挤占空间。
- **分组**：用 `subgraph` 表示部署单元、领域边界或信任边界，名称即边界名。
- **配色**：最少原则——只用 3–4 种颜色区分类型（服务/存储/外部/异步），并保证深浅背景下可读；避免用颜色承载唯一语义（无障碍要求）。

### 3.2 L1 系统上下文图模板

```mermaid
flowchart LR
    user([业务用户])
    admin([运营人员])
    partner([第三方系统])

    sys["<System>订单中台<br/>.NET 10 / ASP.NET Core"]

    user -- "HTTPS/JSON<br/>账号密码 + JWT" --> sys
    admin -- "HTTPS/JSON" --> sys
    partner -- "WebHook/REST" --> sys

    sys -- "SQL" --> db[("PostgreSQL")]
    sys -- "发布/订阅" --> mq[["RabbitMQ"]]

    classDef ext fill:#f3f4f6,stroke:#6b7280,color:#111827;
    classDef sys fill:#e0f2fe,stroke:#0369a1,color:#0c4a6e;
    class def store fill:#fef3c7,stroke:#b45309,color:#78350f;
    class user,admin,partner ext;
    class sys sys;
    class db,mq store;
```

### 3.3 L2 容器图模板（服务端 + 客户端同图）

```mermaid
flowchart TB
    subgraph client["客户端"]
        wpf["<Container>WPF 桌面端<br/>net10.0-windows"]
        maui["<Container>MAUI 移动端<br/>net10.0-android"]
    end

    subgraph edge["接入层"]
        gw["<Container>API Gateway / YARP"]
    end

    subgraph svc["服务层"]
        api["<Container>Order.Api<br/>ASP.NET Core 10"]
        worker["<Container>Order.Worker<br/>BackgroundService"]
    end

    subgraph data["数据层"]
        pg[("PostgreSQL 16")]
        redis[("Redis 7")]
        mq[["RabbitMQ"]]
        obj[("对象存储")]
    end

    wpf -- "HTTPS/JSON" --> gw
    maui -- "HTTPS/JSON" --> gw
    gw -- "转发" --> api
    api -- "SQL" --> pg
    api -- "缓存读写" --> redis
    api -- "发布事件" --> mq
    worker -- "消费事件" --> mq
    worker -- "SQL" --> pg
    worker -- "文件" --> obj
```

### 3.4 L3 组件图模板（关键切片）

```mermaid
flowchart TB
    subgraph api["Order.Api"]
        ctrl["<Component>OrderController<br/>协议适配"]
        app["<Component>CreateOrderAppService<br/>用例编排 + 事务边界"]
        iface["<Component>IOrderRepository / IOrderPublisher<br/>抽象（定义在内核）"]
    end

    subgraph core["Order.Core（net8.0 无平台依赖）"]
        domain["<Component>Order 聚合 + 领域规则"]
        iface2["<Component>IOrderRepository<br/>IEventPublisher"]
    end

    subgraph infra["Order.Infrastructure"]
        repo["<Component>EfOrderRepository"]
        pub["<Component>RabbitMqPublisher"]
    end

    ctrl --> app
    app --> domain
    app --> iface2
    impl["(实现)"] -.-> iface2
    repo -.-> iface2
    pub -.-> iface2
    repo -- "SQL" --> pg[("PostgreSQL")]
    pub -- "AMQP" --> mq[["RabbitMQ"]]
```

### 3.5 业务流程图（泳道）

```mermaid
flowchart TD
    subgraph U["业务用户"]
        U1[提交订单] --> U2[支付]
    end
    subgraph S["Order.Api"]
        S1[参数校验] --> S2[库存预占] --> S3[创建订单 + Outbox]
    end
    subgraph P["支付网关"]
        P1[扣款]
    end
    subgraph W["Order.Worker"]
        W1[消费支付成功事件] --> W2[扣减库存] --> W3[发货]
    end

    U1 -- "POST /orders" --> S1
    S3 -- "返回待支付" --> U2
    U2 -- "支付回调" --> P1
    P1 -- "事件 PaymentSucceeded" --> W1
    W3 -- "短信通知" --> U1
    S2 -. "库存不足" .-> E1[返回 409 并释放预占]
    P1 -. "扣款失败" .-> E2[事件 PaymentFailed → 释放预占]
```

### 3.6 时序图（含超时与重试）

```mermaid
sequenceDiagram
    autonumber
    participant C as 客户端
    participant G as API Gateway
    participant A as Order.Api
    participant P as PaymentGateway
    participant D as PostgreSQL

    C->>G: POST /orders (Idempotency-Key)
    G->>A: 转发（总超时 3s）
    A->>D: BEGIN; INSERT orders; INSERT outbox; COMMIT
    A-->>G: 201 Created
    G-->>C: 201 + OrderId
    Note over A,P: 支付为异步链路，不在请求内完成
    A->>P: 异步调用（单次超时 2s，重试 2 次 + 退避抖动）
    alt 支付成功
        P-->>A: 支付成功事件
        A->>D: 更新订单状态为 Paid
    else 超时或失败
        P-->>A: 失败/超时
        A->>D: 标记待补偿，进入重试队列
    end
```

### 3.7 状态机图

```mermaid
stateDiagram-v2
    [*] --> Draft: 创建订单
    Draft --> PendingPayment: 提交支付
    PendingPayment --> Paid: 支付成功事件
    PendingPayment --> Cancelled: 支付失败/超时
    Paid --> Shipped: 仓库发货
    Shipped --> Completed: 用户确认收货
    Paid --> Refunding: 发起退款
    Refunding --> Cancelled: 退款成功
    Cancelled --> [*]
    Completed --> [*]
```

### 3.8 ER 图

```mermaid
erDiagram
    ORDER ||--o{ ORDER_ITEM : contains
    ORDER ||--|| CUSTOMER : "belongs to"
    ORDER {
        uuid id PK
        string order_no UK
        decimal amount
        string status
        datetime created_at
        int version "乐观锁"
    }
    ORDER_ITEM {
        uuid id PK
        uuid order_id FK
        string sku
        int quantity
        decimal unit_price
    }
    CUSTOMER {
        uuid id PK
        string tenant_id
        string name
    }
```

## 4. PlantUML（C4）风格规范

需要多页、精确布局时使用；组件命名与 Mermaid 保持同一套后缀约定，便于两种图互相对照。

```plantuml
@startuml
!include <C4/C4_Context>
!include <C4/C4_Container>

title Order Platform - System Context

Person(customer, "业务用户", "下单与查询订单")
System(orderPlatform, "订单中台", "ASP.NET Core 10 / .NET 10")
System_Ext(payment, "支付网关", "第三方")
System_Ext(wms, "WMS", "第三方仓储")

Rel(customer, orderPlatform, "HTTPS/JSON", "JWT")
Rel(orderPlatform, payment, "HTTPS/JSON", "异步调用")
Rel(orderPlatform, wms, "HTTPS/JSON", "发货单")
@enduml
```

- C4 宏（`C4_Context`、`C4_Container`、`C4_Component`、`C4_Deployment`）保证元素语义一致。
- 每个图的第一行是 `title`，最后一行是图例（`SHOW_LEGEND()`）。
- 边界用 `Boundary` / `Enterprise_Boundary` 表达，命名即边界。

## 5. 图与代码同源（防脱节机制）

这是图规范中最关键的一条。落地手段按成本从低到高：

| 机制 | 做法 | 成本 | 效果 |
| --- | --- | --- | --- |
| PR 门禁 | CI 检查"改了 `Program.cs`/`*.csproj`/新增项目/新增实体 → 必须同时改 `docs/architecture/**`"，未改则失败 | 低 | 强制作者同步 |
| 图-码对照表 | 在图中给关键元素加编号，文档里维护"组件编号 ↔ 代码位置"表 | 低 | 评审时能快速核对 |
| 架构即代码 | Structurizr DSL + `structurizr-export` 生成图并纳入 CI | 中 | 图由模型生成，模型随代码评审 |
| ADR 联动 | 任何架构变更先写 ADR（编号），图中引用 ADR 编号 | 低 | 变更可追溯到决策 |
| 评审清单 | 架构评审模板中固定一栏"本次变更影响哪些图" | 最低 | 靠纪律，最易漏 |

**推荐组合**：ADR + 图-码编号对照表 + PR 门禁（成本低、可落地），在团队成熟后再引入架构即代码。

### 5.1 图-码对照表模板

```markdown
| 图中编号 | 组件/容器 | 代码位置 | 责任团队 | 备注 |
| --- | --- | --- | --- | --- |
| C-01 | Order.Api | src/Order.Api/Program.cs | 交易组 | 入口与中间件顺序 |
| C-02 | CreateOrderAppService | src/Order.Application/Orders/CreateOrderAppService.cs | 交易组 | 事务边界在此 |
| C-03 | EfOrderRepository | src/Order.Infrastructure/Persistence/EfOrderRepository.cs | 数据组 | — |
| D-01 | PostgreSQL | 库 `order_platform` | SRE | 主库 |
| D-02 | Redis | `cache-order` | SRE | 仅做读缓存 |
```

## 6. 图表评审要点

- **一层一个图**：L1 图里出现类名说明下沉过多；L3 图里出现外部系统说明上浮过多。
- **边界显式**：信任边界、网络分区、进程边界用 `subgraph`/`Boundary` 标注。
- **通信可核对**：每条连线上的协议、端口、同步/异步必须与配置/代码一致；SQL 连线应对应真实库表。
- **图不重复**：同一事实不在多张图里重复维护（DRY），细节下沉到子图并链接。
- **可读性**：单张图节点数建议 ≤ 25，超出则拆分。
- **与代码一致**：评审时至少抽查 3 条连线，验证能在代码中找到对应实现。

## 7. 自检清单

- [ ] L1 上下文图存在，边界与外部系统完整，与业务方确认过
- [ ] L2 容器图覆盖全部可部署单元（服务端 + 客户端），标注通信协议与数据存储
- [ ] 关键切片有 L3 组件图，体现依赖方向（依赖指向内核）
- [ ] 核心业务流程有泳道图，异常/补偿分支已画出
- [ ] 关键调用有时序图，标注超时、重试、幂等点
- [ ] 关键实体有状态机图与 ER 图
- [ ] 图以文本源（Mermaid/PlantUML）入库，CI 可渲染
- [ ] 有图-码对照表，随代码更新
- [ ] PR 模板含"本次变更影响哪些图"必填项
- [ ] as-is 图与 to-be 图分开存放，避免混淆现状与目标
