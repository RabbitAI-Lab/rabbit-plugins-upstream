# 异步编程、并发与 .NET 运行时

基线：同时支持 `net8.0`（C# 12）与 `net10.0`（C# 14）；来源：Microsoft Learn「ASP.NET Core 最佳做法」「异步编程最佳做法」「托管线程」「GC 和性能」「诊断工具链」。涉及版本差异的 API 见 `dotnet-engineering-standards.md` 1.5 兼容矩阵。

## 1. async/await 铁律

1. **不阻塞**：禁止 `.Result`、`.Wait()`、`GetAwaiter().GetResult()`。ASP.NET Core 线程池很小，同步阻塞会直接导致 ThreadPool 饥饿与队列积压；经典死锁来自同步上下文被阻塞等待一个需要回到该上下文的 continuation。
2. **全链路异步**：只要调用链上有一层同步阻塞，异步收益即被抵消。Controller/Endpoint → Application → Repository → EF Core/`HttpClient`/Redis 全链路 `async Task` / `async Task<T>`。
3. **禁止 `async void`**：除 UI 事件处理器外一律错误；异常无法被外层捕获，且会使 HTTP 请求在首个 `await` 处提前完成，随后访问已回收的 `HttpContext` 导致进程崩溃。
4. **禁止 `Task.Run` 伪装异步**：`Task.Run(() => SyncIo())` 不消除同步 I/O，只是把阻塞转移到另一个线程池线程；`await Task.Run(...)` 立即等待更会增加一次调度。对真正 CPU 密集且可并行的工作，才考虑 `Task.Run` 或 `Parallel.ForEachAsync` 并限制并行度。
5. **传递 `CancellationToken`**：每个异步公共方法提供 `CancellationToken cancellationToken = default` 并继续向下游传递；`Task.Delay`、`HttpClient.SendAsync`、`EF Core ToListAsync` 等必须接收它。
6. **配置 `ConfigureAwait(false)`**：类库（非应用顶层）在不需要同步上下文处使用 `ConfigureAwait(false)`，避免上下文捕获开销与潜在死锁；ASP.NET Core 无 `SynchronizationContext`，但类库可能被其他宿主使用。

## 2. 并发原语与线程安全

| 场景 | 推荐 | 避免 |
| --- | --- | --- |
| 互斥短临界区 | `System.Threading.Lock`（仅 .NET 9+）；`net8.0` 用私有 `readonly object` + `lock` | `lock(this)`、`lock(typeof(T))`、锁字符串 |
| 计数器/累加 | `Interlocked.Increment` / `Add` | 非原子 `i++` |
| 并发字典 | `ConcurrentDictionary<TKey,TValue>` | `Dictionary` 并发读写 |
| 生产者-消费者 | `Channel<T>` | 自实现 `Queue<T>` + `Monitor` |
| 读多写少 | `ReaderWriterLockSlim` | 粗粒度 `lock` |
| 限流 | `System.Threading.RateLimiting` | 自实现信号量计数 |
| 异步信号 | `SemaphoreSlim.WaitAsync` | 异步路径中 `Monitor.Wait` |

- 多资源加锁保持一致顺序，避免 AB-BA 死锁；锁内禁止执行 I/O 或外部调用。
- 静态 `Random` 非线程安全：.NET 6+ 用 `Random.Shared`。
- 时间：优先 `TimeProvider`（.NET 8+，便于单测注入）与 `DateTimeOffset.UtcNow`，避免本地时区与 `DateTime.Now` 歧义；跨系统传输用 UTC ISO-8601。
- `BackgroundService.ExecuteAsync` 内必须捕获异常并记录，否则未处理异常会导致整个宿主进程退出；使用 `stoppingToken` 响应优雅停机。

## 3. 线程池与 HttpClient 资源

- 线程池饥饿信号：`dotnet-counters` 中 `dotnet.thread_pool.queue.length` 持续上升、`thread.count` 频繁新增（`Microsoft-Windows-DotNETRuntime/ThreadPoolWorkerThread/Start` 事件）。根因通常是同步阻塞 I/O，而非线程数不足——**先定位阻塞点，再谈扩容**。
- `HttpClient` 必须经 `IHttpClientFactory` 复用（Typed Client 优先），避免 socket 耗尽与 DNS 不刷新；绝不在每次请求 `new HttpClient()` 或 `using var` 包裹。
- 所有外部调用配置超时：`HttpClient.Timeout`（默认 100s，抛 `TaskCanceledException` 且 `InnerException is TimeoutException`）与 `AddStandardResilienceHandler()` 的尝试超时（默认 10s）/总超时（默认 30s，抛 `Polly.Timeout.TimeoutRejectedException`，**不是** `HttpRequestException`）。二者需分别捕获。

## 4. GC、分配与热路径优化

原则：**先测量，再优化**。用 BenchmarkDotNet 做微基准（`Stopwatch` 不可靠），用 `dotnet-trace` / PerfView / Visual Studio Profiler 定位真实瓶颈。

- 减少分配：热路径用 `Span<T>` / `ReadOnlySpan<T>`、`stackalloc`（小缓冲 < 几 KB）、`ArrayPool<T>.Shared`；避免装箱（值类型进 `object` / 非泛型集合）；优先 `struct` / `readonly struct` 表达小而短命的值。
- 字符串：`Span<char>` 解析、`string.Create`；高频拼接用 `StringBuilder`（可池化）。
- 序列化：`System.Text.Json` + Source Generation 避免运行时反射与 AOT 裁剪问题。
- 大对象：> 85 KB 进入 LOH，Gen2/LOH 回收成本高；避免频繁创建大数组/大字符串，采用流式处理（`IAsyncEnumerable<T>`、流式上传下载）。
- GC 模式：常规 Web 服务用 Workstation GC + Server GC（容器默认按 CPU 核数调整）；延迟敏感场景评估 `DOTNET_GCHeapHardLimit` 与容器内存上限匹配，避免 cgroup 误判。高并发批处理可评估 `GCSettings.LatencyMode`。
- 异常成本极高：不要用异常驱动正常业务分支（如用 `TryParse` 替代 `Parse` + `catch`）。
- 容器内存：设置 `DOTNET_GCHeapHardLimitPercent` 或 `COMPlus_GCHeapHardLimit` 与 cgroup limit 对齐，防止 OOMKill；启用 `DOTNET_EnableDiagnostics` 按需保留诊断能力。

## 5. 性能排查决策树

1. **CPU 高**：`dotnet-counters monitor` 确认 → `dotnet-trace collect --providers Microsoft-DotNETCore-SampleProfiler` 或 `perf` 抓取火焰图 → 定位热点方法/正则/序列化/循环分配。
2. **内存持续增长 / OOM**：`dotnet-counters` 观察 `gc.heap.size`、`committed_size` → 两个时间点的 `dotnet-dump collect` → `dotnet-dump analyze` 中 `dumpheap -stat` + `gcroot` 找引用链（常见：静态集合、事件未退订、缓存无过期、CancellationToken 注册表、HttpClient 泄漏）。
3. **ThreadPool 饥饿**：`dotnet-counters` + `dotnet-stack` 打印线程栈 → 找出 `.Result`/`.Wait()`/`Monitor.Wait` 阻塞点。
4. **死锁**：`dotnet-dump collect` → `dotnet-dump analyze` 中 `threads` + `syncblk` 检查锁持有关系。
5. **响应慢但 CPU 低**：大概率在等下游（DB/HTTP/Redis/锁），结合 OpenTelemetry Span 与依赖耗时指标定位。

## 6. 自检清单

- [ ] 请求路径无 `.Result`/`.Wait()`/`GetAwaiter().GetResult()`，无 `async void`
- [ ] `CancellationToken` 从入口贯通到底层 I/O
- [ ] 异步锁使用 `SemaphoreSlim.WaitAsync`，未用 `lock` 包裹 await
- [ ] 无 `new HttpClient()`；外部调用有超时与韧性策略
- [ ] 后台服务异常有兜底捕获与日志，支持优雅停机
