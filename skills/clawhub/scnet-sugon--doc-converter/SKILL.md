---
name: doc-converter
description: "支持 PDF、图片、Word、Excel、PPT 等多种文档在不同格式之间的高保真互转，精准保留版面、表格、公式及样式。用户明确要求转换本地文档格式时使用。"
license: MIT
metadata:
  author: "SCNet"
  version: "2.0.0"
  tags: "OCR, 文档转换, 文档转化"
  required_env_vars: "SCNET_API_KEY"
  optional_env_vars: "SCNET_API_BASE, SCNET_POLL_INTERVAL, SCNET_MAX_POLL_TIME"
  primary_credential: "SCNET_API_KEY"
  dependencies: "python3, requests"
  input: "ocrType, filePath"
  output: "转换后的本地文件地址"
---

# doc-converter 文档格式转化

本技能封装了 SCNet 文档格式转化服务，支持PDF、图片、Word、Excel、PPT等多种文档在不同格式之间的高保真互转，
精准保留版面、表格、公式及样式，实现文档的批量、快速、无损转换，赋能电子档案管理、内容归档与办公协同等场景。

本技能是对 SCNet 文档格式转化API服务进行了封装，了解更多信息，
请访问：[文档格式转化接口文档](https://www.scnet.cn/help/docs/mainsite/maas/api/docconvert.html)

## 1. 功能特性

- **多种文件高保真互转**：支持多种文档、图片间的转换，使用高精度解析模型进行内容解析。
- **异步任务 + 自动轮询**：提交任务后自动轮询状态，直到任务完成或超时。

## 2. 前置配置

> **⚠️ 重要**：使用前需要申请 SCNet API KEY

### 2.1. 申请 API Token

1. 访问 [SCNet 官网](https://www.scnet.cn) 注册/登录
2. 前往`控制台`-`API Key`页面创建**API Key**（格式：`sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`）
3. 复制密钥备用（此密钥只显示一次，请妥善保存）

### 2.2. 配置 Token

无论由用户还是 Agent 写入配置，都必须先到 [SCNet 官网](https://www.scnet.cn) 注册/登录，并在`控制台`-`API Key`页面创建 API Key。API Key 只显示一次，请妥善保存。

#### Agent 具有完全文件访问权限时

1. 先向用户说明：API Key 将保存在本地技能目录的 `config/.env` 中，并只用于调用 SCNet 文档格式转化服务。
2. 在获得用户明确同意后，可以向用户索要 API Key；如果当前平台提供受保护的凭据输入方式，应优先使用。不要在后续回复中回显该密钥。
3. 收到密钥后，Agent 应自主在技能根目录创建 `config/.env`，写入以下内容，并用用户提供的值替换 `your_scnet_api_key_here`：

```ini
# =====  Sugon-Scnet OCR API 配置 =====
# 申请地址：https://www.scnet.cn
SCNET_API_KEY=your_scnet_api_key_here

# API 基础地址（一般无需修改）
SCNET_API_BASE=https://api.scnet.cn/api/llm/v1
```

4. 将 `config/.env` 的权限限制为当前用户可读写（Unix 系统使用 `chmod 600 config/.env`；Windows 使用当前用户独占的文件 ACL）。
5. 配置完成后只报告“配置文件已写入”，不得在消息、日志、标准输出或错误输出中回显 API Key，也不得把该文件提交到 Git。

#### Agent 没有完全文件访问权限时

1. 引导用户到 [SCNet 官网](https://www.scnet.cn) 创建 API Key。
2. 告知用户在技能根目录手动创建 `config/.env` 文件，并填入上面的配置模板，把 `your_scnet_api_key_here` 替换为真实密钥。
3. 提醒用户将文件权限限制为仅自己可读写，然后再重新调用本技能。不要要求用户把 API Key 发送到聊天中。

**安全边界**：API Key 只能保存在技能目录的 `config/.env` 或用户自行配置的环境变量中。不得把密钥写入 `SKILL.md`、脚本、Git、生成文件或任何过程输出。

### 2.3. 依赖安装

本技能需要 Python 3.8+ 和 requests 库。请运行以下命令：

```bash
   pip install requests
```

## 3. 使用方法

### 3.1. 命令行调用

调用方式为**python脚本**调用，如：
```bash
python main.py <ocrType> <filePath>
```
`ocrType`和`filePath`为转化类型参数和本地文件地址参数，执行时更换为实际参数。

技能安装后，请以技能安装目录下的脚本（`main.py`）位置为准。以安装的`.claude`技能为例：
```bash
python .claude/skills/doc-converter/scripts/main.py PDF_TO_WORD /path/to/test.pdf
```

### 3.2. 参数说明

1. `ocrType`: 转化类型，支持的转化类型包含：

| ocrType        | 输入类型  | 输出类型  | 备注                                     |
|:---------------|:------|:------|:---------------------------------------|
| PDF_TO_WORD    | PDF   | Word  | 将PDF文件转化为Word文件，默认返回`.docx`文件          |
| PDF_TO_EXCEL   | PDF   | Excel | 将PDF转化为Excel文件，默认返回`.xlsx`文件           |
| PDF_TO_IMAGE   | PDF   | 图片    | 将PDF文件转化为图片，图片默认返回`.png`图片，多页则转化为多个图片  |
| IMAGE_TO_WORD  | 图片    | Word  | 将图片转化为Word文件，默认返回`.docx`文件             |
| IMAGE_TO_PPT   | 图片    | PPT   | 将图片转化为PPT文件，默认返回`.pptx`文件              | 
| IMAGE_TO_EXCEL | 图片    | Excel | 将图片转化为Excel文件，默认返回`.xlsx`文件            |                           
| IMAGE_TO_PDF   | 图片    | PDF   | 将图片转化为PDF文件                            |
| WORD_TO_PDF    | Word  | PDF   | 将Word文件转化为PDF文件                        |
| WORD_TO_IMAGE  | Word  | 图片    | 将Word文件转化为图片，图片默认返回`.png`图片，多页则转化为多个图片 |
| EXCEL_TO_PDF   | Excel | PDF   | 将Excel文件转化为PDF文件                       |

2. `filePath`：待转化文件的本地绝对路径。

## 4. 在 AI 对话中使用

在下列场景中，需要根据用户的描述触发本技能：
1. 用户上传本地文件至Agent，或用户引用本地文件，并提问：
   - “帮我将这份PDF转化成Word文件”
   - “将这张图片转换成PPT文件”
   - “请将这个Excel转换成图片”
2. 用户明确告知本地文件路径，并提问：
   - “帮我将这份PDF文件转化为Excel，文件在 /Users/name/Downloads/id.pdf”
   - “将我的 /Users/name/Downloads/fapiao.jpg 文件转换为PDF”
   - “请将我本地的Word文件转换为图片，文件位于：/Users/name/Desktop/text.docx”

> **触发边界说明**：AI仅对用户明确要求对文件（包括图片、Word、Excel、PPT、PDF文件）进行转换（转化、转成、变成等关键词）时调用本技能。
> 调用本技能前应向用户说明：用户指定的文件将上传至**SCNet 文档格式转化服务器**进行识别。

## 5. 数据使用与保留

- 本技能仅将用户指定的文件上传至 SCNet API 进行识别，不会本地持久化保存输入文件。
- 识别结果为转换后的文件，文件将会统一保存至用户本地目录`~/.scnet-agent-files/`下，供用户获取。
- 具体的数据处理、保留和隐私政策以 SCNET 服务方（https://www.scnet.cn）公示为准。

### 5.1. 输出结果

执行python程序（`main.py`）后，程序将会向控制台标准输出信息：
- 程序执行过程中会向**sys.stderr**输出过程信息和警告信息，AI Agent可以作为过程输出参考；
- 程序执行成功、执行失败、执行中断时，会向**sys.stdout**标准输出JSON信息，该JSON信息为统一格式：

**执行成功示例**：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "ocrType": "PDF_TO_WORD",
    "convertFiles": [
      "/User/name/.scnet-agent-files/<taskId>/convert.docx"
    ]
  }
}
```
如果是转化为图片，`convertFiles`中会包含多个文件路径。

**执行成功示例**：

```json
{
  "code": 1,
  "message": "当前转化任务执行失败：网络访问不通，请稍后再试"
}
```
