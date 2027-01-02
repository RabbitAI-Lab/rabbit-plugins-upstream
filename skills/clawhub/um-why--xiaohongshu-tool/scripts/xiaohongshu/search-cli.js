#!/usr/bin/env node

const search = require("../api/search");
const utils = require("../utils/utils");
const validator = require("../validate/keyword");
const { buildHelp } = require("../utils/args");
const { commonTaskFlags } = require("../utils/cliFlags");
const { runCommand, CliFail } = require("../utils/runCommand");

const SCHEMA = {
  flags: {
    "--keyword": {
      alias: "-k",
      key: "keyword",
      type: "string",
      desc: "搜索关键词（与 --id 二选一）",
    },
    "--type": {
      alias: "-t",
      key: "type",
      type: "number",
      default: 0,
      transform: (v) => Number(v),
      desc: "内容类型, 0: 全部(默认), 1: 视频, 2: 图文",
    },
    "--sort": {
      alias: "-s",
      key: "sort",
      type: "number",
      default: 0,
      transform: (v) => Number(v),
      desc: "排序规则, 0: 综合(默认), 1: 最新, 2: 最多点赞, 3: 最多评论, 4: 最多收藏",
    },
    "--time": {
      alias: "-i",
      key: "time",
      type: "number",
      default: 0,
      transform: (v) => Number(v),
      desc: "发布时间, 0: 全部(默认), 1: 一天内, 2: 一周内, 3: 半年内",
    },
    "--limit": {
      alias: "-l",
      key: "limit",
      type: "number",
      default: 16,
      transform: (v) => Number(v),
      desc: "搜索数量, 1-10000；包月现行最多 16（历史包月或可至 40）",
    },
    ...commonTaskFlags(),
  },
  positionalKey: "keyword",
};

function printHelp() {
  process.stderr.write(
    buildHelp(SCHEMA, "node scripts/xiaohongshu/search-cli.js <关键词> [选项]", [
      'node scripts/xiaohongshu/search-cli.js --keyword "露营装备"',
      "node scripts/xiaohongshu/search-cli.js --keyword 露营装备 --type 2 --sort 2 --time 2 --limit 16",
      `node scripts/xiaohongshu/search-cli.js --json-args "{\"keyword\":\"露营装备\",\"sort\":2,\"limit\":16}"`,
      "node scripts/xiaohongshu/search-cli.js --id 00000000-0000-4000-8000-000000000000",
    ]) +
      "\r\n\r\n注意:\r\n" +
      "  - 关键词 1-50 个字符，不能是链接，不含 < > \" '\r\n" +
      "  - 类型、排序、时间和数量若不在允许范围内，命令会直接失败，不会改成默认值后继续搜索\r\n" +
      "  - 数量 1-10000；包月现行最多 16（历史包月或可至 40），超限返回 PLAN_LIMIT\r\n" +
      "  - 超时或任务失败后续查只用 --id <任务uuid>，不要再带关键词\r\n" +
      "  - 关键词以 - 开头时写成 --keyword=-AI，或 --dry-run -- -AI。`--` 之后不能再跟 --dry-run / --save 等选项\r\n",
  );
}

runCommand({
  name: "search",
  schema: SCHEMA,
  printHelp,
  failLabel: "搜索失败",
  createOk: "搜索任务创建成功, 正在搜索中...",
  prepare(parsed) {
    let { keyword, type, sort, time, limit } = parsed;
    if (keyword === undefined || String(keyword).trim() === "") {
      throw new CliFail("INVALID_ARGS", "缺少必填参数: --keyword (-k)", 2, {
        command: "search",
      });
    }
    const keywordRaw = keyword;

    utils.printInfo(`原始关键词: ${keywordRaw}`);
    keyword = validator.normalizeKeyword(keyword);
    if (!validator.isKeywordValid(keyword)) {
      throw new CliFail(
        "INVALID_KEYWORD",
        "关键词不合法: 需 1-50 个字符, 不能是链接, 不含 < > \" '",
        1,
        {
          command: "search",
          keyword_raw: keywordRaw,
          keyword,
          type,
          sort,
          time,
          limit,
        },
        { stderr: false },
      );
    }
    utils.printInfo(`清洗后关键词: ${keyword}`);
    try {
      [type, sort, time, limit] = validator.assertSearchOptions(
        type,
        sort,
        time,
        limit,
      );
    } catch (error) {
      throw new CliFail("INVALID_ARGS", error.message, 2, {
        command: "search",
        keyword_raw: keywordRaw,
        keyword,
        type,
        sort,
        time,
        limit,
      });
    }
    utils.printInfo(
      `内容类型: ${type}, 排序规则: ${sort}, 发布时间: ${time}, 数量: ${limit}`,
    );

    return {
      request: {
        command: "search",
        keyword_raw: keywordRaw,
        keyword,
        type,
        sort,
        time,
        limit,
      },
      ctx: { keyword, type, sort, time, limit },
    };
  },
  create(token, prepared) {
    const { keyword, type, sort, time, limit } = prepared.ctx;
    return search.createSearchTask(token, keyword, type, sort, time, limit);
  },
  getById(token, id) {
    return search.getSearchTask(token, id);
  },
  isEmpty(results) {
    return !Array.isArray(results) || results.length === 0;
  },
  emptyMessage: "没有找到匹配的笔记",
  successMessage: "搜索任务完成",
  logFilename(prepared, startTime) {
    if (prepared.ctx && prepared.ctx.resume) {
      return `${startTime}_${prepared.request.id}_search.json`;
    }
    const { keyword, type, sort, time, limit } = prepared.ctx;
    return `${startTime}_${keyword}_${type}_${sort}_${time}_${limit}_search.json`;
  },
  stderrMessage(_prepared, _results, envelope) {
    return `搜索任务完成, 共返回 ${envelope.results.length} 条结果`;
  },
});
