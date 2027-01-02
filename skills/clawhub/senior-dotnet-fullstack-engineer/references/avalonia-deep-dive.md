# Avalonia 深度参考（11.3.x / 12.x，.NET 8 与 .NET 10）

基线：Avalonia 11.3.x（兼容 `net8.0`，桌面成熟）与 Avalonia 12.x（2026 年起，要求 .NET 8+，移动端目标需 .NET 10；编译绑定默认开启）。来源：Avalonia 官方文档（docs.avaloniaui.net）、Avalonia GitHub 发布说明与迁移指南、CommunityToolkit.Mvvm 文档。

> 版本相关结论以所用 Avalonia 版本的实际模板与发布说明为准：本文标注"11.x"/"12.x"的条目在升级前需实测。

## 1. 选型定位

| 维度 | Avalonia 的优势 | 局限与应对 |
| --- | --- | --- |
| 跨平台桌面 | Windows / Linux（X11，Wayland 随版本演进）/ macOS 同一套代码 | Linux 需实测发行版、X11/XWayland、字体与图形驱动；信创环境按 §10 处理 |
| 从 WPF 迁移 | XAML、绑定、样式、MVVM 概念高度相似，迁移成本低于重写 | 样式体系（`ControlTheme`）、触发器、转换器与 `RelativeSource` 写法有差异，见 §9 |
| 移动端 | 11.x 起支持 Android/iOS（`Avalonia.Android`/`Avalonia.iOS`），适合复用桌面代码 | 移动控件生态远弱于 MAUI；移动端商业项目优先评估 MAUI |
| 商业控件 | 生态成长中（Avalonia UI 官方商业组件、社区控件） | 复杂 DataGrid/图表需评估自研成本或商业授权 |
| 渲染 | Skia 自绘，渲染一致性高，可无头渲染做快照测试 | 字体与平台原生控件外观差异；原生控件嵌入用 `NativeControlHost` |

## 2. 项目结构与启动

```csharp
// Program.cs
public static class Program
{
    [STAThread]
    public static void Main(string[] args) => BuildAvaloniaApp().StartWithClassicDesktopLifetime(args);

    public static AppBuilder BuildAvaloniaApp()
        => AppBuilder.Configure<App>()
            .UsePlatformDetect()
            .WithInterFont()
            .LogToTrace();
}
```

```xml
<!-- App.axaml -->
<Application xmlns="https://github.com/avaloniaui"
             xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
             x:Class="MyApp.App"
             RequestedThemeVariant="Default">
  <Application.Styles>
    <FluentTheme />
  </Application.Styles>
</Application>
```

```csharp
// App.axaml.cs
public partial class App : Application
{
    public override void Initialize() => AvaloniaXamlLoader.Load(this);

    public override void OnFrameworkInitializationCompleted()
    {
        if (ApplicationLifetime is IClassicDesktopStyleApplicationLifetime desktop)
        {
            desktop.ShutdownMode = ShutdownMode.OnMainWindowClose;
            var services = new ServiceCollection();
            services.AddSingleton<INavigationService, NavigationService>();
            services.AddSingleton<MainWindowViewModel>();
            services.AddSingleton<MainWindow>();
            var provider = services.BuildServiceProvider();
            desktop.MainWindow = provider.GetRequiredService<MainWindow>();
        }
        else if (ApplicationLifetime is ISingleViewApplicationLifetime singleView)
        {
            singleView.MainView = new MainView { DataContext = new MainViewModel() };
        }
        base.OnFrameworkInitializationCompleted();
    }
}
```

- 目标框架：桌面 `net8.0`（同时可被 .NET 10 宿主引用）或 `net10.0`；移动 `net10.0-android`/`net10.0-ios`；浏览器 `net8.0-browser`（WASM，体积与 AOT 需评估）。**纯共享类库与 ViewModel 放 `net8.0`**，UI 项目按平台设置 TFM。
- 包：`Avalonia`、`Avalonia.Desktop`、`Avalonia.Themes.Fluent`、`Avalonia.Fonts.Inter`、`Avalonia.Diagnostics`（仅 Debug）、`Avalonia.Controls.DataGrid`（按需）、`CommunityToolkit.Mvvm`。
- `AvaloniaUseCompiledBindingsByDefault`：11.x 需在 csproj 显式开启（`<AvaloniaUseCompiledBindingsByDefault>true</AvaloniaUseCompiledBindingsByDefault>`），12.x 默认开启；**新项目一律开启**，配合 `x:DataType` 与 `x:CompileBindings="True"`。
- 资源：`<AvaloniaResource Include="Assets\**" />`，URI `avares://MyApp/Assets/logo.png`；`Assets` 与 `EmbeddedResource` 区分（后者用于非 XAML 资源）。
- 设计时：`Design.IsDesignMode` 守卫，避免设计器执行真实 DI/网络；`d:DataContext` 提供设计数据。

## 3. 属性系统：StyledProperty vs DirectProperty

- `StyledProperty<T>`：参与样式、动画、继承、主题，注册 `AvaloniaProperty.Register<TOwner, T>(defaultValue: ..., inherits: ..., defaultBindingMode: BindingMode.TwoWay, validate: ...)`；用于自定义控件的可样式化属性。
- `DirectProperty<TOwner, T>`：每实例普通 CLR 字段，无样式与动画开销，**用于 ViewModel/非视觉对象或高频属性**，注册 `AvaloniaProperty.RegisterDirect<TOwner, T>(nameof(Foo), o => o.Foo, (o, v) => o.Foo = v)`；`DirectProperty` 不能在样式里 `Setter`。
- 变更副作用：`AffectsRender<TOwner>(FooProperty)`、`AffectsMeasure<TOwner>(FooProperty)`、`AffectsArrange<TOwner>(...)` 注册静态构造；或重写 `OnPropertyChanged(AvaloniaPropertyChangedEventArgs change)` 做精细处理（注意 base 调用与重入）。
- 附加属性：`AvaloniaProperty.RegisterAttached<TOwner, THost, T>("Name", ...)` + `GetName/SetName`；行为类附加属性在 `OnChanged` 中订阅/解绑，防止泄漏。
- 只读：`RegisterDirect` 仅 getter + `SetAndRaise` 的私有 setter；不要暴露可写属性。
- `SetCurrentValue`：在保留绑定的前提下改值（对应 WPF 同名 API）；`SetValue` 会覆盖绑定。
- 优先级：动画 > 本地值 > 样式 Setter（后定义者优先/按优先级）> 主题（`ControlTheme`）> 继承值 > 默认值；`Style` 选择器特异性按定义顺序与选择器条件决定，避免依赖隐式顺序，显式分优先级。
- 属性变更通知：`INotifyPropertyChanged` 与 Avalonia 属性系统并存——ViewModel 用 `[ObservableProperty]`；控件用 `AvaloniaProperty`；`GetObservable(FooProperty)`/`WhenAnyValue` 做响应式组合（`Avalonia.ReactiveUI` 可选）。

## 4. 样式、ControlTheme 与主题

- **`Style`**：按选择器匹配任意控件并设值，支持伪类：
  ```xml
  <Style Selector="Button.primary">
    <Setter Property="Background" Value="{DynamicResource PrimaryBrush}" />
  </Style>
  <Style Selector="Button.primary:pointerover /template/ ContentPresenter#PART_ContentPresenter">
    <Setter Property="Background" Value="{DynamicResource PrimaryHoverBrush}" />
  </Style>
  ```
  选择器语法：`Button`, `Button.primary`, `:pointerover`, `:pressed`, `:focus`, `:disabled`, `:checked`, `:selected`, `:pointerover` 之外的 `:nth-child(2n)`, `:not(...)`, `:is(...)`, 子选择 `>`, 后代（空格）, 模板内 `/template/ Name`。
- **`ControlTheme`**：为 lookless 自定义控件提供"默认外观"（等价于 WPF 的默认 Style + ControlTemplate），通过 `x:Key="{x:Type local:MyControl}"` 或控件 `Theme="{StaticResource MyControlTheme}"` 指定；**自定义控件必须提供 ControlTheme**，否则无模板、不渲染。
  ```xml
  <ControlTheme x:Key="{x:Type local:Badge}" TargetType="local:Badge">
    <Setter Property="Template">
      <ControlTemplate>
        <Border Background="{TemplateBinding Background}" CornerRadius="4" Padding="8,2">
          <TextBlock Text="{TemplateBinding Text}" />
        </Border>
      </ControlTemplate>
    </Setter>
  </ControlTheme>
  ```
- `TemplateBinding` 仅单向；双向或带转换用 `{Binding $parent[local:Badge].Text, Mode=TwoWay}` 或 `{Binding RelativeSource={RelativeSource TemplatedParent}}`（11.x 支持 `TemplatedParent`）。
- 主题：`ThemeVariant`（`Light`/`Dark`/`Default`）；`Application.RequestedThemeVariant`；`ThemeVariantScope` 局部切换；主题字典：
  ```xml
  <ResourceDictionary.ThemeDictionaries>
    <ResourceDictionary x:Key="Light"> <SolidColorBrush x:Key="CardBrush" Color="#FFFFFF" /> </ResourceDictionary>
    <ResourceDictionary x:Key="Dark">  <SolidColorBrush x:Key="CardBrush" Color="#1F1F1F" /> </ResourceDictionary>
  </ResourceDictionary.ThemeDictionaries>
  ```
  用 `{DynamicResource CardBrush}` 才会随主题切换刷新（`StaticResource` 不会）；自定义 Fluent 调色板用 `FluentTheme` 的 `PaletteResources`（`Accent`、`BaseGray*` 等）在 `App.axaml` 定义。
- `FluentTheme` 的 `DensityStyle`（`Compact`/`Normal`）影响控件密度；不要用局部样式覆盖整个 Fluent 主题，优先改调色板资源。
- **没有 WPF 的 `DataTrigger`/`Trigger`**：用选择器伪类（控件状态）、`{Binding ...}` + `Converters`/`IsVisible`、或 `Style` 搭配 `Classes.xxx` 绑定（`Classes.active="{Binding IsActive}"`，配合 `Style Selector="Button.active"`）——这是 Avalonia 推荐的状态样式方式，比转换器更清晰。
- `Transitions`：`<Transitions>` 做属性动画（`BrushTransition`、`DoubleTransition`、`TransformOperationsTransition`），替代 WPF `EventTrigger`/`Storyboard` 的常见场景；复杂动画用 `Animation`/`KeyFrame`。
- 资源查找：控件 → 逻辑父链 → 应用资源 → 主题；`MergedDictionaries` 顺序决定覆盖；`DynamicResource` 查找成本高于 `StaticResource`，高频路径用静态+主题字典（`ThemeDictionaries` 的键在主题切换时由主题变体重解析，`DynamicResource` 仍推荐用于主题色）。

## 5. 布局与渲染

- 布局：`Grid`（`RowDefinitions="Auto,*"`、`ColumnDefinitions="2*,1*"` 简写）、`StackPanel`、`DockPanel`、`WrapPanel`、`Canvas`、`UniformGrid`、`RelativePanel`、`Panel`；`MeasureOverride`/`ArrangeOverride` 返回 `Size`；`Measure` 结果缓存依赖 `AffectsMeasure`，自定义控件改尺寸需声明。
- 布局取舍：与 WPF 相同，`StackPanel` 在无限约束方向（如放入 `ScrollViewer`）不做虚拟化；列表项模板用 `Grid`；避免多重嵌套与宽度绑定循环（父宽取决于子宽、子宽又绑定父宽 → 布局循环警告 "Layout cycle detected"）。
- 虚拟化：`ListBox`/`ItemsControl` 默认 `VirtualizingStackPanel`（`ItemsPanel`）在受限高度下虚拟化，`ScrollViewer` 作为外层时需使用 `ListBox` 自带滚动；大数据集用 `ItemsRepeater`（`Avalonia.Controls.ItemsRepeater`，更接近 WinUI 的回收模型，需配合 `ScrollViewer`/`ItemsRepeaterScrollHost`）；`ItemsControl` 默认 `StackPanel` **不虚拟化**，必须显式设 `ItemsPanel`。
- 渲染：Skia；`RenderOptions.BitmapInterpolationMode`（缩略图 `LowQuality`）、`BitmapBlendingMode`、`EdgeMode`；自定义绘制继承 `Control` 重写 `Render(DrawingContext)`，用 `InvalidateVisual()`（结合 `AffectsRender`）；`DrawingContext` 中 `PushOpacity`/`PushClip`/`PushTransform` 需成对释放。
- 位图：`Bitmap` 构造或 `new Bitmap(stream)`；降采样用 `Bitmap.DecodeToWidth(stream, width)`（`Avalonia.Media.Imaging`）控制解码尺寸；`RenderTargetBitmap` 用于离屏快照（无头测试截图）；`WriteableBitmap` 用于高频像素更新（锁区域写入）。
- 组合渲染：11.x 引入 Composition 渲染器（`UseComposition` 相关选项），12.x 成为主线；自定义可视层可用 `CompositionCustomVisualHandler`（低延迟动画/游戏化 UI），常规界面不需要。
- 文本：`TextBlock`（`TextWrapping`、`TextTrimming`、`MaxLines`）、`SelectableTextBlock`（可选中，成本高于 `TextBlock`）；字体 `FontFamily` + 内嵌字体（`AvaloniaResource` + `Fonts` 注册），`FontManagerOptions` 配置默认字体与回退；中文/CJK 必须显式提供字体回退链，否则 Linux 与精简 Windows 镜像出现方块字。

## 6. 线程与 Dispatcher

- `Dispatcher.UIThread`：`CheckAccess()`、`Post(Action, DispatcherPriority)`、`InvokeAsync(Func<Task>)`；`DispatcherPriority`：`Send` > `Normal` > `Loaded` > `Input` > `Render` > `Background` > `ContextIdle` > `ApplicationIdle` > `SystemIdle`（数值以版本为准，用枚举名而非数字）。
- `DispatcherFrame`/嵌套消息循环同 WPF，禁止用于等待异步结果；用 `async/await`。
- `await` 在 UI 线程发起默认回到 UI（Avalonia 安装 `AvaloniaSynchronizationContext`）；后台线程 `ConfigureAwait(false)`，回 UI 显式 `Dispatcher.UIThread.InvokeAsync`。
- 集合：`ObservableCollection<T>` 需在 UI 线程修改；`AvaloniaList<T>` 支持 `AddRange` 与 `Reset` 通知，批量操作更高效，且 `AvaloniaList` 在绑定与 `ItemsControl` 中被优先支持；后台批量填充先在后台生成 `List<T>`，再在 UI 线程 `Reset`/替换。
- 定时器：`DispatcherTimer`（`Dispatcher.UIThread` 上运行，页面关闭 `Stop` 并解绑 `Tick`）；`Avalonia.Threading.DispatcherTimer.Run` 静态方法创建一次性周期任务；`System.Threading.Timer` 回调在后台线程。
- 线程安全：Avalonia 控件只能在其所属 UI 线程访问（`VerifyAccess`），跨线程访问抛 `InvalidOperationException`/`CallerMustBeOnUiThreadException`（不同版本类型不同）；非 UI 的 `AvaloniaObject` 也应在创建线程使用，跨线程共享需 `Dispatcher.UIThread` 调度或不可变数据传递。

## 7. 窗口、对话框与平台互操作

- 窗口：`Window`（`Show`/`ShowDialog<TResult>`、`WindowState`、`CanResize`、`SizeToContent`、`MinWidth/MaxWidth`、`Position` 用 `WindowStartupLocation`）；`Closing` 可取消（`e.Cancel = true`），`Closed` 做清理；`WindowIcon`。
- 自定义标题栏/扩展客户区：`ExtendClientAreaToDecorationsHint="True"`、`ExtendClientAreaChromeHints`、`ExtendClientAreaTitleBarHeightHint`；`TransparencyLevelHint`（Windows 11 的 `Mica`/`AcrylicBlur`，失败时自动降级，用 `ActualTransparencyLevel` 判断）；`SystemDecorations="None"` 自绘标题栏需实现拖动（`BeginMoveDrag()`）、最大化/还原、双击、系统菜单与无障碍。
- 多显示器/DPI：`Screens.Primary/All`、`Screen.Scaling`、`Screen.Bounds`；`TopLevel.RenderScaling`；按 DPI 缩放的自绘控件用 `ILayoutRoot.RenderScaling`/`VisualRoot.RenderScaling`；跨屏移动时监听 `ScalingChanged`。
- 对话框：`ShowDialog< TResult>(owner)` 返回 `Task<TResult>`；页面级"对话框"优先用 `ContentDialog` 风格的自绘覆盖层（`Panel` + 遮罩）而非新窗口，移动端尤其必须；Avalonia 无内置 `MessageBox`，使用 `Window.ShowDialog` 或社区 `MessageBox.Avalonia`（注意样式统一与无障碍）。
- 文件：`TopLevel.GetTopLevel(control).StorageProvider`（`OpenFilePickerAsync`、`SaveFilePickerAsync`、`OpenFolderPickerAsync`，`FilePickerFileType` 过滤），封装为 `IFileService` 供 ViewModel 调用；沙箱（macOS App Sandbox）需 entitlements 与 security-scoped bookmarks。
- 剪贴板：`TopLevel.Clipboard.SetTextAsync/GetTextAsync`（平台可能限制格式）；敏感数据不写剪贴板或设自定义格式。
- 原生互操作：`NativeControlHost`（嵌入 HWND/NSView/X11 窗口，创建 `CreateNativeControlCore` 返回 `IPlatformHandle`），注意 airspace 与输入焦点；`Win32Properties.AddWndProcHook` 处理原生消息；`Avalonia.Win32` 的 `Win32PlatformOptions`（渲染模式 `Win32RenderingMode.Angle/D3D11/Software`，驱动异常时回退）、`X11PlatformOptions`（`UseDBus`、`UseIBus` 输入法）。输入法（IME）是 Linux/信创高风险区，必须用中文输入法实测。
- 全局异常：`AppDomain.CurrentDomain.UnhandledException`、`TaskScheduler.UnobservedTaskException`、`Dispatcher.UIThread.UnhandledException`（`e.Handled = true` 仅限可恢复）；崩溃日志写 `%LocalAppData%`/`~/.local/share`（遵循 XDG）。

## 8. UI 性能

- 帧预算 16.7 ms（60 Hz）；用 `TopLevel` 的 `RequestAnimationFrame` 或 `DispatcherTimer` 采样测帧间隔；DevTools（Debug 下 F12 / `this.AttachDevTools()`）看可视化树与布局耗时，`VisualTreeDebug` 视图。
- 启动：`App.OnFrameworkInitializationCompleted` 不阻塞——窗口先显示骨架，数据异步加载；避免启动期同步 IO/反射扫描/大资源字典；`PublishReadyToRun=true`；NativeAOT（见 §10）可显著缩短冷启动但限制反射绑定。
- 绑定：全量编译绑定（`x:DataType` + `x:CompileBindings`），消除反射路径；`{Binding}` 未指定 `x:DataType` 会退化为反射绑定，在 AOT 下直接失效。
- 列表：虚拟化 + 固定项高（`ItemSizingStrategy` 类似概念在 `ItemsRepeater` 中为固定尺寸布局）+ 简洁模板 + 图片降采样；避免在模板中使用 `{DynamicResource}` 大量查找与转换器重计算；用 `AvaloniaList.AddRange` 批量更新。
- 视觉：减少 `BoxShadow`/`BlurEffect`/大面积半透明（Skia 软件渲染或低端 GPU 上成本高）；动画用 `Transitions`/`Composition` 而非每帧改布局属性；避免频繁 `InvalidateMeasure`。
- 内存：`Bitmap` 显式 `Dispose`（实现 `IDisposable`），列表滚动复用图片；绑定到长生命周期单例的 ViewModel 在关闭时 `DataContext = null` 断开视觉树引用；`AvaloniaObject` 事件订阅成对解除。

## 9. WPF → Avalonia 迁移对照

| WPF | Avalonia | 说明 |
| --- | --- | --- |
| `DependencyProperty.Register` | `AvaloniaProperty.Register`（`StyledProperty<T>`） | 默认值、`AffectsRender` 写法不同；高频/VM 属性用 `DirectProperty` |
| `Style` + `ControlTemplate` 默认样式 | `Style`（选择器）+ `ControlTheme` | 自定义控件必须提供 `ControlTheme` |
| `Trigger`/`DataTrigger`/`MultiDataTrigger` | 伪类选择器、`Classes.xxx` 绑定、转换器、`Transitions` | 无声明式数据触发器，改由状态类与绑定表达 |
| `RelativeSource TemplatedParent/AncestorType` | `$parent[Type]`、`TemplatedParent`、`$self` | 编译绑定下 `$parent` 需类型匹配 |
| `Binding` 字符串路径 | `CompiledBinding` / `x:DataType` | 12.x 默认开启；迁移后绑定错误改为编译期错误 |
| `Visibility.Hidden/Collapsed` | `IsVisible`（无 Hidden） | 需占位时用 `Opacity="0"` |
| `MessageBox` | 无内置 | 自建对话框窗口/覆盖层或社区包 |
| `INotifyDataErrorInfo` + `ValidationRules` | `INotifyDataErrorInfo` + `DataValidationErrors`（`INotifyDataErrorInfo` 插件、`DataAnnotations` 插件） | `IDataErrorInfo` 不支持；`Validation.ErrorTemplate` → `DataValidationErrors.ErrorTemplate` |
| `Freezable`/`Freeze()` | 无对应机制 | `Brushes`/`Pen` 不可变或用 `ImmutableSolidColorBrush` |
| `Dispatcher.InvokeAsync` | `Dispatcher.UIThread.Post/InvokeAsync` | 优先级枚举不同 |
| `VisualTreeHelper` | `GetVisualParent()`/`GetVisualChildren()`/`GetLogicalParent()` 扩展 | 命名空间 `Avalonia.VisualTree`/`Avalonia.LogicalTree` |
| `BitmapImage` | `Bitmap`（`DecodeToWidth`） | `Image.Source` 类型 `IImage` |
| `Grid` 行列定义 | `RowDefinitions="Auto,*"` 字符串简写 | 也支持完整写法 |
| `ResourceDictionary` + `pack://` | `ResourceDictionary` + `avares://` | `MergedDictionaries` 同 |
| `x:Name` + code-behind | 同（源生成字段） | `InitializeComponent()` 生成 |
| `InputBindings`/`RoutedCommands` | `KeyBindings`、`ICommand` 绑定、`HotKey`/`MenuItem.InputGesture` | `RoutedCommand` 体系不同 |
| `IValueConverter` | `IValueConverter`（同步）/`IMultiValueConverter` | 签名参数类型不同（`object? value, Type targetType, object? parameter, CultureInfo culture`） |
| `DataTemplateSelector` | `IDataTemplate`/`DataTemplates` + `ViewLocator` | `DataTemplate.Match` 判断 |
| `System.Windows.Threading.DispatcherTimer` | `DispatcherTimer`（`Avalonia.Threading`） | 需 UI 线程创建 |
| `HwndSource`/`HwndHost` | `NativeControlHost`、`Win32Properties` | 平台特定代码用 `#if WINDOWS` |
| 打包 | `dotnet publish` 自包含/单文件/AOT + 第三方打包（deb/rpm/AppImage/MSIX 安装器） | 无 ClickOnce |

迁移步骤：先替换项目结构与包引用 → 用编译绑定开启后批量修 `{Binding}` 为 `x:DataType` 作用域 → 重写样式为 `Style`/`ControlTheme` → 处理无对应 API（`MessageBox`、`Freezable`、触发器）→ 平台差异（字体、标题栏、文件选择）→ 视觉回归（截图像素对比）与性能对比。

## 10. 信创 / Linux 适配（Avalonia 的核心场景）

- 目标平台：麒麟（Kylin V10 系列）、统信 UOS、openEuler 等，桌面会话多为 X11（部分版本 Wayland + XWayland）；架构 `x64`、`arm64`（鲲鹏/飞腾）、`loongarch64`（龙芯）。
- .NET 运行时获取：x64/arm64 用 Microsoft 官方 Linux 运行时或自包含发布（`dotnet publish -r linux-x64 --self-contained true`）；`loongarch64` 需确认发行版仓库/龙芯提供的 .NET 运行时与 SDK（版本可能滞后于 8/10），**先确认运行时版本再定 TFM**，否则只能停留在可用的 LTS。
- 原生依赖：SkiaSharp 需对应 RID 的原生库（`SkiaSharp.NativeAssets.Linux`，含 `libSkiaSharp.so`）与系统库 `fontconfig`、`libfreetype`、`libharfbuzz`、`libX11`、`libICE`/`libSM`、`libEGL`/`libGL`（软渲染场景）等；精简镜像易缺 `libfontconfig1`，启动报 `DllNotFoundException`/`TypeInitializationException` 时用 `ldd` 检查 `libSkiaSharp.so` 依赖。
- 字体（最高频问题）：系统无中文字体 → 方块字。解决：随包内嵌 Noto Sans CJK/思源黑体子集（注意字号 OTF 体积），配置 `FontManagerOptions` 的 `DefaultFamilyName` 与 `FontFallback` 链；或检测系统缺失时降级使用内嵌字体。不要假设 `WenQuanYi`/`Noto` 一定存在。
- 输入法：fcitx/ibus 在 X11 下的 IME 支持需实测（`X11PlatformOptions` 的输入法相关开关、`Avalonia.X11` 版本差异）；Wayland 下 IME 与窗口装饰支持随版本变化，需在目标桌面环境实测；国产输入法（搜狗、麒麟输入法）逐个验证候选窗定位。
- 窗口管理：无窗口管理器/多屏/缩放（1.25/1.5）场景；`SystemDecorations` 自绘标题栏在部分 WM 下最大化行为异常；`ExtendClientArea` 在 Linux 上通常不生效（按平台判断）。
- 渲染后端：`X11PlatformOptions.RenderingMode` 优先 `Glx`/`Egl`，GPU 驱动缺失或虚拟机场景回退 `Software`（`UseCompositor` 相关选项按版本）；虚拟机/远程桌面（VNC/SPICE）下验证透明度与阴影性能。
- 打包分发：自包含目录 + `.desktop` 启动器 + 图标（hicolor 尺寸齐全）；deb/rpm 用 `dotnet-deb`/`dotnet rpm` 或 `nfpm`；Portable tar.gz 适合内网；国产化项目常有"免安装绿色包 + 升级脚本"要求（校验和、回滚目录保留上一版本）。
- 外部依赖：打印机（CUPS）、扫码枪/串口（`System.IO.Ports`，注意 `libicu`）、读卡器（PC/SC `libpcsclite`）；国产数据库/中间件客户端（达梦、人大金仓、东方通、宝兰德）确认 .NET 驱动与许可。
- 验收清单：目标机型与系统实测（不能只在 Ubuntu 上验证）、中文字体与输入法、缩放 100%/125%/150%、双屏、休眠唤醒、长时间运行内存、安装/升级/卸载、卸载残留配置。

## 11. 测试与可观测

- ViewModel：`net8.0` 类库 + xUnit，无需 UI。
- 无头 UI 测试：`Avalonia.Headless` + `Avalonia.Headless.XUnit`：
  ```csharp
  [assembly: AvaloniaTestApplication(typeof(TestAppBuilder))]
  public class TestAppBuilder
  {
      public static AppBuilder BuildAvaloniaApp() =>
          AppBuilder.Configure<App>().UseHeadless(new AvaloniaHeadlessPlatformOptions { UseHeadlessDrawing = true });
  }
  // [AvaloniaFact] 内可构造 Window、Show()、模拟输入、断言 Visual 状态与绑定结果
  ```
  无头下可做输入模拟（鼠标/键盘）、`RenderTargetBitmap` 快照，配合 `Verify`/像素比较做视觉回归；测试窗口需 `Show()` 后 `Dispatcher.UIThread.RunJobs()` 推进绑定与布局。
- 绑定错误检查：Debug 下 `LogToTrace()` + `BindingError` 输出，测试断言无绑定错误（编译绑定已把多数错误前移）。
- 崩溃与性能监控：`Sentry`（含 Avalonia 支持）/OpenTelemetry；启动耗时埋点、`DispatcherTimer` 心跳测 UI 卡顿、`GC` 与工作集上报；日志遵循 XDG 目录。
- 发布前：Debug/Release 双跑（AOT 与裁剪只在 Release 生效）、Release 冒烟（反射绑定、JSON 序列化源生成、DI 程序集扫描）、多平台截图像素对比、信创真机验证。

## 12. 打包与发布

- 桌面自包含：`dotnet publish -c Release -r win-x64 --self-contained true -p:PublishReadyToRun=true`（同理 `linux-x64`、`linux-arm64`、`osx-arm64`）；`PublishSingleFile=true`（Avalonia 支持，`IncludeNativeLibrariesForSelfExtract` 视需要）。
- NativeAOT：Avalonia 支持 `PublishAot=true`（桌面），但要求**全编译绑定、`System.Text.Json` 源生成、无反射式 DI 扫描与动态程序集加载**；第三方库（含 MVVM 框架的反射特性、序列化库）需逐一验证 trim/AOT 兼容（`IsTrimmable`/`IsAotCompatible`）；不满足时退回 ReadyToRun。
- 安装包：Windows MSIX（需签名）或 Inno Setup/WiX MSI；macOS `.app` + `.dmg` + 公证（`codesign`/`notarytool`），需 `Info.plist` 与 entitlements（沙箱、 hardened runtime、网络客户端）；Linux deb/rpm/AppImage/tar.gz。
- 自动更新：Velopack（跨平台，支持 Avalonia）、MSIX App Installer、自建更新服务（版本清单 + 签名校验 + 增量包 + 回滚）；**更新包必须验签**，更新前备份用户数据与上一版本可执行目录。
- CI：Windows/Linux/macOS 三平台矩阵构建；macOS 构建与公证需 macOS runner；代码签名密钥用 CI 密钥库（`AzureSignTool`/`signtool`、`codesign`），禁止明文进仓库。
