# Clause Evidence Demo

**wuwenbin · BJ-ST-01**　|　单文档证据核验演示

为什么「90 天」不能证明「9 天」？用一份虚构的两页重疾险文本，检查 17 项手工记录的来源、页码和完整字段行。

## 在 Agent 中试用

下载 [BJ-ST-01 发行包](https://github.com/wwbwin/clause-evidence-demo/releases/tag/BJ-ST-01)，解压后保留整个 clause-evidence-demo 目录。按宿主的本地 Skill 导入流程加载包含 SKILL.md 的目录。若宿主只接受 ZIP，按其要求选择目录结构。也可将下列请求和项目文件一起交给可读文件的助手。

> 使用 clause-evidence-demo 核查内置虚构样本。列出匹配数、未决字段和一条带页码的原文。说明是否实际运行了脚本。

支持读取文件但无法执行 Python 时，只能人工核对；纯对话助手可以粘贴 SKILL.md 末尾的例子进行讲解。自动发现和执行权限由宿主决定。

## 在终端复现

在项目根目录运行。需要 Python 3.9+，仅用标准库。Windows 可将 python3 替换为 py -3。

```sh
python3 -B scripts/audit.py
python3 -B -m unittest discover -s scripts -v
```

预期总计 17 项，15 项字面匹配，2 项未决（再次给付间隔未定位，特别约定待复核）。在临时副本中把 assets/sample.json 的 wait.value 从 90 改成 9，保留原引文，脚本应报错退出。

## 数据与限制

assets/source.txt 使用 UTF-8 和换页符分页，勿转换换行符。fields.json 定义标签，sample.json 保存手工标注和来源指纹。只支持固定「标签：值。」格式。文件指纹只检验与记录的一致性，无法证明来源真实；未决状态来自标注。无 PDF 解析、联网、模型调用、真实产品比较或投保建议。请勿向 Issues 提交任何真实保单或个人信息。

## English

An offline Agent Skill demonstrating literal evidence checks on a synthetic two-page document. Import the full folder or run the commands above. Expect 15 literal matches and two unresolved fields. Text-only agents can explain the worked example but cannot verify the file hash. No external dependencies.

本版本未附额外开源许可。
