#!/usr/bin/env node

const post = require("../api/post");
const utils = require("../utils/utils");
const validator = require("../validate/url");
const { assertIntegerRange } = require("../validate/keyword");
const { buildHelp } = require("../utils/args");
const { commonTaskFlags } = require("../utils/cliFlags");
const { runCommand, CliFail } = require("../utils/runCommand");

const SCHEMA = {
  flags: {
    "--url": {
      alias: "-u",
      key: "url",
      type: "string",
      desc: "博主主页链接或 user_id（与 --id 二选一）",
    },
    "--limit": {
      alias: "-l",
      key: "limit",
      type: "number",
      default: 0,
      transform: (v) => Number(v),
      desc: "笔记数量, 0-10000；包月现行最多 16（历史或可至 30）；0 表示只取博主信息和互动数据",
    },
    ...commonTaskFlags(),
  },
  positionalKey: "url",
};

const URL_MESSAGE =
  "无法识别博主主页链接。支持: https://www.xiaohongshu.com/user/profile/{user_id}、https://xhslink.com/o/*、https://xhslink.cn/o/*、https://xhslink.com/m/*、https://xhslink.cn/m/*，或 24 / 29 位 user_id";

function printHelp() {
  process.stderr.write(
    buildHelp(
      SCHEMA,
      "node scripts/xiaohongshu/post-cli.js <博主主页链接> [选项]",
      [
        'node scripts/xiaohongshu/post-cli.js --url "https://www.xiaohongshu.com/user/profile/xxx"',
        'node scripts/xiaohongshu/post-cli.js --url "https://www.xiaohongshu.com/user/profile/xxx" --limit 16',
        `node scripts/xiaohongshu/post-cli.js --json-args "{\"url\":\"https://www.xiaohongshu.com/user/profile/xxx\",\"limit\":16}"`,
        "node scripts/xiaohongshu/post-cli.js --id 00000000-0000-4000-8000-000000000000",
      ],
    ) +
      "\r\n\r\n注意:\r\n" +
      "  - 这是博主主页链接，不是笔记链接\r\n" +
      "  - 支持 user/profile / xhslink 短链 / 24 或 29 位 user_id；可整段粘贴 App 分享文案，自动抽链\r\n" +
      "  - 不传 --limit 时默认为 0，只返回博主信息和互动数据\r\n" +
      "  - 数量 0-10000；包月现行最多 16（历史或可至 30；0 = 只要博主互动数据），超限返回 PLAN_LIMIT\r\n" +
      "  - 数量若不在 0-10000，命令会直接失败，不会改成默认值后继续请求\r\n" +
      "  - 超时或任务失败后续查只用 --id <任务uuid>，不要再带链接\r\n",
  );
}

function isEmptyPost(task) {
  if (!task || typeof task !== "object") return true;
  const hasNotes = Array.isArray(task.note) && task.note.length > 0;
  const hasUser = task.user && Object.keys(task.user).length > 0;
  return !hasNotes && !hasUser;
}

runCommand({
  name: "post",
  schema: SCHEMA,
  printHelp,
  failLabel: "获取博主笔记失败",
  createOk: "博主笔记任务创建成功, 正在获取中...",
  prepare(parsed) {
    let { url, limit } = parsed;
    if (url === undefined || String(url).trim() === "") {
      throw new CliFail("INVALID_ARGS", "缺少必填参数: --url (-u)", 2, {
        command: "post",
      });
    }
    const urlRaw = url;

    utils.printInfo(`原始链接: ${urlRaw}`);
    if (!validator.isProfileUrl(url)) {
      throw new CliFail("INVALID_URL", URL_MESSAGE, 1, {
        command: "post",
        url_raw: urlRaw,
      });
    }
    url = validator.normalizeUrl(url);
    utils.printInfo(`规范后的链接: ${url}`);
    try {
      limit = assertIntegerRange(limit, 0, 10000, "笔记数量 limit");
    } catch (error) {
      throw new CliFail("INVALID_ARGS", error.message, 2, {
        command: "post",
        url_raw: urlRaw,
        url,
        limit,
      });
    }
    utils.printInfo(`笔记数量限制: ${limit}`);

    return {
      request: { command: "post", url_raw: urlRaw, url, limit },
      ctx: { url, limit },
    };
  },
  create(token, prepared) {
    const { url, limit } = prepared.ctx;
    return post.createPostTask(token, url, limit);
  },
  getById(token, id) {
    return post.getPostTask(token, id);
  },
  isEmpty: isEmptyPost,
  emptyMessage: "没有找到匹配的博主或笔记",
  successMessage: "博主笔记任务完成",
  logFilename(prepared, startTime) {
    if (prepared.ctx && prepared.ctx.resume) {
      return `${startTime}_${prepared.request.id}_post.json`;
    }
    return `${startTime}_${validator.url2Name(prepared.ctx.url)}_post.json`;
  },
  stderrMessage(prepared, results) {
    const noteCount = Array.isArray(results.note) ? results.note.length : 0;
    const hasUser = Boolean(results.user && Object.keys(results.user).length);
    return `博主笔记任务完成, 笔记 ${noteCount} 条${hasUser ? ", 含博主信息" : ""}`;
  },
});
