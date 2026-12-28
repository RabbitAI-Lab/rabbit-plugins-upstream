---
name: zzrPostman调用
description: 在 FR24 测试环境自动登录 OMS、B2B、商家后台并调用 HTTP 接口，返回请求参数、解密后的响应和 traceId。适用于“zzrPostman调用”“帮我调一下这个接口”“用 postman 发个请求”“登录后调用 order/b2b/openPlatform 接口”，也供 zzr测试自动化 等技能复用。
---

# zzrPostman调用

脚本：`scripts/zzr-postman.js`（相对本技能目录，只需 Node.js 22+）。所有命令输出 JSON，失败时退出码为 1。

## 配置

- 配置文件：`~/.zzr-postman/config.json`。不存在时执行 `init` 生成。
- 账号密码由用户自己填写。不要读取、打印或在对话中索要密码和 `totpSecret`，用 `status` 检查是否已配置。
- 三类登录：
  - `oms`：系统登录（order 等），账号 + 密码 + 谷歌动态验证码。
  - `b2b`：B2B 登录，账号 + 密码。
  - `openPlatform`：商家后台登录，账号 + 密码。
- 密码填明文，脚本会按登录协议做 MD5。若用户填的已经是 MD5 值，设置 `passwordIsMd5: true`。
- 动态验证码：需要登录时向用户要当前六位验证码，通过 `--code` 传入，不要写进配置。用户也可自行在 `totpSecret` 填写验证器密钥，由脚本自动生成。
- `gray` 会作为 `gray` 请求头发给业务接口，可用 `--gray` 临时覆盖。
- 只允许调用 `env` 对应的测试环境域名。

## 常用命令

```powershell
$zp = "$HOME\.cursor\skills\zzrPostman调用\scripts\zzr-postman.js"
node $zp status
node $zp login oms --code 123456
node $zp call order POST /order/pageData --form page.currentPage=1 --form page.pageSize=10
node $zp call b2b POST /purchaseOrder/search --form currentPage=1 --form pageSize=10
node $zp call openPlatformOrder POST /order/xxx --json "@body.json"
node $zp call --request request.json --out result.json
node $zp call order --collection api.postman_collection.json --name 列表 --var taskId=1
node $zp smoke all --code 123456
node $zp logout all
```

## 调用流程

1. 根据用户描述或 Controller 源码确定服务、方法和路径。
2. 判断参数形式：
   - 方法参数没有 `@RequestBody`：用 `--form`（POST）或 `--query`（GET）。嵌套对象写成 `page.currentPage`。
   - 有 `@RequestBody`：用 `--json @文件`，避免 PowerShell 转义问题。
3. B2B 和 openPlatform 的接口路径会自动补 `.do`。
4. 调用会改变业务数据的接口前，确认用户明确要求执行该操作。
5. 登录会话缓存在 `~/.zzr-postman/sessions.json`。后续请求先复用缓存，只有会话失效时才续期或重新登录。不要在每次调用前执行 `login`。B2B 和商家后台的请求签名与响应解密由脚本处理。
6. 登录失败时不要反复重试，避免账号被锁。按返回的 `error` 提示用户处理。

## 请求文件

供其他技能批量调用。可以是单个对象或数组。

```json
{
  "service": "order",
  "method": "POST",
  "path": "/order/pageData",
  "query": {},
  "form": { "page.currentPage": 1, "page.pageSize": 10 },
  "headers": {},
  "gray": "zzr"
}
```

`form`、`json`、`raw` 三选一。可选字段：`auth`、`noAuth`、`code`、`timeoutMs`、`contentType`（配合 `raw`）。

## 返回结果

- `ok`：HTTP 为 2xx，且响应没有 `code` 或 `code` 为 0。
- `request`：实际发出的方法、地址、请求头和请求体，凭证已隐藏。
- `response.status`、`code`、`errMsg`、`ms`、`body`：响应内容。超出安全范围的长整数会保留为字符串。
- `response.traceId`：可用于到测试服务器日志中检索本次请求。
- `stage`：失败阶段，如 `config`、`login`、`network`。

## 扩展服务

在 `services` 中新增一项即可复用已有登录：

```json
"bill": { "host": "bill", "auth": "oms" }
```

`host` 会拼成 `https://<host>-<env>.flightroutes24.com`。需要后缀时加 `"suffix": ".do"`，固定请求头或 Cookie 用 `headers`、`cookies`。同一类登录要换账号时，在 `auth` 中新增一项并写明 `type`，调用时用 `--auth` 指定。

## 限制

暂不支持 multipart 文件上传和二进制下载。修改脚本后运行 `node --test scripts/test.js`。
