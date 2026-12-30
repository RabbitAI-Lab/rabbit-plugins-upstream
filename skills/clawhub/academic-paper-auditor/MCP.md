# Academic Paper Auditor 2.0 · Crossref

## 中文

保留原有 62 项审查。可选工具 `audit_references` 使用本地 Node.js 进程，通过标准输入输出（stdio）与支持该方式的 MCP 客户端通信。只上传 Skill ZIP 不会启动此工具。无需购买 API 额度。未连接工具仍可使用原有审查流程。

1. 从 [GitHub Releases](https://github.com/yangfan135/academic-paper-auditor/releases) 下载 v2.0.0 源码 ZIP，解压到固定目录。安装 Node.js 22.14+ 或 24 LTS，确认终端中 `node -v` 可用。
2. 把下面的配置合并进客户端的 MCP 设置，保留已有服务器，并将路径替换为解压后的实际绝对路径。Windows 可用正斜杠。若客户端要求单独填写，命令填 node，参数填脚本绝对路径。
3. 重启客户端，确认工具列表中出现 audit_references。用下方示例验证，第一条应匹配，第二条题名和年份应提示复核。若客户端仅支持远程 URL，请继续用基础版。
4. 使用示例：“请按原编号核对文末参考文献。只联网查询已发表文献的 DOI，列出差异、未核实项和来源。另行检查原文能否支持引用观点。”

## English

Extract the v2.0.0 source archive. Install Node.js 22.14+ or 24 LTS. Merge this entry into a local stdio MCP client, substituting the absolute script path. Restart and check for `audit_references`. No npm packages or API keys required. A standalone skill import does not run the server. URL-only clients cannot run this local version.

```json
{
  "mcpServers": {
    "academic-paper-auditor": {
      "command": "node",
      "args": ["C:/Tools/academic-paper-auditor/auditor.mjs"]
    }
  }
}
```

### Example tool arguments / 工具参数

```json
{
  "references": [
    {"doi":"10.1080/02602938.2018.1463354","title":"The development of student feedback literacy: enabling uptake of feedback","year":2018,"firstAuthor":"Carless"},
    {"doi":"10.1080/02602938.2018.1463354","title":"Deliberately incorrect test title","year":1998}
  ]
}
```

One call accepts 1–20 items. Only doi is required. Supply the first author's family name, full journal title and integer year when available. Compare all available metadata. Send clean DOIs without citation punctuation. Use separate batches for larger lists. The sample deliberately reuses one DOI with altered metadata. Run offline tests from the extracted folder with `node --test auditor.test.mjs`.

| Status | 中文 | Interpretation |
|---|---|---|
| matched | 所填字段一致 | Only supplied fields matched. Print and online years are both accepted. |
| doi_only | 仅查到 DOI | Registration only |
| review | 字段有差异 | Inspect differences manually, including abbreviations, translations and typography |
| incomplete | 数据库缺字段 | Some supplied fields could not be checked |
| invalid_doi / check_trailing_punctuation | 检查格式与末尾标点 | Check the input |
| not_in_crossref | Crossref 未收录或 DOI 有误 | Check the publisher or another registration agency |
| service_busy / deferred | 服务繁忙或本批暂缓 | Wait before retrying |
| unavailable / unverified_response | 请求失败或返回记录不符 | Unverified, retry later |

index 为批内序号，duplicateOf 指向同批首次出现的位置。重复 DOI 共用查询结果，各条分别比对。差异不等于错误。题名、期刊名和姓氏按大小写及标点归一化比较，近似题名、缩写及译名可能需要复核。未查询到不等于虚构。无 DOI、卷期页码、完整作者名单、撤稿状态、全文及引文支持度需另查。

**Privacy / 隐私** · Only public DOIs are sent by this tool to [Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/), which also sees ordinary network metadata such as IP address. The local tool does not write queries to disk. The host client may retain inputs. Do not include manuscript text or confidential identifiers. Returned records are untrusted data. This is a metadata check, not a claim-support assessment.

工具仅向 Crossref 发送待核验的公开 DOI 和常规网络请求信息，不写入本地查询日志。客户端可能保留输入。请勿提交未公开标识符或稿件正文。
