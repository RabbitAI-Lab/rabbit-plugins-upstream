# 客户端架构与 MVVM 工程实践（WPF / MAUI / Avalonia 通用）

适用：WPF（`net8.0-windows` / `net10.0-windows`）、.NET MAUI（`net10.0-*`，兼容提示见下）、Avalonia（`net8.0` / `net10.0`）。
来源：Microsoft Learn「XAML 与 MVVM」「.NET MAUI 架构」「WPF 模式与最佳做法」「依赖注入指南」、CommunityToolkit.Mvvm 文档、Avalonia 文档「MVVM」「Data Binding」、OWASP MASVS。

## 1. 框架选型矩阵（先定平台，再定框架）

| 维度 | WPF | .NET MAUI | Avalonia | WinUI 3 | Blazor Hybrid |
| --- | --- | --- | --- | --- | --- |
| 平台 | 仅 Windows | Android / iOS / Mac Catalyst / Windows | Windows / macOS / Linux / Android / iOS / WebAssembly | 仅 Windows | 宿主同 MAUI / WPF / WinForms |
| 渲染 | DirectX，系统控件 | 各平台原生控件（Handler 映射） | 自绘（Skia），跨平台像素一致 | 原生 WinUI | WebView（Web UI + C# 互操作） |
| 最适合 | 企业 LOB、重表格、存量资产、Windows 深度集成 | 移动优先 + 桌面一体的原生 App | 需 Linux / 信创 / 多形态（桌面+移动）一致体验 | 新 Windows 原生应用（微软对新 Windows 通用应用的推荐） | 已有 Web 前端资产、需复用 |
| 主要代价 | 不支持跨平台；样式体系较旧（.NET 9+ 才有 Fluent 主题） | 平台差异与平台 SDK 依赖重；控件行为各平台不同；版本支持周期短 | 非原生控件，平台集成（IME、无障碍、输入法、系统控件）需额外验证 | 生态与第三方控件较少；仅 Windows | 启动与内存开销、WebView 能力边界、离线性需设计 |
| 版本要点（2026-12） | .NET 8 / 10 均内置；Fluent 主题与 `ThemeMode` 仅 .NET 9+ | MAUI 10（支持至 2027-05-11）/ MAUI 11（至 2028-05-09）；MAUI 8 已于 2025-05-14、MAUI 9 已于 2026-05-12 终止支持 | 11.3.x 支持 `net8.0`；12.x（2026-04 起）要求 .NET 8+，移动端需 .NET 10，编译绑定默认开启 | Windows App SDK 随版本滚动 | 同宿主要求 |

选型要点：
- 需求含 **Linux / 国产信创（麒麟、统信 UOS，ARM/LoongArch）** → Avalonia（或 Avalonia XPF 复用 WPF 二进制）；WPF 与 MAUI 均不在 Linux 官方支持范围。
- 需求含 **Android / iOS 且要原生性能与平台观感** → MAUI（`.NET 10` 基线）；团队需接受多平台 UI 差异测试与平台 SDK 升级节奏。
- 需求**仅 Windows、重表格/图表/第三方控件、大量存量代码** → WPF；新 Windows-only 项目可评估 WinUI 3，但需评估控件生态与团队熟悉度。
- 需求**复用现有 Web 前端** → MAUI `BlazorWebView` / `HybridWebView`（.NET 9+）、WPF 承载 Blazor Hybrid；不要用 WebView 承载全应用却按原生应用验收启动耗时。

## 2. 推荐分层（前后端可共享内核）

```
MyApp.Core            net8.0（无平台 API）   领域模型、DTO、接口抽象、校验、结果类型
MyApp.Client.Core     net8.0（或 -windows 视需要）  ViewModel、导航/对话框抽象、API 客户端、状态
MyApp.Wpf / .Maui / .Avalonia  UI 头（各自 TFM）    View、平台适配、DI 组合根、平台资源
MyApp.Tests           net8.0                 ViewModel 单测、服务单测
```

- **共享内核选 `net8.0`**：`net8.0` 类库可被 `net8.0`、`net10.0` 以及 `net10.0-android/ios/windows` 等平台 TFM 引用，避免为双基线维护两份逻辑；只有需要平台 API 时才放入各 UI 头。
- 依赖方向：View → ViewModel → 应用服务接口 → 基础设施实现；ViewModel 不引用 UI 框架的窗口/页面类型（`Window`、`Page`、`ContentDialog`）。
- MVVM 不是目的：简单页面（纯展示、无状态）可直接绑定模型；复杂交互再引入 ViewModel。禁止"为每个控件写一个 ViewModel"式过度设计。

## 3. MVVM 与 CommunityToolkit.Mvvm

推荐 `CommunityToolkit.Mvvm` 8.x 作为统一 MVVM 基础设施，三框架通用（WPF `net8.0-windows`、MAUI、Avalonia 均可用）。

```csharp
public sealed partial class OrdersViewModel : ObservableObject
{
    private readonly IOrderService _orders;
    private readonly IDialogService _dialogs;
    private readonly ILogger<OrdersViewModel> _logger;

    [ObservableProperty]                       // C# 12（net8.0）：字段写法
    [NotifyCanExecuteChangedFor(nameof(SearchCommand))]
    private string _keyword = string.Empty;

    [ObservableProperty]
    private bool _isBusy;

    [ObservableProperty]
    private ObservableCollection<OrderItem> _items = [];

    [RelayCommand]                             // 生成 SearchCommand；执行期间自动禁用，防重入
    private async Task SearchAsync(CancellationToken ct)
    {
        IsBusy = true;
        try
        {
            var page = await _orders.SearchAsync(Keyword, ct);
            Items = new ObservableCollection<OrderItem>(page.Items); // 整体替换，避免 UI 线程逐项通知
        }
        catch (OperationCanceledException) { /* 页面切换/取消，静默 */ }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Search failed for {Keyword}", Keyword);
            await _dialogs.ShowErrorAsync("查询失败", ex);
        }
        finally { IsBusy = false; }
    }
}
```

要点：
- **C# 版本差异**：`net8.0`（C# 12）用字段式 `[ObservableProperty] private string _name;`；C# 13+（`net10.0` 默认 C# 14）且 CommunityToolkit.Mvvm ≥ 8.4 可用 `partial` 属性写法。不要在 `net8.0` 项目使用 partial 属性语法。
- 生成器只负责通知与命令样板；属性校验用 `ObservableValidator` + `DataAnnotations` 或 FluentValidation。
- 异步命令默认在执行期间不可再次执行（防重入）；确需并发必须显式设置，并在命令内部处理竞态。耗时任务接受 `CancellationToken`。
- 跨组件通信优先 `WeakReferenceMessenger`（默认弱引用，降低泄漏风险）；高性能场景用 `StrongReferenceMessenger` 并自行注销。
- 属性 setter 中不写业务逻辑；派生状态用 `partial void OnXxxChanged` 或只读计算属性 + `[NotifyPropertyChangedFor]`。

## 4. 组合根与依赖注入

- 三框架均可用 `Microsoft.Extensions.DependencyInjection`；桌面端可加 `Microsoft.Extensions.Hosting` 获得配置、日志与生命周期管理。
- 注册规范：`View` 与 `ViewModel` 成对注册；单例（服务、缓存、设置）、瞬态（ViewModel、对话框）；作用于页面的资源随页面释放。
- View 通过构造注入 ViewModel，并在构造函数中 `DataContext = vm`（此处是注入而非 `new`）；设计时数据用各框架的设计时机制（WPF `d:DataContext`、Avalonia `d:DataContext`、MAUI `BindingContext` 设计时回退）。
- 禁止服务定位器（`App.Services.GetRequiredService<T>()` 散落在业务代码）；必须在运行时动态解析时（如导航）集中封装在导航服务内。
- 配置与选项：`IOptions<T>` 绑定 `appsettings.json`；启动时 `ValidateOnStart`；生产配置不得含明文密钥（见 `security-and-compliance.md`）。

## 5. 导航、对话框与生命周期

- ViewModel 只依赖抽象：`INavigationService.NavigateToAsync<TViewModel>(args)`、`IDialogService.ConfirmAsync(...)`；由 UI 头实现（WPF 用 Window/ContentControl 切换、MAUI 用 Shell 路由、Avalonia 用 `IClassicDesktopStyleApplicationLifetime`/`NavigationView`）。
- 参数传递用强类型参数对象，不用字符串字典；页面返回结果通过 `Task<T?>` 或消息。
- 页面生命周期：进入时加载（可取消）、离开时取消未完成请求并释放订阅；WPF/Avalonia 用 `Loaded`/`Unloaded` 或导航事件，MAUI 用 `OnAppearing`/`OnDisappearing` + Shell 生命周期事件。
- 窗口/页面关闭：确认未保存变更；后台任务取消；定时器停止；事件退订；释放非托管资源。异步关闭流程需框架支持的取消事件（WPF `Closing` + `CancelEventArgs`，Avalonia `Closing` 事件，MAUI `OnBackButtonPressed`/Shell 返回）。
- 单实例与激活：桌面应用用命名 `Mutex` 或命名管道实现单实例，二次启动时通过管道把参数转交已运行实例（深链、文件打开）；移动端用 URI 激活/关联启动。

## 6. 线程模型（三框架共同约束）

| 关注点 | 规则 |
| --- | --- |
| UI 线程 | 每个 UI 对象有线程亲和性；创建、属性修改、绑定集合变更都必须在 UI 线程 |
| 后台结果回 UI | WPF `await` 默认回 UI 上下文，或 `Dispatcher.InvokeAsync`；Avalonia `Dispatcher.UIThread.Post/InvokeAsync`；MAUI `MainThread.BeginInvokeOnMainThread` / `InvokeOnMainThreadAsync` |
| 禁止 | UI 线程 `.Result`/`.Wait()`；后台线程同步 `Dispatcher.Invoke`；`CheckForIllegalCrossThreadCalls = false` |
| 库代码 | 不依赖 UI 同步上下文，使用 `ConfigureAwait(false)`；UI 层不得在 `await` 后假设回到 UI 线程（除非未用 `ConfigureAwait(false)`） |
| 集合 | 只读快照在后台构造，回 UI 线程后整体赋值或批量替换；禁止后台线程逐项 `Add` 到绑定集合（WPF 可谨慎使用 `BindingOperations.EnableCollectionSynchronization`，但优先回到 UI 线程） |
| 定时器 | UI 更新用框架 `DispatcherTimer`/`IDispatcherTimer`；后台轮询用 `PeriodicTimer` + 取消令牌，再调度回 UI |
| 事件处理器 | `async void` 仅用于事件处理器，方法体内必须 try/catch 并上报，防止异常终止进程 |

## 7. 状态与数据流

- 单页面状态放 ViewModel；跨页面共享状态放应用级服务（单例），并通过消息或可观察对象通知。
- 复杂状态用不可变 `record` + 单向数据流：事件 → 归约 → 新状态 → 绑定；避免多处可变字段互相触发。
- 列表分页、筛选、排序：服务端分页优先；本地筛选用 `ICollectionView`（WPF）或 ViewModel 投影集合；避免在 UI 线程重复全量排序。
- 乐观更新需有回滚与冲突提示；长任务显示进度、可取消、可恢复。

## 8. 本地存储与离线

| 用途 | 推荐 | 注意 |
| --- | --- | --- |
| 结构化数据 | SQLite：`Microsoft.Data.Sqlite` + Dapper，或 EF Core SQLite | 迁移脚本版本化；升级失败回滚；只读查询 `AsNoTracking`；WAL 模式与并发写 |
| 轻量键值 | JSON 文件 / `Preferences`（MAUI） | 不适合大对象与高频写；`Preferences` 上限与类型受限 |
| 敏感数据 | Windows DPAPI（`ProtectedData`）、macOS/iOS Keychain、Android Keystore、MAUI `SecureStorage`、Avalonia 走各平台实现 | 禁止明文存 Token/密码；Linux 用 libsecret/密钥环需评估目标发行版 |
| 缓存 | 内存 + 磁盘（带 TTL 与大小上限） | 缓存键含用户/租户维度，退出登录必须清理 |

离线优先（Offline-First）：
- 本地库为读取来源，后台同步服务（outbox/inbox）与远端对账；每个待同步操作带客户端生成的幂等键与版本号。
- 冲突策略显式定义：最后写入胜出（LWW）、字段合并、服务端裁决或人工合并；删除用墓碑标记。
- 同步状态可见（已同步/待同步/失败/冲突）；失败有退避与手动重试；网络恢复触发同步（`Connectivity` / `NetworkChange`）。
- 多设备与多用户切换时隔离本地数据；退出登录清理令牌与用户缓存。

## 9. 网络层

- `IHttpClientFactory` + Typed Client + `AddStandardResilienceHandler()`（`Microsoft.Extensions.Http.Resilience` 9.x/10.x 均支持 `net8.0`）；非幂等请求禁重试；总超时、单次超时、退避抖动与熔断按 SLA 配置。
- 认证：短期访问令牌 + 刷新令牌；刷新并发去重（单航班）；401 仅刷新一次；令牌存 OS 凭据库；退出登录撤销服务端会话。
- 序列化：`System.Text.Json` + Source Generator（AOT/裁剪友好）；大响应流式反序列化，避免 UI 线程解析。
- 实时：SignalR 或 WebSocket；断线重连指数退避 + 重连后拉取增量；心跳与网络切换检测。
- 证书：不得为调试方便全局关闭证书校验；企业自签证书通过系统证书库或显式固定策略（谨慎，需更新机制）。

## 10. 打包、签名、更新与诊断

| 平台/框架 | 打包 | 签名 | 更新 |
| --- | --- | --- | --- |
| WPF | MSIX（商店/企业侧载）或 WiX/MSI；`dotnet publish -r win-x64 --self-contained` | 代码签名证书（EV/标准）；MSIX 证书链 | MSIX App Installer / Velopack / 自建更新服务（验签） |
| MAUI | `dotnet publish -f net10.0-android -c Release` 产 AAB/APK；iOS 产 IPA；Windows 产 MSIX；Mac Catalyst 产 pkg | Android keystore；iOS 描述文件与证书；Windows 代码签名 | 应用商店 / App Installer / 自建强制升级 |
| Avalonia | Windows（MSIX/MSI/Velopack）；macOS（`.app` + 签名 + 公证 + dmg）；Linux（deb/rpm/AppImage/tar.gz） | Windows 代码签名；macOS Developer ID + 公证；Linux 包签名 | Velopack / 包仓库 / 自建（验签 + 回滚） |

- 安装与升级必须可回滚；数据库迁移兼容旧版本（先扩后缩）；升级前校验包签名与哈希。
- 诊断：`ILogger` + 文件滚动日志（大小/保留策略，脱敏）；崩溃上报（Sentry 等；App Center 已于 2025-03-31 退役，不要选用）；用户可导出诊断包；遥测需明示与可关闭。
- 启动性能预算：首屏可交互时间与冷启动时间纳入发布门禁；避免启动时同步网络请求与全量数据加载。

## 11. 无障碍、本地化与主题

- 无障碍：交互控件设置名称与描述（WPF `AutomationProperties.Name`；MAUI `SemanticProperties.Description`/`SemanticProperties.Hint`；Avalonia `AutomationProperties.Name`）；保证 Tab 顺序与可见焦点；不以颜色作为唯一信息载体；支持高对比度；自定义控件实现对应 UI Automation Peer。
- 本地化：`.resx` + `ResourceManager` 或框架资源；格式化用 `CultureInfo`；日期/数字/货币不硬编码格式；布局允许文本长度变化（德语/俄语长文案）；RTL 需验证。
- 主题：使用语义化资源键（背景/前景/强调/边框），禁止在 View 中散落十六进制颜色；浅色/深色/高对比度通过主题字典切换；动态换肤用动态资源引用（`DynamicResource`）。
- 高 DPI：WPF 在清单声明 PerMonitorV2；图片提供多倍图或用矢量；避免固定像素尺寸，使用自适应布局与最小窗口尺寸约束。

## 12. UI 性能方法论

1. **量化**：先建立基线（启动时间、首屏渲染、滚动帧率、内存/句柄、绑定错误数），再优化；每次只改一处并复测。
2. **UI 线程**：排查 UI 线程上的同步 IO、大对象反序列化、正则、排序、复杂转换器、逐项集合通知；用各框架诊断器（WPF Perforator/Visual Studio 时间线、Avalonia DevTools、MAUI Profiler / `dotnet-trace`）。
3. **渲染**：减少视觉树深度与布局抖动（固定尺寸约束、避免频繁 `InvalidateMeasure`）；大列表虚拟化；图片按显示尺寸解码并释放流；慎用实时阴影/模糊/动画；离屏元素 `Collapsed`/`IsVisible=false` 而非透明度 0。
4. **分配与 GC**：避免在渲染/滚动期间产生大量短命对象（字符串拼接、装箱、LINQ 链、闭包）；复用集合与缓冲；关注 LOH 与大数组。
5. **异步与并发**：并行请求合并；结果缓存；防抖与节流（搜索输入 250–400 ms）；取消过期请求。

## 13. 测试策略

- **ViewModel 单测**（主体，无 UI 依赖）：用伪实现替换 `INavigationService`/`IDialogService`/API 客户端；覆盖加载、空、错误、取消、重试与竞态；xUnit/NUnit + `NSubstitute`/Moq。异步断言避免 `async void`。
- **库与序列化测试**：Source Generator 序列化、协议兼容性、离线同步冲突用例。
- **UI 测试**（少量关键路径）：WPF 用 FlaUI/WinAppDriver 或 xUnit STA（`Xunit.StaFact` 的 `[StaFact]`）；Avalonia 用 `Avalonia.Headless` + `Avalonia.Headless.XUnit` 无头运行；MAUI 用 Appium/平台 UI 测试。
- **人工/设备矩阵**：不同 DPI、缩放、主题、系统语言、平台版本、低端机；信创环境需在目标发行版与架构实测。
- CI：UI 头按平台分别构建（WPF/Avalonia 可 Linux 构建部分，WPF 必须 Windows；MAUI iOS 需 macOS）；发布前跑 UI 冒烟与安装升级测试。
