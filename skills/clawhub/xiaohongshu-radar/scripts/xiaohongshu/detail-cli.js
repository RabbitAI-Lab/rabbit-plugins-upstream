#!/usr/bin/env node

const detail = require("../api/detail");
const utils = require("../utils/utils");
const validator = require("../validate/url");
const { buildHelp } = require("../utils/args");
const { commonTaskFlags } = require("../utils/cliFlags");
const { runCommand, CliFail } = require("../utils/runCommand");

const SCHEMA = {
  flags: {
    "--url": {
      alias: "-u",
      key: "url",
      type: "string",
      desc: "笔记链接或笔记 id（与 --id 二选一）",
    },
    ...commonTaskFlags(),
  },
  positionalKey: "url",
};

const URL_MESSAGE =
  "无法识别笔记链接。支持: https://www.xiaohongshu.com/explore/{id}、https://www.xiaohongshu.com/discovery/item/{id}、https://xhslink.com/o/*、https://xhslink.cn/o/*、https://xhslink.com/m/*、https://xhslink.cn/m/*，或 24 位笔记 id";

function printHelp() {
  process.stderr.write(
    buildHelp(SCHEMA, "node scripts/xiaohongshu/detail-cli.js <笔记链接>", [
      'node scripts/xiaohongshu/detail-cli.js --url "https://www.xiaohongshu.com/explore/xxx"',
      "node scripts/xiaohongshu/detail-cli.js --url 6a0123456789abcdef012345",
      `node scripts/xiaohongshu/detail-cli.js --json-args "{\"url\":\"https://www.xiaohongshu.com/explore/xxx\"}"`,
      "node scripts/xiaohongshu/detail-cli.js --id 00000000-0000-4000-8000-000000000000",
    ]) +
      "\r\n\r\n注意:\r\n" +
      "  - 这是笔记链接，不是博主主页链接\r\n" +
      "  - 支持 explore / discovery/item / xhslink 短链 / 24 位笔记 id；可整段粘贴 App 分享文案，自动抽链\r\n" +
      "  - 详情不返回评论；评论请使用 comment-cli.js\r\n" +
      "  - 超时或任务失败后续查只用 --id <任务uuid>，不要再带链接\r\n",
  );
}

runCommand({
  name: "detail",
  schema: SCHEMA,
  printHelp,
  failLabel: "获取详情失败",
  createOk: "详情任务创建成功, 正在获取中...",
  prepare(parsed) {
    let { url } = parsed;
    if (url === undefined || String(url).trim() === "") {
      throw new CliFail("INVALID_ARGS", "缺少必填参数: --url (-u)", 2, {
        command: "detail",
      });
    }
    const urlRaw = url;

    utils.printInfo(`原始链接: ${urlRaw}`);
    if (!validator.isDetailUrl(url)) {
      throw new CliFail("INVALID_URL", URL_MESSAGE, 1, {
        command: "detail",
        url_raw: urlRaw,
      });
    }
    url = validator.normalizeUrl(url);
    utils.printInfo(`规范后的链接: ${url}`);

    return {
      request: { command: "detail", url_raw: urlRaw, url },
      ctx: { url },
    };
  },
  create(token, prepared) {
    return detail.createDetailTask(token, prepared.ctx.url);
  },
  getById(token, id) {
    return detail.getDetailTask(token, id);
  },
  isEmpty(results) {
    return !results;
  },
  emptyMessage: "没有找到匹配的笔记",
  successMessage: "详情任务完成",
  logFilename(prepared, startTime) {
    if (prepared.ctx && prepared.ctx.resume) {
      return `${startTime}_${prepared.request.id}_detail.json`;
    }
    return `${startTime}_${validator.url2Name(prepared.ctx.url)}_detail.json`;
  },
  stderrMessage: "详情任务完成, 已返回结果",
});
