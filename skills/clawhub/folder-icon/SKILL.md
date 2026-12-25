---
name: folder-icon
description: 为 Windows 目录下的子文件夹批量生成并应用彩色图标。支持两种方案：(A) Tabler Icons — 集中图标目录 + 相对路径引用（默认，可整体迁移）；(B) MDI Icons — 图标直接放在每个子文件夹内部（folder.ico），无需独立图标目录；另含风格预设生成器（fluent/papirus/glass/luxe/badge/outline/duotone/filled 八种落地风格，覆盖 GitHub 主流家族）。使用场景："批量设置文件夹图标"、"设置文件夹 icon"、"为目录设置图标"、"文件夹图标配色"、"目录图标美化"。输出：生成 .ico 文件 + 写入 desktop.ini（ANSI 编码、相对路径） + 设置属性。仅限 Windows。
---

# folder-icon Skill

为目录下的子文件夹批量生成并应用彩色图标。

支持**两种方案**：

| 方案 | SVG来源 | 图标位置 | 文件夹属性 | 适用场景 |
|------|---------|----------|-----------|---------|
| **A. Tabler** (默认) | [Tabler Icons](https://pictogrammers.com/library/icon/) | 集中 `.folder-icons/` 目录 | `+S` (System) | 便于整体迁移、批量管理 |
| **B. MDI** | [Material Design Icons](https://pictogrammers.com/library/mdi/) | 每个子文件夹内 `folder.ico` | `+R` (ReadOnly) | 结构扁平、独立不依赖外部路径 |

> **设计原则**：方案A的图标目录放在目标目录内部（如 `.folder-icons/`），整个结构自包含、可整体迁移。
> 方案B无单独图标目录，适合一次性设置或不想在目录中增加隐藏文件夹的场景。

## 目录结构

```
folder-icon/
├── SKILL.md              # 本文件
├── scripts/
│   ├── folder_icon.py    # 核心脚本——方案A（Tabler）
│   ├── folder_icon_mdi.py# 附加脚本——方案B（MDI）
│   └── icon_config.yaml  # 图标映射配置示例
├── references/
│   └── icon-mappings.md  # 内置图标映射表
└── examples/
    └── source-mapping.md # 示例映射表
```

---

## 方案A：Tabler（推荐用于复杂目录）

```bash
# 标准用法（图标目录默认 .folder-icons/，在目标目录内）
python skills/folder-icon/scripts/folder_icon.py "D:\目标目录"

# 仅预览
python skills/folder-icon/scripts/folder_icon.py "D:\目标目录" --dry-run

# 强制重新生成
python skills/folder-icon/scripts/folder_icon.py "D:\目标目录" --force

# 自定义图标目录名
python skills/folder-icon/scripts/folder_icon.py "D:\目标目录" --icon-dir "my-icons"
```

### 流程

1. 读取 `scripts/icon_config.yaml`（SVG 来源、文件夹→图标映射）
2. 图标输出目录默认为 `目标目录/.folder-icons/`（可通过 `--icon-dir` 覆盖目录名）
3. 遍历目标目录子文件夹，按映射生成彩色 .ico（从 Tabler CDN 下载 SVG → 着色 → 渲染）
4. 为子文件夹写入 `desktop.ini`（**ANSI 编码**，IconResource 为**相对路径**，从子文件夹指向目标目录内的图标目录）
5. 设置文件夹 `+S` 属性 + desktop.ini `+S +H` 属性
6. 完成后重建图标缓存并重启 Explorer（taskkill /f /im explorer.exe → 删 %localappdata% 图标缓存 → start explorer.exe），然后字节级回读验证；注意 cmd.exe 经 WSL interop 传 %var% 引号易碎，删缓存改走 WSL 侧 /mnt/c/Users/<user>/AppData/Local/ 直接删，Explorer 重启用 cmd /c "start explorer.exe"

### 配置映射

```yaml
explicit_mappings:
  - folder: "文档"
    icon: "book-outline.ico"
    rgb: [33, 150, 243]
    color: "蓝"
```

### 依赖

```bash
pip install svglib reportlab Pillow PyYAML requests
```

---

## 方案B：MDI（适合简单扁平目录）

```bash
python skills/folder-icon/scripts/folder_icon_mdi.py "D:\目标目录"
```

### 核心区别

- **图标位置**：每个子文件夹自己持有 `folder.ico`，`desktop.ini` 引用 `folder.ico,0`（同目录）
- **文件夹属性**：使用 `+R` (ReadOnly) 而非 `+S` (System)，更符合资源管理器图标显示约定
- **SVG来源**：[Material Design Icons](https://raw.githubusercontent.com/Templarian/MaterialDesign/master/svg/)（raw.githubusercontent.com）
- **背景色**：彩色圆角方块 + 白色MDI图标，风格统一鲜明
- **ICO 尺寸**：7种（16-256），从 512x512 SVG 渲染，清晰度高
- **无依赖配置文件**：图标映射直接写在 Python 字典中（适合一次性设置）

### MDI 图标命名

MDI SVG 源 URL：`https://raw.githubusercontent.com/Templarian/MaterialDesign/master/svg/{name}.svg`

查询图标：https://pictogrammers.com/library/mdi/

### 依赖

```bash
pip install Pillow cairosvg
```

---

## 风格预设生成器（style_presets.py，2026-12-18 新增）

> 背景：旧版默认输出是「彩色描边 glyph 浮空在透明底」——无 folder 形体、深色背景下不可辨，已定性为反模式禁止回退。
> 2026-12-18 GitHub 调研依据：[Folder11](https://github.com/icon11-community/Folder11)（Win11 原生双层规范，2k★）、[folderify](https://github.com/lgarron/folderify)（macOS 26 Tahoe 液态玻璃，1.9k★）、[Papirus](https://github.com/PapirusDevelopmentTeam/papirus-icon-theme)（扁平+白 glyph+27 色系统化）。

```bash
# 一次生成全部风格候选（每个风格出 .ico + .png，另出 preview.png：亮底/暗底/小尺寸三行预览）
python3 scripts/style_presets.py --style all --glyph insignia --palette ac3 --out OUT_DIR --preview

# 可选风格: fluent | papirus | glass | luxe | badge | outline | duotone | filled
# 可选 glyph: insignia(刺客徽记) | hood(兜帽) | gamepad(手柄)，或任意 Tabler outline 图标名（在线加载，缓存在 scripts/.svg_cache/）
# 可选配色: default(中性原生) | ac3(殖民地红主题)
# 注意: badge/luxe/glass/filled 四种徽章类风格默认全出血（占满 256 画布），
#       响应 2026-12-18 "定制图标显示过小"反馈；folder 形体类保持原生留白
```

| 风格 | 参考来源 | 特征 |
|------|----------|------|
| fluent | Folder11（Win11 原生规范） | 深色背板+渐变前盖+glyph 贴前盖；256canvas 按 L17/R15/B46/back34/front62 边距 |
| papirus | Papirus | 零渐变纯色 folder+左上标签页+白 glyph |
| glass | folderify（Tahoe 液态玻璃） | 对角渐变底+磨砂半透明前盖+高光描边，glyph 带落影浮于面板上 |
| luxe | — | 近黑圆角方+金描边+金渐变徽记（游戏/收藏向） |
| badge | — | 深色徽章底+白 glyph+品牌色基线 |
| outline | Arcticons / Tabler（线性家族） | 单色描边 folder 形体+描边 glyph；必须有 folder 形体，裸 glyph 浮空仍禁止；暗色桌面建议用亮 accent |
| duotone | IconPark / Phosphor（双色调） | 同色相双层次：实色背板+前盖白色提亮层+白 glyph |
| filled | Material / Android 自适应图标 | 实色圆角方+白 glyph，零渐变零描边；与 badge（深色+描边+基线）区分 |

**审美铁律**（调研固化，修改前须重新对齐）：

1. 禁止裸 glyph 浮空透明底——必须有 folder 形体或徽章底板承载
2. glyph 必须有对比度保障：浅色面板配深色落影，深色面板配白/金 glyph
3. 渐变克制：拟真/玻璃系 ≤2 stop；扁平系零渐变
4. 深浅色双模式可辨识；预览图必须含亮底+暗底+≤48px 小尺寸三行
5. ICO 至少 7 尺寸（16/24/32/48/64/128/256）
6. 落地目录前必须先出 preview 给用户审核，禁止直接写 desktop.ini
7. 徽章类（badge/luxe/glass/filled）必须全出血（底板占画布 ≥96%）——Windows 对 desktop.ini 自定义图标本身画得偏小，留白版实测被用户否决（2026-12-18）
8. desktop.ini 写入后必须字节级回读验证（repr/hexdump）——exec 传输层会把 `\a` 等文本双重转义显示成 `\x07`，2026-12-18 曾因此误诊为文件损坏；校验用 scripts/repair_desktop_ini.py（也可当巡检器）
9. Tabler outline glyph（svg 根带 stroke 属性、path 裸）必须走 stroke 渲染通道（_place vb=24 分支），fill 模式会糊成色块

**随执行趋势巡检**（2026-12-18 用户指示：不做 cron/automation 常驻任务，每次执行时顺带）：
读取 scripts/.trend_check（上次巡检日期）→ 超过 30 天则快速巡检一次 GitHub（folder icons 高星仓库：Folder11 / folderify / Papirus 的 release 与预览图）→ 有新风格家族或重大设计变化才更新 style_presets.py 并 bump VERSION、刷新 marker；无变化直接跳过，不为巡检而巡检。

---

## 方案 D：主题资产直用（theme_assets.py，2026-12-21 新增，推荐）

> 手绘 SVG 的审美上限远低于成熟主题。方案 D 直接复用头部主题的专业设计资产 + 系统化染色（Papirus 27 色同款机制）。
> 实测选定：MacTahoe 资产 + 分类色染（2026-12-21 目录全套落地）。

```bash
# 单色
python3 scripts/theme_assets.py --theme mactahoe --color "#E2574C" --out DIR
# 可选主题: papirus | mactahoe | whitesur | colloid（资产 raw 直链优先，浅克隆兜底）
```

- 染色机制：自动识别 SVG 内饱和主色（fill 与 stop-color 双载体；灰白黑纸张/阴影保留），同色相做明暗层级
- 资产坑位（实测 2026-12-21）：jsdelivr 对 Papirus 大包限流；GitHub API 未认证 60/h；三主题源在 src/places/scalable/；Papirus folder.svg 是 symlink（用 folder-blue.svg）；MacTahoe 主色全在渐变 stop-color 里
- 落地：svg_to_ico() 输出 16-256 七尺寸 PNG-ICO，直接覆盖同名文件即可（desktop.ini 不用动）

---

## 方案 E：Fluent Emoji 3D 直用（2026-12-22 新增，立体风格首选）

> microsoft/fluentui-emoji 官方 3D 渲染 PNG（透明底、1595 个 emoji），色彩饱满有体积感，
> 直接当目录图标效果好（2026-12-22 用户指定）。此前调研盲区：只搜 folder icon theme，
> emoji/3D 资产族未入视野——调研关键词要覆盖「emoji 3d assets」这一族。

```text
资产结构: assets/<Emoji 名称>/3D/<snake_case>_3d.png（名称平铺，无 Category 层）
获取方式: 浅克隆 https://github.com/microsoft/fluentui-emoji.git（--filter=blob:none --sparse 后按需 checkout）
落地: PNG 直接 LANCZOS 缩放出 7 尺寸全 PNG 层 ICO（该格式在 Win11 实测环境可正常显示）
映射示例: 游戏→Video game、文档→Books、终端→Keyboard、云盘→Cloud、证书→Shield、对战游戏→Crossed swords
```

---

## 开源资产源总表与权属合规（2026-12-23 三查留证）

**注册表**: `scripts/icon_sources.yaml`（源/license/copyright/路径模式/拉取方式）。
**合规章程**（违反即下架）:
1. 本技能仓库只含原创代码 + 本注册表指针，**不打包任何第三方资产文件**（blob 指纹比对安全）
2. MIT 源（fluentui-emoji、tabler）: 成品可自由使用；分发时保留上游版权声明
3. GPL-3.0 源（papirus/mactahoe/whitesur/colloid）: 染色成品**仅限个人桌面使用**；若分发成品须整包 GPL-3.0 并显著署名上游
4. 上游出处全列于注册表，禁止抹除/篡改版权行

| 源 | license | 风格 | 适合 |
|----|---------|------|------|
| fluentui-emoji（微软） | MIT | 3D 立体 emoji（1595 个） | 目录图标首选，色彩饱满 |
| tabler-icons | MIT | 线性描边 | glyph 层 |
| MaterialDesign (MDI) | Pictogrammers Free（Apache-2.0 子集） | Material 填充 | glyph 层 |
| papirus | GPL-3.0 | 扁平 folder 27 色 | 个人使用 |
| mactahoe / whitesur / colloid | GPL-3.0 | macOS 系拟真 | 个人使用 |

**脚本入口**:
- 方案 D（folder 主题染色）: `theme_assets.py --theme <名> --color <色>`
- 方案 E（emoji 3D）: `emoji_assets.py --emoji "<名>" --out x.ico`；`--search <词>` 找名；`--map m.yaml --icons-dir DIR` 批量
- 多尺寸打包/分层小尺寸优化: `style_presets.py save_ico/svg_to_ico`（手写 PNG-ICO packer，绕 Pillow 12 bug）

**发布边界**: ClawHub/GitHub 公开面仅发布本技能代码与文档；运行时资产拉取属使用行为，权属与许可边界见上表。

---

## 关键实现细节（通用）

- **desktop.ini 编码**：必须 `encoding='ansi'`，否则 Windows Explorer 无法读取
- **IconResource 路径**：方案A用相对路径（如 `..\.folder-icons\book-outline.ico`）；方案B直接用 `folder.ico,0`
- **attrib 命令**：路径含空格时必须加引号（如 `attrib +R "D:\My Folder"`）

### 文件夹属性设置要点

- **方案A**：文件夹 `+S` + desktop.ini `+S +H`
- **方案B**：文件夹 `+R` + desktop.ini `+H +S`
- 两种属性组合在 Windows 上都能使 desktop.ini 生效
- WSL 写入的文件会丢失 Windows 文件属性，务必用 **VBScript** 或 **attrib（cmd.exe）** 设置

### VBScript 设置属性示例

```vbs
Dim fso
Set fso = CreateObject("Scripting.FileSystemObject")

' 方案B：文件夹 +R，desktop.ini +H+S
Dim folder: Set folder = fso.GetFolder("D:\path\to\folder")
folder.Attributes = folder.Attributes Or 1  ' +R（ReadOnly）

Dim ini: Set ini = fso.GetFile(folder.Path & "\desktop.ini")
ini.Attributes = ini.Attributes Or 2 Or 4 ' +H +S（Hidden + System）
```

### 刷新图标缓存

```batch
taskkill /f /im explorer.exe
del /a /q "%localappdata%\Microsoft\Windows\Explorer\iconcache*"
del /a /q "%localappdata%\IconCache.db"
start explorer.exe
```

或按 **F5** 刷新。

---

## 图标列表

- 方案A图标映射见 `references/icon-mappings.md`（40+ 个常用 Tabler 图标）
- 方案B的示例映射见 `examples/source-mapping.md`

## 常见问题

**Q: desktop.ini 无效，图标不显示？**
→ 确认：① desktop.ini 为 ANSI 编码；② IconResource 路径正确；③ 文件夹有 `+S`(方案A)或`+R`(方案B)属性；④ desktop.ini 有 `+S +H` 属性

**Q: 图标颜色不对？**
→ 方案A的 `svg_colorize()` 仅替换 `currentColor`、`stroke`、`fill`，渐变（`stop-color`）和 `stroke="none"` 保留原样

**Q: WSL 设置属性不生效？**
→ WSL 的 chmod/drvfs 无法设置 Windows 属性，必须用 Windows 本地的 `attrib` cmd.exe 或 VBScript 设置

**Q: 图标显示模糊？**
→ 确认 ICO 包含至少 4 种尺寸（16/32/48/256）。方案B内置 7 种尺寸。重启 Explorer 清除缓存后重试