# 企业级 .NET 架构与分布式稳定性

基线：同时支持 `net8.0`（C# 12）与 `net10.0`（C# 14），下列能力除显式标注外两版本均可用；来源：Microsoft Learn「ASP.NET Core 最佳做法」「.NET 微服务架构」「.NET 弹性能力」「依赖注入指南」。

## 1. 分层与对象职责

推荐四层（按业务复杂度渐进采用，不追求形式完整）：

```
Api           → 协议适配、鉴权、参数校验、限流、错误响应映射
Application   → 用例编排（Command/Query）、事务边界、集成事件、外部端口接口
Domain        → 实体、值对象、领域规则、领域事件（不依赖基础设施）
Infrastructure→ EF Core / Dapper、Redis、MQ、第三方 HTTP、消息序列化
```

- **API 保持薄**：Controller/Endpoint 不写业务规则，不直接操作 `DbContext`。
- **对象不混用**：`Request DTO` → `Application Command/Query` → `Domain Model` → `Persistence Entity` → `Response DTO`。禁止 EF 实体穿透到公开契约（导致敏感字段外泄、导航属性循环序列化、数据库重构引发 API 破坏性变更）。
- **依赖方向**：外层依赖内层，内层只定义端口接口（接口定义在 Application/Domain，实现在 Infrastructure）。
- **CQRS 取舍**：读写逻辑差异大、查询复杂、报表多时引入；早期业务探索阶段保持清晰分层 + CRUD，避免过度抽象。
- **文档化架构决策**：跨服务边界、存储选型、一致性策略均沉淀 ADR（见 `design-doc-template.md`）。

## 2. ASP.NET Core 请求管线顺序

```
ForwardedHeaders → Correlation/Trace → Global Exception Handling →
HTTPS/HSTS/Security Headers → Request Size Limit / Rate Limiting →
Routing → Authentication → Authorization → Output/Response Cache →
Endpoint / MVC → Application Use Case → Domain Rules → Infrastructure
```

- 使用 `WebApplication` 显式注册中间件，顺序错误会导致认证失效、异常无法映射或限流在鉴权前泄露信息。
- 中间件构造只解析 Singleton 或 Scoped（通过 `InvokeAsync` 参数注入，勿在构造函数注入 Scoped 到 Singleton 中间件）。
- 对无界请求体设置 `RequestSizeLimit`；流式大文件避免一次性缓冲到内存。

## 3. 韧性与远程调用

标准韧性处理器（`Microsoft.Extensions.Http.Resilience`；`net8.0` 使用 9.x/10.x 包，`net10.0` 使用 10.x 包，两版本均提供 `AddStandardResilienceHandler()`）：

```csharp
builder.Services.AddHttpClient<PaymentClient>(c => c.BaseAddress = new Uri(cfg.PaymentBaseUrl))
    .AddStandardResilienceHandler(o =>
    {
        o.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(10);
        o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(2);
        o.Retry.MaxRetryAttempts = 2;               // 指数退避 + 抖动
        o.Retry.DisableForUnsafeHttpMethods();      // 非幂等 POST/PATCH 不自动重试
        o.CircuitBreaker.SamplingDuration = TimeSpan.FromSeconds(30);
        o.CircuitBreaker.FailureRatio = 0.1;
        o.CircuitBreaker.BreakDuration = TimeSpan.FromSeconds(15);
    });
```

- 策略顺序：总超时 → 重试（退避抖动 + 尊重 `Retry-After`）→ 熔断器 → 单次尝试超时。各策略参数必须兼容（总超时须容纳所有重试耗时，否则运行时抛异常）。
- **幂等是重试的前提**：写操作必须携带幂等键（Idempotency-Key），服务端基于唯一约束去重；`DisableForUnsafeHttpMethods()` 是默认安全护栏。
- **隔离慢依赖**：对已知慢服务使用独立 Typed Client 与隔离策略（bulkhead / 并发限制），防止耗尽全局线程池与连接。
- 验证韧性配置：使用 Dev Proxy 的 `GenericRandomErrorPlugin` / `LatencyPlugin` 模拟 429/500/慢响应，验证重试次数、退避与降级行为。
- 降级与熔断后的备选路径必须明确（返回缓存/静态兜底/异步补偿），禁止把熔断简单映射为 500。

## 4. 缓存工程

| 层级 | 技术 | 适用 |
| --- | --- | --- |
| 进程内 | `MemoryCache`（全版本）；`HybridCache`（仅 .NET 9+） | 高频只读、可容忍多实例不一致；.NET 8 用 `MemoryCache` + `IDistributedCache` 组合并补齐防击穿 |
| 分布式 | `IDistributedCache`（Redis） | 跨实例共享、会话、限流计数 |
| HTTP | Response Caching / Output Caching | 读多写少且可公开缓存的资源 |

- 缓存键包含租户/版本/用户维度；必须设置 TTL 与容量上限，禁止无过期缓存。
- 防击穿（单飞 `HybridCache` 或分布式锁）、防穿透（空值短 TTL 缓存 + 布隆过滤器）、防雪崩（TTL 加随机抖动）。
- 一致性策略：写后删除（Cache-Aside）优先于双写；关键资金/库存场景不依赖缓存做最终判定；订阅 Binlog/CDC 做失效通知需评估乱序。
- Redis 操作统一超时与重试；禁止 `KEYS`、大 Key、热 Key 无分片。

## 5. 消息与异步集成

- 语义默认 **At-least-once**，消费端必须幂等（业务唯一键 + 去重表/唯一索引），不能假设"恰好一次"。
- 事务性发件箱（Transactional Outbox）解决"本地事务提交与消息发布"的原子性；配合后台投递器与死信队列（DLQ）。
- 消息体独立 Schema 并做版本兼容（新增字段可选、不删除字段），消费者按版本 tolerant reader 处理。
- 补偿与重试分开：瞬时失败指数退避重试，业务失败进 DLQ 并告警，禁止无限重试阻塞队列。
- 常用选型：RabbitMQ（路由灵活）、Azure Service Bus / AWS SQS（托管）、Kafka（高吞吐日志流）；任务调度用 Hangfire / Quartz.NET（注意多实例锁与幂等）。

## 6. 限流、隔离与容量

- 入站限流用 `System.Threading.RateLimiting`（`AddRateLimiter`），按租户/接口维度区分，返回 429 与 `Retry-After`。
- 出站并发用 `ConcurrencyLimiter` / `SemaphoreSlim` 保护下游；慢服务与核心链路资源隔离。
- 容量估算维度：峰值 QPS × P99 依赖耗时 = 并发需求；单实例线程/连接上限 → 实例数；DB 连接数 = 实例数 × 每实例并发 × 安全系数，并配置 PgBouncer 或连接池。
- 压测先于上线：用 k6 / NBomber 做基线压测，关注 P50/P95/P99、GC 暂停、ThreadPool 队列、DB 慢查询，而非只看平均响应时间。

## 7. 自检清单

- [ ] 分层职责清晰，EF 实体未外泄，DTO 与实体映射显式
- [ ] 所有外部 HTTP 调用经 `IHttpClientFactory` 并配置超时与韧性策略
- [ ] 写操作重试具备幂等保障，非幂等方法已排除自动重试
- [ ] 缓存有 TTL、容量上限与失效策略；消息消费端幂等且有 DLQ
- [ ] 请求管线顺序正确，有限流、请求体上限与统一关联 ID
