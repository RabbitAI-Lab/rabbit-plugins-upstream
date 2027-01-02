# .NET 工程规约与现代 C# 标准

基线：同时支持 `net8.0`（C# 12）与 `net10.0`（C# 14，LTS）；来源：Microsoft Learn「C# 编码约定」「C# 语言版本控制」「.NET 支持策略」「依赖注入指南」「选项模式」「日志记录」「异常处理」。

## 1. 版本与项目结构

| TFM | 默认 C# | 支持状态（2026-12） | 定位 |
| --- | --- | --- | --- |
| `net8.0` | C# 12 | 官方支持已于 2026-11-10 结束 | **完整支持**的存量兼容基线，须在方案中标注 EOL 与升级计划 |
| `net10.0` | C# 14 | LTS，支持至 2028-11-14 | **首选**新项目基线 |
| `net11.0` | C# 15 | STS，支持至 2028-11-14 | 可选 STS 基线 |

- `LangVersion` 省略即可随 TFM 自动对齐；**严禁**设为 `latest`（不同机器编译结果不可复现）。C# 语言版本不得高于目标 TFM 对应版本。
- CI 固定 SDK：`global.json` 指定 `rollForward: latestPatch`；启用 `<CheckSdkVulnerabilities>true</CheckSdkVulnerabilities>` 捕获 EOL SDK 警告 NETSDK1239。
- 推荐解决方案布局（服务端）：`src/MyApp.Api`、`src/MyApp.Application`、`src/MyApp.Domain`、`src/MyApp.Infrastructure`、`tests/MyApp.UnitTests`、`tests/MyApp.IntegrationTests`。
- 推荐解决方案布局（客户端全栈）：`src/MyApp.Core`（`net8.0`，ViewModel/应用服务/领域，UI 无关，可单测、可跨 WPF/Avalonia/MAUI 复用）、`src/MyApp.Client`（`net8.0`，API 客户端/本地存储/同步）、`src/MyApp.Desktop`（`net8.0-windows` WPF 或 `net8.0`/`net10.0` Avalonia）、`src/MyApp.Mobile`（`net10.0-android`/`-ios` MAUI）、`tests/MyApp.Core.Tests`。
- 宿主优先 `WebApplicationBuilder` / `WebApplication`（服务端）、`Application` + DI 容器（WPF/Avalonia）、`MauiProgram.CreateMauiApp`（MAUI）；`Directory.Build.props` 统一 `<Nullable>enable</Nullable>`、`<ImplicitUsings>enable</ImplicitUsings>`、`<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`（对存量项目分阶段开启）。

## 1.5 .NET 8 ↔ .NET 10 兼容矩阵（生成与审查必查）

| 能力 | `net8.0` (C# 12) | `net10.0` (C# 14) | .NET 8 等价替代 / 注意事项 |
| --- | --- | --- | --- |
| 宿主、Minimal API、`IHttpClientFactory`、Options、DI、限流中间件、结构化日志 | 可用 | 可用 | 共同基线 |
| `TimeProvider`、`IExceptionHandler`、`KeyedServices`、`FrozenDictionary`、Native AOT for ASP.NET Core | 可用 | 可用 | 共同基线（.NET 8 引入） |
| `CancellationToken`、`AsNoTracking()`、`ExecuteUpdateAsync`/`ExecuteDeleteAsync`（EF Core 7+） | 可用 | 可用 | 共同基线，EF Core 主版本须与 TFM 匹配 |
| `AddStandardResilienceHandler()` | 可用（需 `Microsoft.Extensions.Http.Resilience` 9.x/10.x） | 可用（10.x） | 包版本而非 TFM 决定可用性；`Microsoft.Extensions.Http.Polly` 已弃用 |
| `System.Threading.Lock` | **不可用** | 可用（.NET 9+） | 私有 `readonly object` + `lock`，或 `ReaderWriterLockSlim`；异步临界区用 `SemaphoreSlim.WaitAsync` |
| `HybridCache` | **不可用** | 可用（.NET 9+） | `MemoryCache` + `IDistributedCache` 自行组合，或引入社区库（如 FusionCache）并补齐防击穿/冷却 |
| `Guid.CreateVersion7()` / `UUIDv7` | **不可用** | 可用 | 数据库生成有序键，或自行实现有序 GUID / `COMB` 策略 |
| C# 13 `params` 集合、`partial` 属性、泛型 `where` 新约束 | **不可用** | 可用 | 使用 C# 12 语法（数组/集合表达式、显式接口实现） |
| C# 14 `field` 关键字、扩展成员（extension members）、空条件赋值 `?.=` | **不可用** | 可用 | 显式 backing field、静态扩展方法、常规 `if (x is not null) x = ...` |
| LINQ `LeftJoin` / `RightJoin` | **不可用** | 可用 | `GroupJoin` + `DefaultIfEmpty` 或原生 SQL |
| EF Core 10 命名查询筛选器、向量搜索、原始 SQL 拼接分析器 | **不可用** | 可用 | EF Core 8 使用全局查询筛选器 + `IgnoreQueryFilters()`；SQL 参数化靠人工审查与脚本 |
| `OpenTelemetry` 导出与 `System.Diagnostics.Activity`/`Metrics` | 可用（NuGet 包） | 可用 | 共同基线，按包版本对齐 |

**生成/审查规则**：先读取目标项目的 `.csproj` 或 `Directory.Build.props` 确定 TFM；对 `net8.0` 项目，上表"不可用"项一律不得出现在新增代码中；存量代码出现时按等价替代方案改写或明确标注技术债。

## 1.6 UI 框架 × TFM 兼容速查（客户端必查）

| UI 框架 | `net8.0` 系 TFM | `net10.0` 系 TFM | .NET 8 下不可用 / 需替换 |
| --- | --- | --- | --- |
| WPF | `net8.0-windows`（内置） | `net10.0-windows`（内置） | `ThemeMode`、Fluent 主题（.NET 9+）→ 自定义样式/第三方主题；`PublishAot`/`PublishTrimmed` 始终不可用 |
| .NET MAUI | `net8.0-android`/`-ios`/`-maccatalyst`/`-windows`（MAUI 8 已 EOL，不建议新项目） | `net10.0-*`（MAUI 10，支持至 2027-05-11；MAUI 11 至 2028-05-09） | `HybridWebView`、`MauiXamlInflator=SourceGen`（MAUI 9+）；`FilePicker`/`FileSaver` 新 API（.NET 9+）→ 用旧 `FilePicker`/平台实现 |
| Avalonia | `net8.0`（Avalonia 11.3.x 桌面；移动端不支持） | `net10.0` / `net10.0-android` / `net10.0-ios`（Avalonia 11.3.x 或 12.x） | Avalonia 12 的移动端目标需 .NET 10；`net8.0` 桌面选 11.3.x |
| 共享内核（ViewModel/服务） | `net8.0`（无平台 API） | 同左 | 共享库**不要**引用 WPF/MAUI/Avalonia 包，才能同时服务两个 TFM 与全部 UI 框架 |
| Blazor Hybrid | MAUI 8/9 + `Microsoft.AspNetCore.Components.WebView` | MAUI 10+ | `HybridWebView`（.NET 9+）替代方案 |

- 判定顺序：先看 `UseWPF`/`UseMaui`/`Avalonia` 包引用与 TFM，再看包版本（如 `Microsoft.Maui.Controls` 主版本、`Avalonia` 主版本），最后核对本表；版本不一致时以项目实际包版本为准并提示升级。
- WPF 的 `net8.0-windows` 项目若要调用 WinRT API，需把 TFM 写成 `net8.0-windows10.0.19041.0`（平台版本后缀决定可选用的 Windows SDK 投影）。

## 2. 命名与编码约定

- 命名空间、类型、方法、属性用 PascalCase；局部变量、参数用 camelCase；私有字段 `_camelCase`；常量 PascalCase；接口 `I` 前缀；异步方法以 `Async` 结尾。
- 用 `var` 当类型从右侧显而易见；否则显式类型。禁止 `var` 掩盖数值精度（如 `var amount = 0.1m` 可以，`var x = 1` 语义不明确时写 `int/long`）。
- 使用文件作用域命名空间 `namespace X;`；一个文件一类（小 record/DTO 除外）。
- 空值处理：启用 nullable 引用类型；禁止对可能为 null 的值使用 `!` 压制警告，除非有明确不变式与注释。
- 优先 `record` / `readonly record struct` 表达不可变 DTO 与值对象；`sealed` 默认类，除非明确需要继承。
- 模式匹配与 `switch` 表达式替代深层 `if/else`；`Result<T>` 或强类型错误用于预期业务失败，异常用于非预期故障。
- 字符串拼接在热路径用 `StringBuilder` 或 `string.Create`；日志消息模板用占位符 `{OrderId}`，禁止插值。

## 3. 依赖注入（DI）

生命周期选择：

| 生命周期 | 适用 | 禁忌 |
| --- | --- | --- |
| Singleton | 无状态服务、缓存、配置、后台调度器 | 持有 Scoped 依赖或请求状态；非线程安全的可变字段 |
| Scoped | `DbContext`、UnitOfWork、每请求用例编排 | 注入 Singleton；跨请求缓存 |
| Transient | 轻量无状态计算器、策略实现 | 大量创建持有非托管资源且忘记释放的对象 |

- 依赖方向：构造器注入显式声明依赖；构造参数超过 5~7 个通常意味着职责过多（SRP 违背）。
- 禁止静态访问服务（`IApplicationBuilder.ApplicationServices` 静态捕获）、禁止服务定位器（`GetRequiredService` 在业务逻辑中按需取服务）。
- 容器负责释放它创建的服务：**不要**在业务代码对注入的 `IDisposable` 手动 `Dispose`。手工创建的对象（如 `new StreamReader(...)`）才由自己 `using`。
- Singleton 工厂必须线程安全且快速同步；.NET 不支持异步构造函数，异步初始化在首次使用时通过 `Lazy<Task<T>>` 或 `IHostedService` 完成。
- 选项模型：结构化配置绑定 `IOptions<T>` / `IOptionsSnapshot<T>` / `IOptionsMonitor<T>`；启动时用 `ValidateOnStart()` + `DataAnnotations` 或 `FluentValidation` 做快速失败校验；禁止散落 `configuration["..."]` 魔法键。

## 4. 异常处理与错误契约

- 只捕获能处理的异常；禁止空 `catch`、禁止 `catch (Exception)` 仅写日志再吞掉；重新抛出用 `throw;` 保留堆栈。
- `finally` 中禁止 `return` / `throw` 覆盖原始异常；异步释放使用 `await using`。
- 事务边界：在 Application 层显式开启；事务内捕获异常必须保证回滚或转换为明确失败结果，禁止把异常吞在事务内导致部分提交。
- 统一异常中间件将异常映射为 RFC 7807 `ProblemDetails` 扩展契约：`type`、`title`、`status`、`code`、`traceId`、`errors`（字段级校验错误）。已启动响应写入后不得再修改状态码。
- 区分 `OperationCanceledException` 中的"客户端主动取消"（静默结束）与"超时"（记录并上报，映射 504/Gateway Timeout）。

## 5. 结构化日志

- 使用 `ILogger<T>` + 消息模板：`_logger.LogInformation("Order {OrderId} paid, amount={Amount}", order.Id, amount)`；禁止 `$"Order {order.Id}"` 传参（破坏结构化字段与聚合）。
- 级别：Debug 仅开发；Information 记录关键业务状态；Warning 记录可恢复降级/重试；Error 记录需介入的失败；Critical 记录数据损坏/进程级故障。
- 禁止记录密码、Token、Cookie、Authorization 头、完整卡号/证件号；手机号/邮箱掩码或哈希处理；审计日志单独存储，记录"谁、何时、何身份、对何资源、何操作、结果、来源"，保留周期满足合规要求。
- 高频路径避免每次请求大量日志，防止 I/O 与序列化成为瓶颈；统一 `traceId`/`spanId` 贯穿应用与下游。

## 6. 常用官方包基线

| 领域 | 首选 | 备注 |
| --- | --- | --- |
| HTTP 客户端 | `IHttpClientFactory` + `Microsoft.Extensions.Http.Resilience` | `Microsoft.Extensions.Http.Polly` 已弃用 |
| 缓存 | `HybridCache`（.NET 9+）；.NET 8 用 `MemoryCache` + `IDistributedCache` | 统一防击穿与冷却策略 |
| 序列化 | `System.Text.Json` + Source Generator | 新项目默认，避免反射开销 |
| 映射 | 显式手写映射或编译期 source generator | 简单场景不引入重型映射框架 |
| 校验 | `DataAnnotations` / `FluentValidation` | 入口 DTO 强制校验 |

## 7. 自检清单

- [ ] 已确认目标 TFM，新增 API/语法/包版本均在该 TFM 上可用（见 1.5 兼容矩阵）
- [ ] 所有公共输入已校验，nullable 标注无 `!` 滥用
- [ ] DI 生命周期无 Escaped Singleton（Scoped 注入 Singleton）
- [ ] 配置通过 Options 绑定并在启动时校验
- [ ] 异常经统一中间件映射，错误码稳定、文案可变
- [ ] 日志结构化、无插值、无敏感字段
