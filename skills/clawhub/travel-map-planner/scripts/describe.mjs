// 技能自描述：一次输出环境、可用命令、内容层 schema 与必 FAIL 规则。
// 目的是让 Agent 不必读源码、不必摸软链与 argv——实测南宁单为此花掉 127 秒 ＋ 17 条命令 ＋ 2 个探针。
// 只输出「必 FAIL 的结构性规则」，不输出高歧义 WARN 词表：
// 后者会诱导 Agent 为过闸绕词，实测曾把官方称号「国家级夜间文化和旅游消费集聚区」删成失真。
import { realpathSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

export function describe() {
  return {
    skillRoot: realpathSync(ROOT),
    node: process.version,
    howToRun: `cd ${realpathSync(ROOT)} 后执行下列命令；或用绝对路径 node ${join(realpathSync(ROOT), "scripts", "<脚本>.mjs")}`,
    commands: {
      "amap.mjs city <城市>": "城市 → adcode 与中心点",
      'amap.mjs search "词1@2" "词2@2" --city X --json': "批量策展核实，一次查完",
      'amap.mjs leg <A> <B> | leg "A>B" "C>D" --city X': "单段/多段全方式真实对照 ＋ contentKey",
      "trip.mjs --city X --days N --points … --emit-content-stub --out DIR": "多日：一轮出 data/html/md ＋ 内容层骨架（零浏览器）",
      "citywalk.mjs --city X --points … --emit-content-stub --out DIR": "单日：同上",
      "trip.mjs … --content <内容层.json> --out DIR": "补完内容层后出终版，末尾自动跑静态自检",
      "trip.mjs … --hubs \"站1;站2\" --lodging \"地铁站\" --emit-content-stub": "同一轮预填返程与住宿锚点（只填 _measured，mode 留空由你核验后选）",
      "trip.mjs … --plan-only": "只看分组与代价，0 产物；对输入顺序完全不变，最多跑一次",
    },
    contentSchema: {
      overview: { lead: "string 行程整体导语", points: "[{label,text}] 要点" },
      "points[poiId]": {
        intro: "string 人文来历（须附 sources）",
        why: "string 为什么排它（须附 sources）",
        officialTags: "string[] 只能来自高德详情页实测；拿不到就留空并标注未核实",
        tags: "string[] 自撰看点词，页面单独标注",
        sources: "[{title,url}] 可核验来源，红线：不可省",
        stayMinutes: "number 建议停留",
        insideMeters: "number 景区内部步行量估算（接口无此数据，需自行估）",
        bestTime: "string 最佳时段",
        constraints: "[{kind,text,source,checkedAt,…}] 硬约束：闭馆日/预约/停止入园/门票/禁行",
        gate: "{entry:{lng,lat,name},exits:[…]} 单向景区门点；不给则脚本自动取接口 entrances/exits。偏移大且属步行簇想回落中心点时，用 _gateHint.center 同时填 gate.entry 与 gate.exits——只填 entry 会残留接口旧出口",
        photo: 'string 图片 URL；写 "" 可合法隐藏坏图（目视确认拍的不是本体时），不要手改产物',
      },
      "legs[起点POI>终点POI]": {
        mode: "留空＝按距离自动选；填了才标「推荐」且必须给 reason",
        reason: "string 推荐理由（须联网核验现实禁行/单向/停运）",
        sources: "[{title,url}]",
        _measured: "机器实测的各方式距离时长票价，可直接引用（注意 depart/measuredAt 时效）",
      },
      meals: "[{slot,minutes,area,text,afterId?}] slot 取 早餐/午餐/晚餐/夜宵",
      lodging: "[{area,anchorPoi,why}] anchorPoi 必须是真实交通节点名（地铁站/枢纽），不要给片区质心",
      returnTrip: "[{to,mode,minutes,note,checkedAt}]",
      checklist: "[{text,source,checkedAt}]",
      planB: "[{when,swap,why}]",
      budget: "[{item,low,high,unit?,note,source?,checkedAt?}] low/high 为区间上下界，unit 默认元",
      cityTransit: "{lines:[{line,use,exit?,source?,checkedAt?}],note?} 市内地铁与接驳",
    },
    mealSlotClock: { 早餐: "08:00", 午餐: "11:30", 晚餐: "17:30", 夜宵: "21:00" },
    hardRules: [
      "内容层任何字段禁写天序/站序：Day N、第N天、第N站、第X天、上一站/下一站 —— 站序随重跑变化，写了必然过期",
      "人文叙述禁相对天数词：次日/隔天/前一天/头一天/最后一天（planB 的「改约次日」属正当写法，豁免）",
      "文本里的 X→Y 必须是本次真实相邻边，写反或臆造直接 FAIL",
      "legs 键必须是本次真实相邻段，否则成孤儿键静默失效",
      "面向用户的正文不得出现 --xxx 之类 CLI 参数",
      "产物 .html/.md/.data.json 只读，严禁手改；要改就改内容层或模板后重生成",
    ],
    notScriptable: [
      "开放时间/门票/闭馆：高德纯 HTTP 接口的 price/deepinfo/traffic/poiclosed 实测恒为空，必须联网核验",
      "intro/why 的人文撰写与 sources 可核验来源：技能诚信红线，不可省",
      "insideMeters：接口无此数据；用 shape_region bbox 代理实测误差 0.7–6.3 倍，不可用",
      "策展（选哪几个经典点）：世界知识",
    ],
    boundaries: [
      "默认流全程零浏览器；静态自检输出 STATIC-OK（仅静态规则，未验浏览器渲染），不等于全量 PASS",
      "规划器对输入顺序完全不变，不要试变体、不要为降距离删点、不要 import 技能内部模块自行搜索",
      "用户点名的点绝不替换、绝不跳过；超容量的点显式列入 dropped",
    ],
  };
}

const argv = process.argv.slice(2);
const isCli = (() => {
  if (!process.argv[1]) return false;
  try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; }
})();
if (isCli) {
  const d = describe();
  if (argv.includes("--env-only")) {
    console.log(JSON.stringify({ skillRoot: d.skillRoot, node: d.node, howToRun: d.howToRun, scriptsPresent: ["amap.mjs", "trip.mjs", "citywalk.mjs", "static-check.mjs"].filter((f) => existsSync(join(HERE, f))) }, null, 2));
  } else {
    console.log(JSON.stringify(d, null, 2));
  }
}