# 数据层工程：EF Core、关系库与 Redis

基线：同时支持 `net8.0` + EF Core 8.x 与 `net10.0` + EF Core 10.x（EF Core 主版本与 TFM 必须匹配，EF Core 10 不兼容 .NET 8）；来源：Microsoft Learn「ASP.NET Core 最佳做法」「EF Core 最佳做法」「EF Core 10 新增功能」「高效数据访问」。

## 1. EF Core 使用准则

- `DbContext` 注册为 **Scoped**；在后台任务或长作用域（如 Blazor Server 组件）中使用 `IDbContextFactory<TContext>` 显式创建并 `using`，禁止跨线程共享同一 `DbContext`。
- 只读查询加 `AsNoTracking()`：省去变更跟踪开销与内存（典型 10K 行查询耗时约减半、内存减半，具体需基准实测）。
- 查询先过滤后投影：`.Where(...).Select(...).ToListAsync(ct)`；禁止无 `Where`/`Take` 的整表 `.ToListAsync()`。
- 检测并消除 N+1：一对多导航用 `Include` 或显式投影；`AsSplitQuery()` 缓解多集合 Include 的笛卡尔积；开启 EF Core 日志警告 `ClientEvaluation` 与多查询告警。
- 聚合与分页下推到数据库：`.CountAsync(ct)`、`.SumAsync(ct)`、`.Skip().Take()`；大偏移分页改用游标/Keyset 分页。
- 迁移（Migration）纳入版本控制，显式审核生成 SQL；生产发布前在预发演练并准备回滚脚本。
- 实体不进入公开 API 契约；配置敏感字段忽略或脱敏；导航属性按需加载，避免循环序列化。
- 批量写：EF Core 7+ `ExecuteUpdateAsync` / `ExecuteDeleteAsync` 用于免加载的批量更新删除（注意绕过变更跟踪与领域事件）；超大数据用 SqlBulkCopy / COPY。
- **EF Core 8 与 10 差异**：`AsNoTracking`、`Include`、`AsSplitQuery`、`ExecuteUpdateAsync`/`ExecuteDeleteAsync`、迁移与原始 SQL 参数化在两版本均可用；EF Core 10 的命名查询筛选器、向量搜索、`LeftJoin`/`RightJoin` LINQ 操作符及原始 SQL 字符串拼接分析器仅适用于 `net10.0`。`net8.0` 项目须固定 EF Core 8.x，不得直接引用 EF Core 10 包（EF Core 10 要求 .NET 10 运行时）。

## 2. ORM 与 Micro-ORM 取舍

| 维度 | EF Core | Dapper / 原生 SQL |
| --- | --- | --- |
| 适用 | 90% 业务 CRUD、领域模型与迁移管理 | 毫秒必争的热读路径、复杂报表、批量操作 |
| 优势 | 变更跟踪、LINQ、迁移、Provider 抽象 | 轻量、SQL 可控、无跟踪额外开销 |
| 风险 | N+1、客户端评估、翻译失败、上下文生命周期 | SQL 维护成本、参数化靠纪律、无迁移 |

推荐组合：EF Core 承担主体，性能敏感读路径引入 Dapper 并用同一连接/事务；所有 SQL 必须参数化（`@p0` / `$1`），**严禁** `$"...WHERE name = '{input}'"` 拼接。

## 3. 事务、并发与一致性

- 事务边界放在 Application 层（用例编排），保持短小；禁止在事务内做远程 HTTP、消息发送或长耗时计算。
- 隔离级别显式选择：读已提交（默认）为基线；需要防止幻读/库存超卖时用行级锁（`SELECT ... FOR UPDATE`）或乐观并发（`RowVersion`/`xmin` + 版本号校验）。
- 悲观锁与乐观锁取舍：冲突频率低用乐观锁（吞吐高、需重试）；冲突高且强一致要求用悲观锁（简单但降低并发）。
- 分布式事务尽量避免：跨服务一致性采用 Saga / Outbox + 补偿，明确最终一致窗口与对账机制。
- 幂等写：唯一索引 + 幂等键表；`INSERT ... ON CONFLICT DO NOTHING` / `MERGE` 需评估数据库语义。

## 4. 数据库工程（SQL Server / PostgreSQL / MySQL）

- 表设计：主键单调递增或有序 UUID（避免随机 GUID 导致页分裂，SQL Server 用 `NEWSEQUENTIALID()`，PG 用 `uuidv7`）；非空约束、外键按团队规范，大表分区/分库分表按容量规划。
- 索引：覆盖高频查询的 WHERE/JOIN/ORDER BY；遵循最左前缀；避免过度索引拖慢写入；显式命名索引。
- 执行计划：上线前对核心慢 SQL 检查 `EXPLAIN (ANALYZE, BUFFERS)`（PG）或实际执行计划（SQL Server），消除全表扫描、隐式类型转换、Key Lookup 风暴。
- 连接池：`Max Pool Size` 与 DB 最大连接数匹配；连接字符串密钥不进源码；`MarshalByRef` / 连接对象必须 `using` 释放。
- 超时与取消：所有 `Execute*Async(ct)` 传递 `CancellationToken`；命令超时显式设置（如 `CommandTimeout = 5`），避免慢查询长期占用连接。
- 数据变更安全：结构变更向前兼容（先加列、再双写、再切读、最后删列）；大表 DDL 用在线变更工具；变更前备份并演练回滚。

## 5. Redis 工程

- 客户端：StackExchange.Redis 的 `IConnectionMultiplexer` 注册为 **Singleton**（连接多路复用，禁止每请求 `ConnectionMultiplexer.Connect`）。
- Key 命名：`{业务}:{租户}:{实体}:{标识}`，带环境前缀；统一 TTL 与最大内存策略（`volatile-lru` / `allkeys-lru` 按场景选择）。
- 数据结构按访问模式选择：String 缓存、Hash 对象字段、Set/ZSet 排行榜与去重、Stream 轻量队列；避免大 Key（> 10 KB 谨慎）与热 Key 集中。
- 分布式锁：Redlock 有争议，关键资源优先数据库唯一约束或乐观锁；若用 Redis 锁必须带唯一 owner token、TTL 与 Lua 原子释放。
- 禁止 `KEYS`、无界 `SCAN` 全量扫生产库、大范围 `DEL`；批量删除用 `UNLINK` 异步释放。
- 超时：`ConnectTimeout`/`SyncTimeout` 显式设置，并设置 `abortOnConnectFail` 与重试策略，防止 Redis 抖动拖垮主线程。

## 6. 自检清单

- [ ] 只读查询 `AsNoTracking()`；无无界 `.ToListAsync()`；无 N+1
- [ ] 所有 SQL 参数化，无字符串拼接；核心 SQL 有执行计划验证
- [ ] `DbContext` Scoped / 后台用 `IDbContextFactory`；连接与命令均 `using` + 超时
- [ ] 事务短小，无远程调用；并发冲突有乐观锁或悲观锁方案
- [ ] `IConnectionMultiplexer` Singleton；缓存有 TTL、无大 Key/热 Key 风险
