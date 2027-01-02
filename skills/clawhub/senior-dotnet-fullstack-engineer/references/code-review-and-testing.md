# 代码审查与测试体系

## 1. 审查流程

1. **红线快检**：运行 `python scripts/csharp_redline_audit.py <path>`（自动识别 backend / WPF / MAUI / Avalonia 与 TFM，可用 `--stack`、`--tfm` 覆盖），处理阻断项；对照 `dotnet-engineering-standards.md` 1.5 / 1.6 兼容矩阵核查新增 API、C# 语法、UI 框架特性与包版本是否匹配。
2. **正确性审查**：并发与异步、事务边界、异常路径、幂等与重试、资源释放、授权校验。
3. **可维护性审查**：分层职责、DTO 边界、DI 生命周期、命名与复杂度、配置外置。
4. **性能与容量审查**：热路径分配、N+1、SQL 执行计划、缓存策略、超时与限流。
5. **验证审查**：单测/集成测试覆盖、CI 门禁、灰度与回滚方案。
6. **客户端专项**（UI 项目追加）：UI 线程归属与取消、绑定错误与编译绑定、事件/订阅/句柄泄漏、虚拟化与图片解码、生命周期释放、无障碍与本地化、打包与签名配置。

审查顺序按「阻断 / 严重 / 一般 / 建议」分级；区分存量问题与本次引入问题，避免逐条刷屏；涉及公共契约、并发、事务或资金逻辑时提升等级。

## 2. 审查报告模板

```markdown
## 审查结论：通过 / 有条件通过 / 阻断
范围：<分支 / 提交 / 文件列表>    基线：<TFM / 框架版本>

### 阻断（必须修复后合并）
1. [文件:行号] 问题：<描述>
   - 依据：<微软官方指南 / 团队规约 / 事故教训>
   - 风险：<具体失效模式>
   - 正例：```csharp ... ```

### 严重（原则上合并前修复）
### 一般（可排期）
### 建议（可选优化）

### 验证记录
- dotnet build / dotnet test 结果
- 建议补充的测试用例与压测/灰度验证项
```

## 3. 高频缺陷清单（C# 特有）

- `.Result` / `.Wait()` / `GetAwaiter().GetResult()`、fire-and-forget 未观察的 `Task`、`async void`
- 未传递 `CancellationToken`；`catch (OperationCanceledException)` 未区分取消与超时
- `new HttpClient()`、`ConnectionMultiplexer.Connect()` 每请求创建
- DI Captured Dependency：Singleton 注入 Scoped；Scoped 服务注入 Singleton 后跨请求复用
- `IHttpContextAccessor.HttpContext` 在构造函数缓存；请求结束后访问 `HttpContext`
- EF Core 无 `AsNoTracking`、N+1、客户端评估、实体外泄、无界 `.ToListAsync()`
- 字符串插值写日志（`LogInformation($"...")`）或拼接 SQL
- `BackgroundService` 未捕获异常导致宿主退出；`lock` 内 `await`（编译错误但常见于误改）
- `DateTime.Now` 用于跨时区业务；`decimal` 与 `double` 混用导致精度丢失
- 重试非幂等 POST；未捕获 `TimeoutRejectedException`（不继承 `HttpRequestException`）
- **跨版本不兼容**：`net8.0` 项目中使用 `System.Threading.Lock`、`HybridCache`、`Guid.CreateVersion7()`、C# 13/14 语法或 EF Core 10 特性；`net10.0` 项目仍引用过时的 `Microsoft.Extensions.Http.Polly`；WPF 项目开启 `PublishAot`/`PublishTrimmed`；`net8.0-windows` 使用 `ThemeMode`/Fluent 主题
- **客户端/UI 特有**：`Control.CheckForIllegalCrossThreadCalls = false`；code-behind `DataContext = new XxxViewModel()`；后台线程改 `ObservableCollection`；同步 `Dispatcher.Invoke` 造成互等死锁；`async void` 非事件处理器（事件处理器内未 try/catch）；`MessageBox.Show` 出现在 ViewModel/服务层；`{Binding}` 未声明 `x:DataType`（MAUI/Avalonia 退化为反射绑定，AOT 下失效）；Avalonia 写 `Visibility="Hidden"`；`ObservableCollection` 批量填充引发 N 次布局；`ScrollViewer` 包裹 `ItemsControl`/`ListBox` 破坏虚拟化；`BitmapImage`/`Bitmap` 流未释放或未按显示尺寸解码；事件、定时器、`HwndSource`、Handler 未在关闭时解除（内存/句柄泄漏）；明文令牌存配置文件/`Preferences`；MAUI `MessagingCenter`（已弃用）

## 4. 测试金字塔

| 层级 | 工具 | 覆盖目标 |
| --- | --- | --- |
| 单元测试 | xUnit / NUnit + FluentAssertions + NSubstitute | 领域规则、纯函数、状态机、Validator、映射、边界与异常分支 |
| 集成测试 | `Microsoft.AspNetCore.Mvc.Testing` + `WebApplicationFactory<Program>` + Testcontainers | 请求管线、DI 装配、EF Core 查询与事务、认证授权、Redis/MQ |
| 合同测试 | Pact / 消费者驱动契约 | 服务间 HTTP 与事件 Schema 兼容性 |
| 端到端 | Playwright for .NET | 关键用户流程 |
| 客户端 ViewModel | xUnit + NSubstitute（`net8.0` 类库，无 UI 依赖） | 状态流转、命令可用性、取消、错误态、导航参数 |
| 客户端 UI | WPF：`Xunit.StaFact` `[StaFact]` + FlaUI；Avalonia：`Avalonia.Headless` + `Avalonia.Headless.XUnit`（输入模拟、`RenderTargetBitmap` 快照）；MAUI：Appium / 设备测试 + Release 裁剪包冒烟 | 绑定正确性、UI 线程调度、关键交互、视觉回归 |

- **客户端可测化前提**：ViewModel/应用服务放在无 UI 依赖的 `net8.0` 类库，导航/对话框/存储/网络/时间全部经接口注入；否则 UI 测试无法覆盖业务逻辑。
- WPF/Avalonia 的绑定与资源错误多为运行时静默失败：测试与本地调试需把绑定错误输出视为失败（WPF `PresentationTraceSources.DataBindingSource` 设为 Warning；Avalonia 开启编译绑定并断言无 `BindingError` 日志）。
- 多平台项目 CI 需编译**全部 TFM**（Release），XAML 编译绑定警告（`XC0022`/`XC0023`）设为错误；裁剪/AOT 只在 Release 暴露问题，发布前必须对 Release 包做全路径冒烟。
- 平台差异与设备矩阵（低端机、大字体、深色、DPI 缩放、弱网/断网、权限拒绝）列入发布前人工检查单，不能只靠单测覆盖。

- **数据库测试优先真实引擎**（SQLite in-memory 或 Testcontainers 的 SQL Server/PostgreSQL），避免仅依赖 EF Core InMemory Provider——它不执行真实 SQL 约束与事务语义。
- 时间/随机/外部依赖通过 `TimeProvider`、`Random` 抽象与测试替身注入，禁止在测试中 `Thread.Sleep`；异步等待使用明确超时。
- 关键用例附加：并发冲突测试（乐观锁版本号）、幂等性重复提交测试、超时与降级测试、权限越权测试。

## 5. CI 质量门禁建议

```yaml
# 关键步骤（示意）
- dotnet restore --locked-mode
- dotnet build --no-restore -c Release /warnaserror
- dotnet test --no-build -c Release --collect:"XPlat Code Coverage"
- dotnet format --verify-no-changes
- dotnet list package --vulnerable --include-transitive
- python scripts/csharp_redline_audit.py src/
```

- 门禁阈值按团队基线设定并逐步收紧（例如核心域行覆盖率 ≥ 70%，不把覆盖率当唯一质量指标）。
- 合并策略：PR 至少 1 人审查 + CI 全绿；主分支保护；发布使用语义化版本与变更日志。
