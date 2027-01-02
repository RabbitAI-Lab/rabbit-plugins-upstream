#!/usr/bin/env python3
"""Static redline audit for enterprise C#/.NET code (backend + desktop/mobile UI).

Covers high-severity pitfalls from Microsoft / Avalonia official guidelines and
production incident patterns. Intended as a pre-commit aid, not a substitute
for human review.

Usage:
    python csharp_redline_audit.py <path> [--json] [--tfm net8.0|net10.0]
                                   [--stack auto|backend|wpf|maui|avalonia]

Target framework is auto-detected from .csproj / Directory.Build.props when
available; --tfm overrides detection. Version-gated rules flag .NET 9/10-only
APIs used in .NET 8 projects, while .NET 8 itself is reported as an EOL risk
warning rather than a blocking defect.

UI stack (WPF / .NET MAUI / Avalonia) is auto-detected from project files
(UseWPF, UseMaui, Avalonia package) and from file content; --stack overrides.
UI rules only fire for projects/files of the matching stack, and `async void`
is tolerated (as WARN) for UI event-handler signatures that take an EventArgs.

Exit codes: 0 = no BLOCK findings, 1 = at least one BLOCK finding, 2 = bad path.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Pattern

SKIP_DIRS = {
    "bin", "obj", ".git", ".vs", "node_modules", "TestResults",
    "artifacts", "publish", "coverage", ".idea",
}
TEXT_EXT = {
    ".cs", ".csproj", ".props", ".targets", ".json", ".config",
    ".xaml", ".axaml",
}
MAX_FILE_BYTES = 2 * 1024 * 1024

UI_STACKS = {"wpf", "maui", "avalonia"}
ALL_STACKS = UI_STACKS | {"backend"}


@dataclass(frozen=True)
class Rule:
    code: str
    severity: str  # BLOCK | WARN | INFO
    pattern: Pattern[str]
    reference: str
    message: str
    exts: tuple[str, ...] = (".cs",)
    min_dotnet: int = 0      # 0 = 全版本适用；>0 = 仅当目标 TFM 低于该主版本时触发
    stacks: tuple[str, ...] = ()   # 空 = 所有技术栈；"ui" 代表任一 UI 栈
    ui_event_exempt: bool = False  # async void 在 UI 事件处理器签名下降级为 WARN


RULES: list[Rule] = [
    # ------------------------------------------------------------------ 通用
    Rule(
        "CS-01", "BLOCK",
        re.compile(r"\.(?:Result|Wait)\b(?!\s*=)|GetAwaiter\(\)\.GetResult\s*\("),
        "ASP.NET Core 最佳做法 / UI 线程指南：避免阻塞调用",
        "同步阻塞异步任务：服务端耗尽线程池，客户端 UI 线程直接冻结并可能死锁",
    ),
    Rule(
        "CS-02", "BLOCK",
        re.compile(r"\basync\s+void\b"),
        ".NET 异步编程指南",
        "async void 异常无法被调用方捕获，会导致进程崩溃或请求提前结束（UI 事件处理器除外）",
        ui_event_exempt=True,
    ),
    Rule(
        "CS-03", "BLOCK",
        re.compile(r"\bnew\s+HttpClient\s*\("),
        "HttpClient 指南：使用 IHttpClientFactory",
        "直接创建 HttpClient 易导致 socket 耗尽与 DNS 不刷新",
    ),
    Rule(
        "CS-04", "BLOCK",
        re.compile(r"\bAllowAnyOrigin\s*\(\s*\)"),
        "ASP.NET Core CORS 指南",
        "CORS 使用 AllowAnyOrigin，须改为显式可信来源白名单",
    ),
    Rule(
        "CS-05", "BLOCK",
        re.compile(r"\bLog(?:Trace|Debug|Information|Warning|Error|Critical)\s*\(\s*\$[\"@]"),
        ".NET 结构化日志记录指南",
        "日志使用字符串插值，破坏结构化字段并增加无效分配，应改用消息模板",
    ),
    Rule(
        "CS-06", "BLOCK",
        re.compile(r"\b(?:BinaryFormatter|NetDataContractSerializer|LosFormatter)\b"),
        "ASP.NET Core 安全指南 / .NET 反序列化指南",
        "使用不安全的反序列化器，存在远程代码执行风险（.NET 9+ 已移除 BinaryFormatter）",
    ),
    Rule(
        "CS-07", "BLOCK",
        re.compile(r"\$[\"@][^\"\\]*(?:\bSELECT\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b)"),
        "参数化 SQL / EF Core 最佳做法",
        "疑似字符串插值拼接 SQL，必须改用参数化查询",
    ),
    Rule(
        "CS-08", "BLOCK",
        re.compile(r"<\s*LangVersion\s*>\s*latest\s*<\s*/LangVersion\s*>", re.I),
        "C# 语言版本控制：勿使用 latest",
        "LangVersion=latest 导致不同机器编译结果不一致，应随 TFM 自动对齐",
        exts=(".csproj", ".props", ".targets"),
    ),
    Rule(
        "CS-09", "WARN",
        re.compile(r"<\s*TargetFrameworks?\s*>\s*[^<]*\bnet(?:8|9)\.0\b", re.I),
        ".NET 支持策略（2026-11-10 EOL）",
        "目标框架包含已结束官方支持的 .NET 8/9（EOL 风险提示，不阻断交付）；建议制定升级至 net10.0 的计划并强化安全扫描",
        exts=(".csproj", ".props", ".targets"),
    ),
    Rule(
        "CS-10", "BLOCK",
        re.compile(r"(?i)\"(?:Password|Pwd|Secret|ApiKey|AccessKey|PrivateKey)\"\s*:\s*\"[^\"${}<]{3,}\""),
        "密钥管理：不得硬编码凭据",
        "配置文件疑似明文密钥，应迁移至环境变量、用户密钥库或 OS 凭据存储",
        exts=(".json", ".config"),
    ),
    Rule(
        "CS-11", "BLOCK",
        re.compile(r"(?i)(?:Password|Uid|User ID)\s*=\s*[^\s;\"'<>{}$]{3,}"),
        "连接串安全：凭据不得进入源码",
        "连接字符串疑似明文密码，应使用密钥存储或占位符",
        exts=(".json", ".config", ".cs"),
    ),
    Rule(
        "CS-12", "WARN",
        re.compile(r"\bawait\s+Task\.Run\s*\("),
        ".NET 异步编程最佳做法",
        "await Task.Run(...) 增加额外调度而不消除阻塞，需评估是否必要",
    ),
    Rule(
        "CS-13", "WARN",
        re.compile(r"\bConsole\.(?:WriteLine|Write)\s*\("),
        ".NET 日志记录指南",
        "应使用 ILogger<T> 结构化日志而非 Console 输出（客户端可用 Debug/Trace 或日志库）",
    ),
    Rule(
        "CS-14", "WARN",
        re.compile(r"\bDateTime\.Now\b"),
        ".NET 时间处理指南",
        "DateTime.Now 依赖本地时区，跨时区业务优先 DateTimeOffset.UtcNow / TimeProvider",
    ),
    Rule(
        "CS-15", "WARN",
        re.compile(r"\block\s*\(\s*(?:this|typeof\s*\()"),
        ".NET 托管线程：锁对象选择",
        "lock(this)/lock(typeof(...)) 易被外部代码干扰导致死锁，优先 System.Threading.Lock(.NET 9+) 或私有锁对象",
    ),
    Rule(
        "CS-16", "WARN",
        re.compile(r"\bConnectionMultiplexer\.Connect\s*\("),
        "StackExchange.Redis 最佳实践",
        "确认 IConnectionMultiplexer 为 Singleton 复用，而非每请求创建连接",
    ),
    Rule(
        "CS-17", "WARN",
        re.compile(r"Timeout\s*=\s*Timeout\.InfiniteTimeSpan"),
        "HttpClient 超时指南",
        "设置了无限超时，可能导致下游变慢时请求无限占用资源",
    ),
    Rule(
        "CS-18", "WARN",
        re.compile(r"\bAspNetCore\.HttpContext\.Abort\s*\("),
        "ASP.NET Core 请求生命周期",
        "HttpContext.Abort 会直接断开连接，确认此强中断是否符合契约",
    ),

    # ------------------------------------------- 版本门控（按目标 TFM 动态启用）
    Rule(
        "CS-19", "BLOCK",
        re.compile(r"\bSystem\.Threading\.Lock\b|\bnew\s+Lock\s*\("),
        "C# 13 / .NET 9 新增 API",
        "System.Threading.Lock 仅 .NET 9+ 可用；net8.0 改用私有 lock 对象或 ReaderWriterLockSlim",
        min_dotnet=9,
    ),
    Rule(
        "CS-20", "BLOCK",
        re.compile(r"\bHybridCache\b|\bAddHybridCache\s*\("),
        ".NET 9 新增 HybridCache",
        "HybridCache 仅 .NET 9+ 可用；net8.0 使用 MemoryCache + IDistributedCache 组合",
        min_dotnet=9,
    ),
    Rule(
        "CS-21", "BLOCK",
        re.compile(r"\bGuid\.CreateVersion7\s*\("),
        ".NET 9 新增 API",
        "Guid.CreateVersion7 仅 .NET 9+ 可用；net8.0 使用数据库有序键或自定义有序 GUID",
        min_dotnet=9,
    ),
    Rule(
        "CS-22", "WARN",
        re.compile(r"\.(?:LeftJoin|RightJoin)\s*\("),
        ".NET 10 LINQ 新增操作符",
        "LeftJoin/RightJoin 为 .NET 10 LINQ 操作符；net8.0 用 GroupJoin + DefaultIfEmpty 或原生 SQL（若为自定义扩展可忽略）",
        min_dotnet=10,
    ),
    Rule(
        "CS-23", "WARN",
        re.compile(r"Microsoft\.Extensions\.Http\.Polly"),
        "Microsoft.Extensions.Http.Polly 已弃用",
        "改用 Microsoft.Extensions.Http.Resilience（9.x/10.x 均支持 net8.0）",
        exts=(".csproj", ".props", ".targets"),
    ),
    Rule(
        "CS-24", "BLOCK",
        re.compile(r"\bThemeMode\s*[=.]"),
        "WPF .NET 9 新增 Fluent 主题 / ThemeMode",
        "ThemeMode 与 Fluent 主题仅 .NET 9+ 的 WPF 可用；net8.0-windows 改用自定义样式或第三方主题",
        exts=(".xaml", ".cs"),
        stacks=("wpf",),
        min_dotnet=9,
    ),
    Rule(
        "CS-25", "WARN",
        re.compile(r"\bHybridWebView\b"),
        ".NET MAUI 9 新增 HybridWebView",
        "HybridWebView 需 MAUI 9+（.NET 9+）；旧 MAUI 项目用 BlazorWebView 或平台 WebView 定制",
        exts=(".xaml", ".cs"),
        stacks=("maui",),
        min_dotnet=9,
    ),

    # ------------------------------------------------------------ UI 通用红线
    Rule(
        "UI-01", "BLOCK",
        re.compile(r"CheckForIllegalCrossThreadCalls\s*=\s*false"),
        "WPF 线程模型：Dispatcher 线程亲和性",
        "关闭跨线程访问检查会掩盖 UI 线程违规，导致随机崩溃与渲染错乱，必须移除并改为正确调度",
        exts=(".cs",),
        stacks=("ui",),
    ),
    Rule(
        "UI-02", "BLOCK",
        re.compile(r"DataContext\s*=\s*new\s+\w+"),
        "MVVM 边界：DataContext 由 DI 注入",
        "在代码中直接 new ViewModel 作为 DataContext，绕过 DI 且无法测试；改为构造函数注入（设计时数据用 d:DataContext）",
        stacks=("ui",),
    ),
    Rule(
        "UI-03", "WARN",
        re.compile(r"\bDispatcher\.(?:UIThread\.)?Invoke\s*\("),
        "WPF / Avalonia Dispatcher 指南",
        "同步 Invoke 在 UI 线程与后台线程互等时易死锁，优先 Dispatcher.InvokeAsync / Post",
        stacks=("ui",),
    ),
    Rule(
        "UI-04", "WARN",
        re.compile(r"new\s+PropertyChangedEventArgs\s*\(\s*\""),
        "MVVM 通知：属性名应可重命名安全",
        "硬编码属性名易在重命名后静默失效；改用 [ObservableProperty]/nameof/源生成",
        stacks=("ui",),
    ),
    Rule(
        "UI-05", "BLOCK",
        re.compile(r"\bMessagingCenter\b"),
        ".NET MAUI：MessagingCenter 已弃用",
        "MessagingCenter 已弃用且为强引用；改用 WeakReferenceMessenger（CommunityToolkit.Mvvm）或显式事件/服务",
        stacks=("maui",),
    ),
    Rule(
        "UI-06", "BLOCK",
        re.compile(r"Visibility\s*=\s*\"Hidden\""),
        "Avalonia：无 Visibility.Hidden 枚举",
        "Avalonia 使用 IsVisible（bool），Visibility=\"Hidden\" 无效或编译失败；需占位时用 Opacity=\"0\"",
        exts=(".axaml",),
        stacks=("avalonia",),
    ),
    Rule(
        "UI-07", "WARN",
        re.compile(r"\bThread\.Sleep\s*\("),
        "UI 线程响应性",
        "Thread.Sleep 若在 UI 线程执行会冻结界面；改为 await Task.Delay 并确认所在线程",
        stacks=("ui",),
    ),
    Rule(
        "UI-08", "BLOCK",
        re.compile(r"<\s*Publish(?:Aot|Trimmed)\s*>\s*true\s*<\s*/\s*Publish(?:Aot|Trimmed)\s*>", re.I),
        "WPF 不支持裁剪 / NativeAOT",
        "WPF 依赖 XAML/BAML 与运行时生成，官方不支持 PublishTrimmed/PublishAot；移除该设置或改用 ReadyToRun",
        exts=(".csproj", ".props", ".targets"),
        stacks=("wpf",),
    ),
    Rule(
        "UI-09", "WARN",
        re.compile(r"\bMessageBox\.Show\s*\("),
        "MVVM 边界：ViewModel 不引用视图类型",
        "ViewModel/服务层出现 MessageBox.Show 会耦合视图并阻塞 UI 线程；改为 IDialogService 异步抽象",
    ),
    Rule(
        "UI-10", "BLOCK",
        re.compile(r"\b(?:new\s+BinaryFormatter|Newtonsoft\.Json\s*\(\s*\))|TypeNameHandling\s*=\s*TypeNameHandling\.\w+"),
        "客户端反序列化安全",
        "TypeNameHandling/BinaryFormatter 存在反序列化 RCE 风险；改用 System.Text.Json 源生成或明确类型",
        stacks=("ui",),
    ),
    Rule(
        "UI-11", "WARN",
        re.compile(r"\b(?:BindingOperations\.EnableCollectionSynchronization)\b"),
        "跨线程集合访问",
        "确认集合修改已正确同步到 UI 线程；EnableCollectionSynchronization 仅作为确有必要时的手段并需加锁",
        stacks=("ui",),
    ),
]

TFM_RE = re.compile(r"<\s*TargetFrameworks?\s*>\s*([^<]+)<\s*/\s*TargetFrameworks?\s*>", re.I)
EVENT_HANDLER_RE = re.compile(r"\basync\s+void\s+\w+\s*\([^)]*EventArgs\s+\w+\s*\)")
XAML_BINDING_RE = re.compile(r"\{\s*(?:Compiled)?Binding\b")
XAML_DATATYPE_RE = re.compile(r"x:DataType\s*=", re.I)


@dataclass
class ProjectInfo:
    directory: Path
    stacks: set[str] = field(default_factory=set)


def find_files(root: Path) -> list[Path]:
    if root.is_file():
        return [root] if root.suffix.lower() in TEXT_EXT else []
    files: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith(".")]
        for name in filenames:
            p = Path(dirpath) / name
            if p.suffix.lower() in TEXT_EXT:
                files.append(p)
    return sorted(files)


def is_comment(line: str) -> bool:
    s = line.strip()
    return s.startswith("//") or s.startswith("*") or s.startswith("/*") or s.startswith("<!--")


def parse_tfm_versions(tfms: list[str]) -> set[int]:
    versions: set[int] = set()
    for tfm in tfms:
        m = re.match(r"net(\d+)\.0", tfm.strip(), re.I)
        if m:
            versions.add(int(m.group(1)))
    return versions


def read_text(path: Path) -> str | None:
    try:
        if path.stat().st_size > MAX_FILE_BYTES:
            return None
        return path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return None


def detect_target_dotnet_versions(files: list[Path]) -> set[int]:
    versions: set[int] = set()
    for path in files:
        if path.suffix.lower() not in (".csproj", ".props", ".targets"):
            continue
        text = read_text(path)
        if text is None:
            continue
        for m in TFM_RE.finditer(text):
            versions.update(parse_tfm_versions(m.group(1).split(";")))
    return versions


def detect_projects(files: list[Path]) -> list[ProjectInfo]:
    projects: list[ProjectInfo] = []
    for path in files:
        if path.suffix.lower() != ".csproj":
            continue
        text = read_text(path) or ""
        stacks: set[str] = set()
        if re.search(r"<\s*UseWPF\s*>\s*true", text, re.I):
            stacks.add("wpf")
        if re.search(r"<\s*UseMaui\s*>\s*true", text, re.I):
            stacks.add("maui")
        if re.search(r"Avalonia", text):
            stacks.add("avalonia")
        projects.append(ProjectInfo(path.parent, stacks or {"backend"}))
    return projects


def stack_of(path: Path, text: str, projects: list[ProjectInfo], override: str | None) -> set[str]:
    if override:
        return {override}
    best: ProjectInfo | None = None
    for proj in projects:
        try:
            path.relative_to(proj.directory)
        except ValueError:
            continue
        if best is None or len(str(proj.directory)) > len(str(best.directory)):
            best = proj
    if best is not None:
        return set(best.stacks)
    # 无项目文件：按扩展名与内容推断
    suffix = path.suffix.lower()
    if suffix == ".axaml":
        return {"avalonia"}
    if suffix == ".xaml":
        head = text[:4096].lower()
        if "avalonia" in head:
            return {"avalonia"}
        if "maui" in head:
            return {"maui"}
        return {"wpf"}
    if suffix == ".cs":
        head = text[:8192]
        if re.search(r"using\s+Avalonia\b", head):
            return {"avalonia"}
        if re.search(r"using\s+Microsoft\.Maui\b", head):
            return {"maui"}
        if re.search(r"using\s+System\.Windows\b", head):
            return {"wpf"}
        if re.search(r"using\s+Microsoft\.AspNetCore\b", head):
            return {"backend"}
    return {"backend"}


def rule_applies(rule: Rule, stacks: set[str]) -> bool:
    if not rule.stacks:
        return True
    for required in rule.stacks:
        if required == "ui" and stacks & UI_STACKS:
            return True
        if required in stacks:
            return True
    return False


def xaml_file_checks(path: Path, text: str, stacks: set[str], version_set: set[int]) -> list[dict[str, str | int]]:
    """跨行/文件级检查：编译绑定前置条件。"""
    findings: list[dict[str, str | int]] = []
    suffix = path.suffix.lower()
    if suffix not in (".xaml", ".axaml"):
        return findings
    ui_stack = stacks & UI_STACKS
    if not ui_stack or "wpf" in ui_stack and len(ui_stack) == 1:
        return findings  # WPF 无 x:DataType（WPF 使用 d:DataContext 设计时数据）
    if not XAML_BINDING_RE.search(text) or XAML_DATATYPE_RE.search(text):
        return findings
    line_no = 1
    for idx, line in enumerate(text.splitlines(), 1):
        if XAML_BINDING_RE.search(line) and not is_comment(line):
            line_no = idx
            break
    findings.append({
        "code": "UI-12",
        "severity": "WARN",
        "file": str(path),
        "line": line_no,
        "message": "XAML 使用 {Binding} 但未声明 x:DataType：MAUI/Avalonia 将退化为反射绑定（AOT 下失效、性能差），请在根节点声明 x:DataType 并启用编译绑定",
        "reference": "MAUI 编译绑定 / Avalonia 编译绑定指南",
        "snippet": text.splitlines()[line_no - 1].strip()[:180],
    })
    return findings


def audit(root: Path, tfm_override: str | None = None, stack_override: str | None = None) -> list[dict[str, str | int]]:
    findings: list[dict[str, str | int]] = []
    files = find_files(root)
    versions = parse_tfm_versions([tfm_override]) if tfm_override else detect_target_dotnet_versions(files)
    projects = detect_projects(files)

    for path in files:
        text = read_text(path)
        if text is None:
            continue
        lines = text.splitlines()
        stacks = stack_of(path, text, projects, stack_override)
        is_ui_file = bool(stacks & UI_STACKS)

        for rule in RULES:
            if path.suffix.lower() not in rule.exts:
                continue
            if not rule_applies(rule, stacks):
                continue
            base_severity = rule.severity
            if rule.min_dotnet > 0:
                if not versions or max(versions) >= rule.min_dotnet:
                    continue  # 无法判定目标或目标已支持该 API
                if len(versions) > 1:
                    base_severity = "WARN"  # 多目标项目需条件编译隔离
            for idx, line in enumerate(lines, 1):
                if is_comment(line):
                    continue
                if not rule.pattern.search(line):
                    continue
                severity = base_severity
                message = rule.message
                if rule.ui_event_exempt and is_ui_file and EVENT_HANDLER_RE.search(line):
                    severity = "WARN"
                    message = "UI 事件处理器允许 async void，但方法体必须整体 try/catch 并上报异常，禁止异常击穿到 UI 线程"
                findings.append({
                    "code": rule.code,
                    "severity": severity,
                    "file": str(path),
                    "line": idx,
                    "message": message,
                    "reference": rule.reference,
                    "snippet": line.strip()[:180],
                })

        findings.extend(xaml_file_checks(path, text, stacks, versions))

    findings.sort(key=lambda f: (str(f["file"]), int(f["line"]), str(f["code"])))
    return findings


def main() -> int:
    parser = argparse.ArgumentParser(description="Enterprise C#/.NET static redline audit (backend + WPF/MAUI/Avalonia)")
    parser.add_argument("path", help="File or directory to scan")
    parser.add_argument("--json", action="store_true", help="Emit JSON report")
    parser.add_argument("--tfm", help="Override target framework, e.g. net8.0 or net10.0")
    parser.add_argument("--stack", choices=sorted(ALL_STACKS) + ["auto"], default=None,
                        help="Override detected stack (auto|backend|wpf|maui|avalonia)")
    args = parser.parse_args()

    root = Path(args.path)
    if not root.exists():
        print(f"ERROR: path not found: {root}", file=sys.stderr)
        return 2

    stack_override = None if args.stack in (None, "auto") else args.stack
    findings = audit(root, args.tfm, stack_override)
    blocks = [f for f in findings if f["severity"] == "BLOCK"]
    warns = [f for f in findings if f["severity"] == "WARN"]

    if args.json:
        print(json.dumps({
            "block": len(blocks), "warn": len(warns), "findings": findings,
        }, ensure_ascii=False, indent=2))
    else:
        for f in findings:
            print(f"[{f['severity']}][{f['code']}] {f['file']}:{f['line']} — {f['message']}")
            print(f"    ref: {f['reference']}")
            print(f"    > {f['snippet']}")
        print(f"Redline audit: {len(blocks)} BLOCK, {len(warns)} WARN across {len(findings)} findings")
    return 1 if blocks else 0


if __name__ == "__main__":
    sys.exit(main())
