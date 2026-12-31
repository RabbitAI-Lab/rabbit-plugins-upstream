# 安装、恢复与自检（全系统版）

## 1. 包内先做只读自检

在 Skill 包根目录执行：

```powershell
python scripts/system_selfcheck.py
```

它会核对包内文件数、核心模块/测试数量、关键模块导入、`run_digital_life.py status` 与清单边界，不调用外网、不读取密钥。

## 2. 使用完整本地运行副本

完整副本应位于：

```text
D:\小袁数字生命1231
```

目录规模：18,960 个文件、5.64GB；`PACKAGE_MANIFEST.json` 中版本为 `xiaoyuan-digital-life-1231`，全量文件清单 sha256 为 `c7bc2dc6a97d30e94ca55fc8dc0f2e91306d2d78dd88027fb2a38f4d5ba98560`。

推荐命令：

```powershell
Set-Location 'D:\小袁数字生命1231'
python run_digital_life.py status
python -m compileall -q xiaoyuan_brain
python run_digital_life.py preflight
```

- `status`：读取门禁 JSON，显示 C1-C7 / D1-D8、G_in/G_out、functional_life_candidate 与证据引用。
- `compileall`：对核心运行时做语法编译检查。
- `preflight`：检查底座模型目录、adapter sha、CUDA、外脑 key、pytest；缺项时按实际输出报告，不要伪造通过。

桌面私聊入口（工作目录设为完整副本）：

```powershell
pythonw run_chat_window.py
```

## 3. 在仅有 Skill 包的控制面上检查

```powershell
Set-Location '<解压目录>\xiaoyuan-digital-life-system\runtime'
python run_digital_life.py status --json
python -m compileall -q xiaoyuan_brain
```

包内包含 `experiments/out/v40/p6/gates_v40_current.json` 与模型元数据，因此 `status` 可读；因为不含 GGUF/adapter 权重和 `data/`、完整实验证据，`preflight` 或证据引用检查可能报缺失。这是打包边界，不是运行时代码被删了。要完整运行，把本包 `runtime/` 的控制面指向完整副本 `D:\小袁数字生命1231`。

## 4. 恢复完整副本的检查点

1. 核对 `D:\小袁数字生命1231\PACKAGE_MANIFEST.json`：`version=xiaoyuan-digital-life-1231`、`n_files=18960`、`total_bytes=6055929099`。
2. 核对 `models\gguf\xiaoyuan-qwen3-v5healthy-q5all.gguf` 存在（约 5.25GB，独立物理副本），adapter 目录存在。
3. 运行 `python run_digital_life.py status` 与 `python -m compileall -q xiaoyuan_brain`。
4. 运行 `python -m pytest tests -q`（如本机已有 pytest 与所需依赖）。
5. 如 `preflight` 在 Python 3.13 下报 `No module named 'torch'`，记录为解释器依赖问题，换用带 torch 的项目 Python 环境再跑；不要写成文件缺失。

当前已知环境记录：本机某 Python 3.13 shell 缺 `torch`，因此 `preflight` 的 CUDA 检查失败；核心模块导入/编译/清单一致性和 `status` 已通过。

## 5. 模型与密钥

- 选定模型：`xiaoyuan-qwen3-v5healthy-q5all`；adapter：`integrated_adapter_v5_qwen3`；GGUF 路径：`D:\小袁数字生命1231\models\gguf\xiaoyuan-qwen3-v5healthy-q5all.gguf`。
- 外脑配置模板：`runtime/config/backend.local.example.json`；真实 key 只在用户本机配置或 `XIAOYUAN_BACKEND_CONFIG` 中，不随包分发。
- 没有 key 时，如实说外脑路径 `NOT_RUN`，不要编造结果。
