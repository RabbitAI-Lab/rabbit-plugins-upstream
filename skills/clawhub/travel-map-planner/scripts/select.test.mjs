// select.mjs 纯函数单测。无网络、无浏览器，可离线跑。
// 关键回归基准来自外部评审给的 8 点反例（真实 POI 坐标），必须先立基准再改算法。
// 运行：node select.test.mjs

import {
  isStop, coreName, bboxOf, bboxContains, sameEntity,
  heatThreshold, buildPool, capacitatedGroups, balancedCaps, planDays, anchorCategories, chainLength, annotateClose, buildTimeline, dayLoad, adoptedLeg, walkMetersOf, dEdge, entryOf, exitsOf, legEndpoints, unitize, expandUnits, canonCmp} from "./select.mjs";
import { withQuery } from "./amap.mjs";
import { contentStub, isPartialContent, budgetHtml, cityTransitHtml, timelineHtml } from "./render.mjs";
import { describe } from "./describe.mjs";
import { etimeSeconds, isReapable } from "./browser.mjs";
import { imageSize, imageFormat } from "./image-size.mjs";
import { photoUrl, hashOf, mainUrlOf, PHOTO_Q } from "./photo-url.mjs";
import { staticHtmlCheck, scanContent, staticMdCheck, softNotes } from "./static-check.mjs";
import * as renderMd from "./render-md.mjs";
import { haversine, nameCoverage } from "./amap.mjs";
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync, existsSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? "  → " + detail : ""}`); }
};
const P = (id, name, lng, lat, reviews, typecode = "110200", shape_region = "") =>
  ({ id, name, lng: String(lng), lat: String(lat), reviews, typecode, shape_region });

// ── 外部评审反例：杭州 8 点真实坐标 ─────────────────────────────
const HZ8 = [
  P("B023B02842", "灵隐寺", 120.101406, 30.240826, 13585),
  P("B023B05MJE", "飞来峰", 120.101101, 30.239119, 3955),
  P("B023B0253E", "曲院风荷", 120.133333, 30.249287, 2185),
  P("B023B023B2", "花港观鱼", 120.139095, 30.230233, 1926),
  P("B023B1E89A", "河坊街", 120.168923, 30.240073, 2507),
  P("B023B14PP8", "南宋御街", 120.169526, 30.240249, 398),
  P("B023B09LKR", "雷峰塔", 120.148849, 30.230934, 6758),
  P("B023B01EE6", "断桥残雪", 120.151347, 30.258151, 8254),
];
const byName = (n) => HZ8.find((p) => p.name === n);
const chainLen = (arr) => arr.reduce((s, p, i) => (i ? s + haversine(arr[i - 1], p) : 0), 0);
const totalCost = (gs) => {
  let s = gs.reduce((a, g) => a + chainLen(g), 0);
  for (let i = 0; i < gs.length - 1; i++) s += haversine(gs[i].at(-1), gs[i + 1][0]);
  return Math.round(s);
};
// 已知更优解（评审给出，实测真实算路日内 11410m/152min，优于旧产出的 15639m/209min）
const KNOWN_GOOD = [
  ["灵隐寺", "飞来峰", "曲院风荷", "断桥残雪"].map(byName),
  ["花港观鱼", "雷峰塔", "南宋御街", "河坊街"].map(byName),
];
const KNOWN_GOOD_COST = totalCost(KNOWN_GOOD);

console.log("\n[1] 统一目标：日内链长 + 跨天转移");
console.log(`  已知更优解直线代价 = ${KNOWN_GOOD_COST}m（作为回归上限）`);
{
  const r = planDays(HZ8, 2, 4);
  const cost = totalCost(r.groups);
  ok("8点/2天 不超容量", r.groups.every((g) => g.length <= 4), r.groups.map((g) => g.length).join("+"));
  ok("8点/2天 无丢点", r.leftover.length === 0 && r.groups.flat().length === 8);
  ok(`代价 ≤ 已知更优解 ${KNOWN_GOOD_COST}m`, cost <= KNOWN_GOOD_COST, `实得 ${cost}m`);
  const maxLeg = Math.max(...r.groups.flatMap((g) => g.slice(1).map((p, i) => haversine(g[i], p))));
  ok("最长单段优于旧产出（旧真实算路 5475m）", maxLeg < 5000, `直线最长段 ${Math.round(maxLeg)}m`);
}

console.log("\n[2] 均衡容量向量：不出现 1 点的天");
{
  ok("6点/3天/cap4 → 2+2+2", JSON.stringify(balancedCaps(6, 3, 4)) === "[2,2,2]", JSON.stringify(balancedCaps(6, 3, 4)));
  ok("9点/4天/cap4 → 3+2+2+2", JSON.stringify(balancedCaps(9, 4, 4)) === "[3,2,2,2]", JSON.stringify(balancedCaps(9, 4, 4)));
  ok("12点/3天/cap4 → 4+4+4", JSON.stringify(balancedCaps(12, 3, 4)) === "[4,4,4]");
  ok("20点/3天/cap4 → 4+4+4（超容量交给 dropped）", JSON.stringify(balancedCaps(20, 3, 4)) === "[4,4,4]");
  const mk = (n) => Array.from({ length: n }, (_, i) => P(`x${i}`, `x${i}`, 120.1 + i * 0.004, 30.2 + (i % 2) * 0.004, 100 + i));
  const r6 = planDays(mk(6), 3, 4);
  ok("6点/3天 实际分组无 1 点的天", r6.groups.every((g) => g.length >= 2), r6.groups.map((g) => g.length).join("+"));
  const r9 = planDays(mk(9), 4, 4);
  ok("9点/4天 实际分组无 1 点的天", r9.groups.every((g) => g.length >= 2), r9.groups.map((g) => g.length).join("+"));
}

console.log("\n[3] 类目判据：排除设施类而非只留风景类");
{
  ok("停车场 150904 非站点", !isStop({ typecode: "150904" }));
  ok("出入口 991400 非站点", !isStop({ typecode: "991400" }));
  ok("道路 190301 非站点", !isStop({ typecode: "190301" }));
  ok("餐饮 050000 是站点（咖啡主题可用）", isStop({ typecode: "050000" }));
  ok("购物 060000 是站点（书店主题可用）", isStop({ typecode: "060000" }));
  ok("科教 140000 是站点（博物馆主题可用）", isStop({ typecode: "140000" }));
  ok("风景 110200 是站点", isStop({ typecode: "110200" }));
}

console.log("\n[4] 同实体：bbox 优先，名称无关不判同");
{
  const su = P("B0FFGQ6OHF", "苏堤", 120.14, 30.24, 254, "190301", "120.135720,30.251746,120.144343,30.228822");
  const suChun = P("B023B02070", "杭州西湖风景名胜区-苏堤春晓", 120.1388, 30.2417, 656, "110000", "120.137898,30.244098,120.139656,30.239223");
  ok("bbox 解析正确", bboxOf(su).w === 120.13572 && bboxOf(su).n === 30.251746);
  ok("苏堤 bbox 完整包含 苏堤春晓", bboxContains(bboxOf(su), bboxOf(suChun)));
  ok("苏堤 与 苏堤春晓 判为同实体", sameEntity(su, suChun, ["杭州西湖风景名胜区"]));
  const a = P("a", "人民公园", 120.10, 30.20, 500, "110101");
  const b = P("b", "人民广场", 120.1005, 30.2005, 400, "110101");
  ok("人民公园/人民广场 仅共享前缀 → 不判同实体（避免误伤）", sameEntity(a, b) === false);
  const c = P("c", "静安寺", 120.10, 30.20, 500);
  const d = P("d", "静安公园", 120.104, 30.204, 400);
  ok("静安寺/静安公园 仅共享前缀 → 不判同实体", sameEntity(c, d) === false);
  const g1 = P("g1", "花港观鱼", 120.10, 30.20, 500);
  const g2 = P("g2", "杭州西湖风景名胜区-花港观鱼", 120.1005, 30.2005, 400);
  ok("名称包含 + 近距 → 判同实体（去重仍生效）", sameEntity(g1, g2, ["杭州西湖风景名胜区"]) === true);
  const e = P("e", "灵隐寺", 120.10, 30.20, 500);
  const f = P("f", "飞来峰", 120.1001, 30.2001, 400);
  ok("名称无关一律不判同实体（哪怕很近）", sameEntity(e, f) === false);
  ok("coreName 剥离本次已知区域名而非硬编码", coreName("杭州西湖风景名胜区-断桥残雪", ["杭州西湖风景名胜区"]) === "断桥残雪");
}

console.log("\n[5] 容器判定必须在 dedup 之后：热门父级不被误杀");
{
  const parent = P("B023B0AC72", "西湖风景区-苏堤", 120.140, 30.240, 1366, "110200", "120.135725,30.251134,120.144728,30.228457");
  const child = P("B023B02070", "杭州西湖风景名胜区-苏堤春晓", 120.1388, 30.2417, 656, "110000", "120.137898,30.244098,120.139656,30.239223");
  const other = P("o", "杭州西湖风景名胜区-断桥残雪", 120.151347, 30.258151, 8254, "110200");
  const r = buildPool([parent, child, other], {
    center: { lng: "120.14", lat: "30.24" }, areaId: null, radius: 5000,
    knownAreas: ["杭州西湖风景名胜区", "西湖风景区"], minGap: 150, ratio: 0.05, floor: 20, need: 3,
  });
  const names = r.pool.map((p) => p.name);
  ok("热门父级「西湖风景区-苏堤」保留", names.some((n) => n === "西湖风景区-苏堤"), names.join(" / "));
  ok("更冷的子级「苏堤春晓」被去重", !names.some((n) => n.includes("苏堤春晓")), names.join(" / "));
}

console.log("\n[6] 热度门限：相对分位以中位数为上限");
{
  const longTail = [{ reviews: 1363 }, { reviews: 215 }, { reviews: 49 }, { reviews: 41 }, { reviews: 30 }, { reviews: 22 }];
  const t = heatThreshold(longTail, 0.05, 20);
  ok("长尾分布下门限不被头部拉高（≤中位数）", t <= 49, `门限 ${t}`);
  ok("绝对下限仍生效", heatThreshold([{ reviews: 1 }, { reviews: 3 }], 0.05, 20) === 20);
  const even = [{ reviews: 5256 }, { reviews: 1926 }, { reviews: 1366 }, { reviews: 583 }, { reviews: 554 }];
  ok("均匀分布下相对分位仍起作用", heatThreshold(even, 0.05, 20) >= 20);
}

console.log("\n[7] 自适应间距：密集街区不过度杀点");
{
  const dense = Array.from({ length: 8 }, (_, i) => P(`d${i}`, `密集点${i}`, 120.1690 + i * 0.0006, 30.2400 + (i % 2) * 0.0006, 300 - i * 10));
  const r = buildPool(dense, {
    center: { lng: "120.169", lat: "30.240" }, areaId: null, radius: 3000,
    knownAreas: [], minGap: 150, ratio: 0.05, floor: 20, need: 5,
  });
  ok("有效间距 < 配置值 150（按尺度缩小）", r.stats.effGap < 150, `effGap=${r.stats.effGap} nnMedian=${r.stats.nnMedian}`);
  ok("密集池保留多数点（≥5）", r.pool.length >= 5, `pool=${r.pool.length}`);
}

console.log("\n[8] 容量硬约束与超容量丢点");
{
  const many = Array.from({ length: 20 }, (_, i) => P(`m${i}`, `点${i}`, 120.1 + i * 0.003, 30.2, 500 - i));
  const r = planDays(many, 3, 4);
  ok("每簇 ≤ cap", r.groups.every((g) => g.length <= 4), r.groups.map((g) => g.length).join("+"));
  ok("超总容量的点进 leftover", r.leftover.length === 20 - 12, `leftover=${r.leftover.length}`);
  ok("无点丢失（分配+丢点=总数）", r.groups.flat().length + r.leftover.length === 20);
}

console.log("\n[9] 名称覆盖校验（输入校验的判据）");
{
  ok("河坊街 → 清河坊步行街 覆盖 100%", nameCoverage("河坊街", "清河坊步行街") === 1);
  ok("断桥残雪 → 杭州西湖风景名胜区-断桥残雪 覆盖 100%", nameCoverage("断桥残雪", "杭州西湖风景名胜区-断桥残雪") === 1);
  ok("雷峰塔 → 雷峰塔景区 覆盖 100%", nameCoverage("雷峰塔", "雷峰塔景区") === 1);
  const bogus = nameCoverage("不存在的地方xyz", "春不满(奥体店)");
  ok("不存在的地方xyz → 春不满(奥体店) 低于 60% 门槛", bogus < 0.6, (bogus * 100).toFixed(0) + "%");
  const alias = nameCoverage("小蛮腰", "广州塔");
  ok("别名「小蛮腰」→「广州塔」会被拒（已知副作用，需 Agent 转述请用户确认）", alias < 0.6, (alias * 100).toFixed(0) + "%");
  ok("空查询覆盖为 0", nameCoverage("", "任意") === 0);
  ok("标点不参与覆盖计算", nameCoverage("雷峰塔", "雷峰塔（景区）") === 1);
}

console.log("\n[10] 同类锚定：首位 ∪ 前K多数");
{
  const mk = (tc, rev) => ({ typecode: tc, reviews: rev });
  const mixed = [mk("061001", 1834), mk("110000", 33), mk("050000", 31), mk("110200", 21), mk("110105", 18)];
  const a1 = anchorCategories(mixed, 5);
  ok("混合类目：保住首位 06 与多数 11", a1.has("06") && a1.has("11"), [...a1].join(","));
  ok("混合类目：排除只出现一次的 05 餐馆", !a1.has("05"), [...a1].join(","));
  const coffee = Array.from({ length: 6 }, (_, i) => mk("050100", 500 - i));
  ok("咖啡全同类 → 锚 {05}", [...anchorCategories(coffee, 5)].join(",") === "05");
  const museum = [mk("140100", 900), mk("140100", 800), mk("140100", 700), mk("110204", 50), mk("140100", 40)];
  ok("博物馆多数 14 → 锚含 14", anchorCategories(museum, 5).has("14"));
  ok("空结果集 → 空锚（调用方回落不过滤）", anchorCategories([], 5).size === 0);
  const few = [mk("110200", 100), mk("110200", 90)];
  ok("不足 K 条也能锚定", [...anchorCategories(few, 5)].join(",") === "11");
}

console.log("\n[11] 单簇（--days 1）必须排链，不走早退");
{
  const four = ["灵隐寺", "飞来峰", "曲院风荷", "断桥残雪"].map(byName);
  const r = planDays(four, 1, 4, { maxLeg: 2000 });
  ok("caps 有值不为 undefined", Array.isArray(r.caps) && r.caps.length === 1, JSON.stringify(r.caps));
  ok("cost 非 0（已实际排链）", r.cost > 0, String(r.cost));
  const naive = chainLength(four);
  const got = chainLength(r.groups[0]);
  ok("链长不劣于输入顺序", got <= naive + 1, `排链 ${Math.round(got)}m vs 输入序 ${Math.round(naive)}m`);
  const optimal = chainLength(["灵隐寺", "飞来峰", "曲院风荷", "断桥残雪"].map(byName));
  ok("链长达到已知最优", got <= optimal + 1, `实得 ${Math.round(got)}m，最优 ${Math.round(optimal)}m`);
}

console.log("\n[12] 城市解析判据为结构性（locres + GL_ 前缀），不枚举 level");
{
  // 纯函数层无法调网络，这里固化判据本身：GL_ 前缀接受、无 level 拒绝
  const accept = (p) => !!(p.adcode && String(p.level || "").startsWith("GL_"));
  ok("地级市 GL_CITY 接受", accept({ adcode: "330100", level: "GL_CITY" }));
  ok("直辖市 GL_PROVINCE 接受", accept({ adcode: "310000", level: "GL_PROVINCE" }));
  ok("县级市 GL_DISTRICT 接受（大理 532901）", accept({ adcode: "532901", level: "GL_DISTRICT" }));
  ok("未来新增 GL_* 级别也接受", accept({ adcode: "999999", level: "GL_NEWLEVEL" }));
  ok("无 level 的普通 POI 拒绝（烟袋斜街）", !accept({ adcode: "110102" }));
  ok("非 GL_ 前缀拒绝", !accept({ adcode: "110102", level: "POI" }));
  ok("无 adcode 拒绝", !accept({ level: "GL_CITY" }));
}


// [12] 实战化新增：近距标注、时间轴冲突、体力预算、URL 拼接
{
  const A = { label: "A", lng: 120, lat: 30 };
  const B = { label: "B", lng: 120.002, lat: 30 };   // 约 193m
  const C = { label: "C", lng: 120.05, lat: 30 };    // 约 4.8km
  const ann = annotateClose([A, B, C]);
  ok("首站无近距标注", ann[0].closeToPrev == null);
  ok("近距站被标注（<600m）", ann[1].closeToPrev != null && ann[1].closeToPrev < 600);
  ok("远距站不标注", ann[2].closeToPrev == null);
  ok("标注不删站不改序", ann.length === 3 && ann.map((x) => x.label).join("") === "ABC");

  // 第二站才会晚到（首站 09:00 出发 + 停留 60 + 段 600 分钟 = 20:00），约束挂在第二站
  const pts = [
    { label: "首站", lng: 120, lat: 30, stayMinutes: 60 },
    { label: "晚到且周一闭馆", lng: 120.01, lat: 30, stayMinutes: 60, constraints: [{ kind: "cutoff", time: "16:30" }, { kind: "closed", weekdays: [1] }] },
  ];
  const legs = [{ minutes: 600, meters: 30000 }];   // 10 小时，必然晚于 16:30
  const late = buildTimeline(pts, legs, "2026-12-18 09:00:00");
  ok("到达晚于停止入园 → 报冲突", late.conflicts.some((c) => c.kind === "cutoff"));
  const mon = buildTimeline(pts, legs, "2026-12-21 09:00:00");   // 周一
  ok("出发日命中闭馆星期 → 报冲突", mon.conflicts.some((c) => c.kind === "closed"));
  const tue = buildTimeline([{ label: "x", lng: 120, lat: 30, stayMinutes: 30, constraints: [{ kind: "closed", weekdays: [1] }] }], [], "2026-12-22 09:00:00");
  ok("非闭馆日不误报", tue.conflicts.length === 0);
  ok("时间轴首站到达=出发时刻", late.rows[0].arrive === "09:00");
  ok("时间轴离站=到达+停留", late.rows[0].leave === "10:00");
  ok("缺 depart 不产时间轴", buildTimeline(pts, legs, "").rows.length === 0);

  // Q6 保护阀：生效月份与清场时刻
  const season = buildTimeline([{ label: "x", lng: 120, lat: 30, stayMinutes: 30,
    constraints: [{ kind: "cutoff", time: "17:00", months: [11, 12, 1, 2, 3] }] }], [], "2026-07-10 09:00:00");
  ok("约束季节与出发月不符 → 告警", season.conflicts.some((c) => c.kind === "season"));
  const inSeason = buildTimeline([{ label: "x", lng: 120, lat: 30, stayMinutes: 30,
    constraints: [{ kind: "cutoff", time: "17:00", months: [11, 12, 1, 2, 3] }] }], [], "2026-12-18 09:00:00");
  ok("在生效月份内不误报", inSeason.conflicts.length === 0);
  const clear = buildTimeline([{ label: "x", lng: 120, lat: 30, stayMinutes: 60,
    constraints: [{ kind: "cutoff", time: "17:00", closeTime: "17:15" }] }], [], "2026-12-18 16:55:00");
  ok("入园早于停止入园但离站晚于清场 → 告警", clear.conflicts.some((c) => c.kind === "clear"));
  ok("清场告警带剩余分钟", clear.rows[0].conflicts.some((t) => t.includes("仅余 20 分钟")));
  const ample = buildTimeline([{ label: "x", lng: 120, lat: 30, stayMinutes: 60,
    constraints: [{ kind: "cutoff", time: "17:00", closeTime: "17:15" }] }], [], "2026-12-18 15:00:00");
  ok("时间充裕不误报清场", ample.conflicts.length === 0);
  // 用餐节点进时间轴
  const withMeal = buildTimeline([{ label: "a", lng: 120, lat: 30, stayMinutes: 60 }, { label: "b", lng: 120.01, lat: 30, stayMinutes: 60 }],
    [{ mode: "walk", meters: 500, minutes: 10 }], "2026-12-18 11:00:00", { meals: [{ slot: "午餐", minutes: 60 }] });
  ok("用餐作为节点插入时间轴", withMeal.rows.some((r) => r.kind === "meal") && withMeal.mealMinutes === 60);

  const walkLeg = { mode: "walk", meters: 3000, minutes: 40, alternatives: [{ mode: "walk", meters: 3000, minutes: 40 }] };
  const load = dayLoad([{ stayMinutes: 120, insideMeters: 4500 }, { stayMinutes: 60, insideMeters: 1500 }], [walkLeg]);
  ok("步行合计含景区内部量", load.walkTotal === 3000 + 6000);
  ok("体力标注内部量已提供", load.insideEstimated === true);
  ok("步数按 0.72m/步换算", load.steps === Math.round(9000 / 0.72));
  ok("总时长含停留", load.totalMinutes === 180 + 40);

  // 步数口径反例：坐车/骑车里程不得冒充步行（评审实测 32km 驾车被标 45000 步）
  const busLeg = { mode: "ride", meters: 4594, minutes: 34, recommend: { mode: "bus" },
    alternatives: [{ mode: "ride", meters: 4594, minutes: 34 }, { mode: "bus", meters: 4758, minutes: 44, walkMeters: 1508 }] };
  const rideLeg = { mode: "ride", meters: 3284, minutes: 27, alternatives: [{ mode: "ride", meters: 3284, minutes: 27 }] };
  const carLeg = { mode: "car", meters: 32000, minutes: 60, alternatives: [{ mode: "car", meters: 32000, minutes: 60 }] };
  ok("采用方式覆盖自动方式", adoptedLeg(busLeg).mode === "bus" && adoptedLeg(busLeg).minutes === 44);
  ok("公交只计换乘接驳步行", walkMetersOf(busLeg) === 1508);
  ok("骑行不产生步行", walkMetersOf(rideLeg) === 0);
  ok("驾车不产生步行", walkMetersOf(carLeg) === 0);
  const mixed = dayLoad([{ stayMinutes: 60, insideMeters: 1000 }], [busLeg, rideLeg, carLeg]);
  ok("混合交通步行只算接驳+内部", mixed.walkTotal === 1508 + 1000);
  ok("混合交通里程分方式单列", mixed.transitMeters === 4758 && mixed.rideMeters === 3284 && mixed.driveMeters === 32000);
  ok("步数不被坐车里程放大", mixed.steps === Math.round(2508 / 0.72));
  const noInside = dayLoad([{ stayMinutes: 60 }], [{ meters: 1000, minutes: 15 }]);
  ok("未给内部量时如实标注", noInside.insideEstimated === false);

  ok("URL 无 ? 用 ? 拼", withQuery("https://x/a", "w=1") === "https://x/a?w=1");
  ok("URL 已有 ? 用 & 拼（双问号 bug）", withQuery("https://x/a?type=pic", "w=1") === "https://x/a?type=pic&w=1");
  ok("空查询串原样返回", withQuery("https://x/a", "") === "https://x/a");

  // Q1 有向门点：入口≠出口时边权有向，缺省退化对称
  const P = { label: "P", lng: 120, lat: 30 };
  const Q = { label: "Q", lng: 120.01, lat: 30 };
  ok("无门点时退化为对称距离", Math.abs(dEdge(P, Q) - dEdge(Q, P)) < 1e-6);
  const oneWay = { label: "单向景区", lng: 120.005, lat: 30,
    gate: { entry: { lng: 120.0, lat: 30 }, exits: [{ lng: 120.01, lat: 30 }] } };
  ok("单向景区：出口侧接下一站更近", dEdge(oneWay, Q) < dEdge(Q, oneWay));
  ok("入口取 gate.entry", entryOf(oneWay).lng === 120.0);
  ok("出口取 gate.exits", exitsOf(oneWay)[0].lng === 120.01);
  const ep = legEndpoints(oneWay, Q);
  ok("算路端点用出口→入口", ep.from.lng === 120.01 && ep.to.lng === 120.01);
  ok("接口 entrances 也能当门点", entryOf({ lng: 120, lat: 30, entrances: [{ lng: 120.002, lat: 30 }] }).lng === 120.002);

  // 联游组配额：近距合并计数但点不丢
  const near = [{ label: "a", lng: 120, lat: 30 }, { label: "b", lng: 120.0005, lat: 30 }, { label: "c", lng: 120.05, lat: 30 }];
  const u = unitize(near);
  ok("近距点合成一个配额单位", u.length === 2);
  ok("联游组保留全部成员", u[0].members.length === 2 && u[0].unitSize === 2);
  ok("展开后点序与点数不变", expandUnits([u]).flat().map((p) => p.label).join("") === "abc");
  ok("远距点不合并", unitize([{ label: "x", lng: 120, lat: 30 }, { label: "y", lng: 120.05, lat: 30 }]).length === 2);
  // 停留上限：近距但双巨无霸不得合并（故宫+景山反例）
  const big = [{ label: "故宫", lng: 120, lat: 30, stayMinutes: 210 }, { label: "景山", lng: 120.001, lat: 30, stayMinutes: 60 }];
  ok("近距但停留超上限不合并", unitize(big).length === 2);
  const small = [{ label: "a", lng: 120, lat: 30, stayMinutes: 20 }, { label: "b", lng: 120.001, lat: 30, stayMinutes: 15 }];
  ok("近距且停留短才合并", unitize(small).length === 1);
  // 乱序输入也要能合并（不只比前一个）
  const shuffled = [{ label: "a", lng: 120, lat: 30 }, { label: "far", lng: 120.05, lat: 30 }, { label: "a2", lng: 120.0005, lat: 30 }];
  ok("与所有已有组比较而非只比前一个", unitize(shuffled).length === 2);
  // 展开后重排：组内不锁死输入序
  const chainIn = [{ label: "远", lng: 120.05, lat: 30 }, { label: "近A", lng: 120, lat: 30 }, { label: "近B", lng: 120.0005, lat: 30 }];
  const expanded = expandUnits([unitize(chainIn)])[0];
  ok("展开后按有向链重排而非输入序", chainLength(expanded) <= chainLength(chainIn));

  // 内容层骨架：legs 键必须与真实相邻边一一对应，否则又会产生孤儿推荐
  const g = { points: [{ id: "A", label: "甲", lng: 120, lat: 30 }, { id: "B", label: "乙", lng: 120.01, lat: 30 }, { id: "C", label: "丙", lng: 120.02, lat: 30 }],
    legs: [{ from: { id: "A", label: "甲" }, to: { id: "B", label: "乙" }, mode: "walk", meters: 900, minutes: 12, alternatives: [{ mode: "walk", meters: 900, minutes: 12 }] },
           { from: { id: "B", label: "乙" }, to: { id: "C", label: "丙" }, mode: "bus", meters: 3000, minutes: 20, alternatives: [{ mode: "bus", meters: 3000, minutes: 20, fare: 2, walkMeters: 400 }] }] };
  const stub = contentStub([g], { points: { A: { tags: ["x", "y"], photo: "https://p", verified: true } } });
  ok("骨架点数与行程一致", Object.keys(stub.points).length === 3);
  ok("骨架 legs 键 = 真实相邻边", Object.keys(stub.legs).join(",") === "A>B,B>C");
  ok("骨架预填 detail 的标签与图", stub.points.A.officialTags.length === 2 && stub.points.A.photo === "https://p");
  ok("骨架带实测对照供写理由", stub.legs["B>C"]._measured.alternatives[0].walkMeters === 400);
  ok("骨架留空人文字段", stub.points.A.intro === "" && stub.legs["A>B"].reason === "");
  ok("骨架 mode 必须留空（否则未核验段被标推荐）", Object.values(stub.legs).every((v) => v.mode === ""));
  ok("骨架带实测时效戳", stub.legs["A>B"]._measured.measuredAt != null);
  ok("自动方式仍可参考", stub.legs["A>B"]._measured.adopted.mode === "walk");

  // 回收判据：并发任务不能被误杀
  ok("etime 解析 分:秒", etimeSeconds("07:23") === 443);
  ok("etime 解析 时:分:秒", etimeSeconds("19:49:12") === 71352);
  ok("etime 解析 天-时:分:秒", etimeSeconds("1-02:03:04") === 93784);
  ok("活着的并发任务不回收", isReapable(4321, 300) === false);
  ok("真孤儿(ppid=1)回收", isReapable(1, 5) === true);
  ok("超时僵死实例回收", isReapable(4321, 3700) === true);
  ok("刚到阈值不回收", isReapable(4321, 3600) === false);
  ok("20 分钟长任务不误杀（阈值放宽到 60 分钟）", isReapable(4321, 1200) === false);
  ok("显式小阈值仍生效", isReapable(4321, 1300, 1200) === true);

  // 图片尺寸：多格式严格头解析（回归样本是 PNG，旧实现只认 JPEG 扫出乱数）
  const png = Buffer.alloc(24);
  png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(0x0d0a1a0a, 4);
  png.write("IHDR", 12, "ascii"); png.writeUInt32BE(665, 16); png.writeUInt32BE(374, 20);
  ok("PNG 读 IHDR 得 665×374", JSON.stringify(imageSize(png)) === '{"w":665,"h":374}');
  ok("PNG 格式识别", imageFormat(png) === "png");
  const gif = Buffer.alloc(10); gif.write("GIF89a", 0, "ascii"); gif.writeUInt16LE(320, 6); gif.writeUInt16LE(200, 8);
  ok("GIF 读小端宽高", JSON.stringify(imageSize(gif)) === '{"w":320,"h":200}');
  const jpg = Buffer.from([0xff,0xd8, 0xff,0xe0, 0x00,0x10, ...Array(14).fill(0), 0xff,0xc0, 0x00,0x11, 0x08, 0x01,0xf4, 0x03,0x20, 0x03, 0,0,0]);
  ok("JPEG 严格段遍历得 800×500", JSON.stringify(imageSize(jpg)) === '{"w":800,"h":500}');
  const sos = Buffer.from([0xff,0xd8, 0xff,0xda, 0x00,0x0c, ...Array(40).fill(0xff), 0xff,0xc0, 0x00,0x11, 0x08, 0xff,0xff, 0xff,0xff, 0x03]);
  ok("遇 SOS 立即停，绝不进熵区扫假 SOF", imageSize(sos) === null);
  const huge = Buffer.alloc(24);
  huge.writeUInt32BE(0x89504e47, 0); huge.writeUInt32BE(0x0d0a1a0a, 4); huge.write("IHDR", 12, "ascii");
  huge.writeUInt32BE(56959, 16); huge.writeUInt32BE(60119, 20);
  ok("值域护栏拦离谱尺寸", imageSize(huge) === null);
  ok("非图片字节流返回 null", imageSize(Buffer.from("not an image at all")) === null);
  ok("空/短缓冲返回 null", imageSize(Buffer.alloc(4)) === null);

  // WebP 三分支构造用例（高德以 JPEG/PNG 为主，WebP 属防御性支持，锁住位运算即可）
  const riff = (fmt) => { const b = Buffer.alloc(40); b.write("RIFF", 0, "ascii"); b.writeUInt32LE(32, 4); b.write("WEBP", 8, "ascii"); b.write(fmt, 12, "ascii"); b.writeUInt32LE(20, 16); return b; };
  const v8 = riff("VP8 "); v8[23] = 0x9d; v8[24] = 0x01; v8[25] = 0x2a; v8.writeUInt16LE(1200, 26); v8.writeUInt16LE(630, 28);
  ok("WebP VP8 有损分支", JSON.stringify(imageSize(v8)) === '{"w":1200,"h":630}');
  const vl = riff("VP8L"); vl[20] = 0x2f; vl.writeUInt32LE((800 - 1) | ((450 - 1) << 14), 21);
  ok("WebP VP8L 无损分支（14 位宽高减一）", JSON.stringify(imageSize(vl)) === '{"w":800,"h":450}');
  const vx = riff("VP8X"); const cw = 1920 - 1, ch = 1080 - 1;
  vx[24] = cw & 0xff; vx[25] = (cw >> 8) & 0xff; vx[26] = (cw >> 16) & 0xff;
  vx[27] = ch & 0xff; vx[28] = (ch >> 8) & 0xff; vx[29] = (ch >> 16) & 0xff;
  ok("WebP VP8X 扩展分支（24 位画布减一）", JSON.stringify(imageSize(vx)) === '{"w":1920,"h":1080}');
  ok("WebP 格式识别", imageFormat(v8) === "webp");
  const badV8 = riff("VP8 "); badV8[23] = 0x00;
  ok("VP8 起始码不符返回 null", imageSize(badV8) === null);
  const eoi = Buffer.from([0xff,0xd8, 0xff,0xd9, 0xff,0xc0, 0x00,0x11, 0x08, 0x01,0xf4, 0x03,0x20, 0x03]);
  ok("遇 EOI 停止不继续扫", imageSize(eoi) === null);
  const shortSof = Buffer.from([0xff,0xd8, 0xff,0xc0, 0x00,0x03, 0x08, 0x01,0xf4, 0x03,0x20, 0x03]);
  ok("SOF 段长不足 7 返回 null", imageSize(shortSof) === null);

  // 主图 URL 两种形态都要认：只认 showpic hash 会让骨架与 detail 里没有 photo 字段（实测成都人民公园）
  const SHOW = "https://store.is.autonavi.com/showpic/1edd67cf6e7a414fff4080f0c17cd674?operate=merge&w=728&h=400";
  const COMMENT = "https://aos-comment.amap.com/B001C7X8QA/comment/content_media_external_file_100003153_1767367568289_40288788.jpg?operate=merge&w=1600&h=900&position=5";
  ok("showpic 提 hash", hashOf(SHOW) === "1edd67cf6e7a414fff4080f0c17cd674");
  ok("评论素材无 hash", hashOf(COMMENT) === "");
  ok("showpic 主图重写成 1600×900 请求", mainUrlOf(SHOW) === photoUrl("1edd67cf6e7a414fff4080f0c17cd674") && mainUrlOf(SHOW).includes(PHOTO_Q));
  ok("评论素材主图原样保留（骨架不再缺 photo）", mainUrlOf(COMMENT) === COMMENT);
  ok("空/非 URL 返回 null", mainUrlOf("") === null && mainUrlOf(null) === null && mainUrlOf("not a url") === null);

  // 零浏览器骨架必须回填 photo：不给的话 Agent 得自己 dump data.json 找图（实测宿主里就这么干过）
  {
    const grp = [{ points: [{ id: "X", name: "某点", lng: "120", lat: "30", reviews: 100, typecode: "110200" }], legs: [] }];
    grp[0].points[0].photo = "https://store.is.autonavi.com/showpic/abc?operate=merge";
    const s0 = contentStub(grp, null, null);
    ok("无 detail 时骨架从 data 回填 photo", s0.points.X.photo === grp[0].points[0].photo);
    const s1 = contentStub(grp, { points: { X: { photo: "https://store.is.autonavi.com/showpic/zzz" } } }, null);
    ok("有 detail 时以 detail 的 photo 为准", s1.points.X.photo.includes("zzz"));
  }

  // 静态判据：两处实测误报必须固化成回归
  {
    const mk = (id, name, lng) => ({ id, name, lng: String(lng), lat: "30", reviews: 1, typecode: "110200" });
    const data = { dayPlans: [{ points: [mk("A", "甲景区", 120), mk("B", "乙景区", 120.1)] }], dayMaps: [{}, {}], tagMax: 4 };
    const j = { points: { A: { officialTags: ["1", "2", "3", "4", "5", "6", "7", "8"] } }, overview: { lead: "导语" } };
    // HTML 属性里 & 被转义成 &amp;，不解码会误报「缺 platform=pc」
    const okHtml = `<p class="tags official"><span class="tags-label">官方标签</span><span>1</span><span>2</span><span>3</span><span>4</span></p>`
      + `<iframe data-src="https://www.amap.com/ssr/embed/dir?a=1&amp;platform=pc"></iframe>`
      + `<iframe data-src="https://www.amap.com/ssr/embed/dir?b=1&amp;platform=pc"></iframe>`
      + `<iframe src="https://www.amap.com/ssr/embed/marker?c=1&amp;platform=pc"></iframe>`
      + `<img src="https://store.is.autonavi.com/showpic/x?operate=merge"><table></table>`;
    const r0 = staticHtmlCheck(okHtml, j, data);
    ok("转义的 &amp;platform=pc 不误报缺参", !r0.issues.some((x) => x.includes("platform=pc")));
    ok("内容层存 8 个标签但渲染只 4 个 → 不报超限", !r0.issues.some((x) => x.includes("超上限")));
    ok("地图数按 data-src 与 src 一起数", r0.frames === 3);
    const badHtml = okHtml.replace('class="tags official"><span class="tags-label">官方标签</span><span>1</span><span>2</span><span>3</span><span>4</span>',
      'class="tags official"><span class="tags-label">官方标签</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>');
    ok("渲染真超限才报", staticHtmlCheck(badHtml, j, data).issues.some((x) => x.includes("超上限")));
    ok("正文 CLI 泄漏能抓", staticHtmlCheck(okHtml + "<p>用 --points 指定</p>", j, data).issues.some((x) => x.includes("CLI")));
    ok("缺 platform=pc 真能抓", staticHtmlCheck(okHtml.replace(/&amp;platform=pc/g, ""), j, data).issues.some((x) => x.includes("platform=pc")));
    const sc = scanContent({ points: { A: { intro: "第 2 站值得一看" } } }, data);
    ok("schema 站序词能抓", sc.issues.some((x) => x.includes("第N天/第N站")));
    // 高歧义词只 WARN：实测官方称号「国家级夜间文化和旅游消费集聚区」被误判后，
    // Agent 为过闸删掉「夜间」二字，把称号改失真。判据不得逼 Agent 篡改事实。
    const amb = scanContent({ points: { A: { why: "第一批国家级夜间文化和旅游消费集聚区", intro: "象征重庆公路的起点" } } }, data);
    ok("官方称号里的夜间不阻断", amb.issues.length === 0);
    ok("地理事实里的起点不阻断", !amb.issues.some((x) => x.includes("起点")));
    ok("但仍给 WARN 提示复核", amb.warns.length >= 2);
    const hard = scanContent({ points: { A: { intro: "Day1 末站在歌乐山" } } }, data);
    ok("Day N 仍阻断", hard.issues.some((x) => x.includes("Day N")));
    // md 结构：实测写死 md[0] 把一级 # 标题整行覆盖，兜底导语也未回填 md。静态档必须抓这两类。
    const goodMd = "# 标题\n\n> 某市 ｜ 2 天 ｜ 段间合计 1 公里 ｜ 步行合计 2 公里\n\n## 行程简介\n\n有内容。\n";
    ok("正常 md 无 issue", staticMdCheck(goodMd).length === 0);
    ok("缺一级标题能抓", staticMdCheck(goodMd.replace("# 标题\n", "")).some((x) => x.includes("缺一级 # 标题")));
    ok("缺抬头统计行能抓", staticMdCheck(goodMd.replace(/> 某市[^\n]*\n/, "")).some((x) => x.includes("缺抬头统计行")));
    ok("简介为空能抓", staticMdCheck(goodMd.replace("有内容。", "")).some((x) => x.includes("行程简介」下为空")));
    const ar = scanContent({ points: { A: { intro: "甲景区→乙景区 顺路" } } }, data);
    ok("真实相邻边不报", ar.arrowIssues.length === 0);
    const ar2 = scanContent({ points: { A: { intro: "乙景区→甲景区 顺路" } } }, data);
    ok("写反的箭头能抓", ar2.arrowIssues.length === 1);
    // 新补两条断言：各配 1 正例 1 反例（断言契约的对象是终端 HTML / data，不是输入 JSON）
    const withTransit = { ...j, cityTransit: { lines: [{ name: "地铁 1 号线" }] } };
    ok("给了 cityTransit 但页面无区块 → 报", staticHtmlCheck(okHtml, withTransit, data).issues.some((x) => x.includes("cityTransit")));
    ok("给了 cityTransit 且页面有区块 → 不报", !staticHtmlCheck(okHtml + '<section id="transit"></section>', withTransit, data).issues.some((x) => x.includes("cityTransit")));
    ok("孤儿推荐键非空 → 报", staticHtmlCheck(okHtml, j, { ...data, orphanLegKeys: ["A>B"] }).issues.some((x) => x.includes("孤儿推荐键")));
    ok("孤儿推荐键为空 → 不报", !staticHtmlCheck(okHtml, j, { ...data, orphanLegKeys: [] }).issues.some((x) => x.includes("孤儿推荐键")));
  }

  // 规划器必须对输入顺序完全不变：实测重庆 11 点在修前 24 个顺序产 7 种分组，
  // Agent 因此自写穷举器跑了 25.4 分钟。只改直径种子仍剩 4 种，必须连 unitize/kept 一起规范化。
  {
    const mk2 = (id, name, lng, lat, reviews) => ({ id, name, label: name, lng: String(lng), lat: String(lat), reviews, typecode: "110200" });
    const P11 = [
      mk2("B0FFG8V7SH", "洪崖洞", 106.579027, 29.562204, 23676),
      mk2("B0FFG33I2E", "解放碑", 106.577, 29.558, 16454),
      mk2("B00170BPJJ", "大礼堂", 106.552, 29.564, 3678),
      mk2("B001709RVF", "三峡博物馆", 106.551, 29.563, 5438),
      mk2("B0FFFWE477", "贰厂", 106.540183, 29.551101, 1660),
      mk2("B0FFLH5QFT", "李子坝", 106.537916, 29.553629, 6321),
      mk2("B00170IFE4", "磁器口", 106.449705, 29.581184, 12000),
      mk2("B0HBGZF2JO", "渣滓洞", 106.433435, 29.585496, 524),
      mk2("B0FFK75W6R", "白公馆", 106.432065, 29.576464, 1213),
      mk2("B00170L11G", "朝天门", 106.587866, 29.566880, 4274),
      mk2("B0FFGAMI8G", "南山一棵树", 106.596, 29.535, 1503),
    ];
    const sigOf = (arr) => {
      const r = planDays(unitize(arr), 2, 6, {});
      return r.cost + "|" + r.groups.map((g) => g.map((p) => p.label).join(">")).join("|");
    };
    const base = sigOf(P11);
    const perms = [[...P11].reverse()];
    let seed = 42;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 23; i++) {
      const a = [...P11];
      for (let k = a.length - 1; k > 0; k--) { const r = Math.floor(rnd() * (k + 1)); [a[k], a[r]] = [a[r], a[k]]; }
      perms.push(a);
    }
    const distinct = new Set(perms.map(sigOf));
    ok(`24 个输入置换只产 1 种分组（实测 ${distinct.size}）`, distinct.size === 1 && distinct.has(base));
    // 超容量时按热度保留：id 字母序会把 6321 评的李子坝踢掉
    const keptLabels = planDays(unitize(P11), 2, 6, {}).groups.flat().map((p) => p.label);
    ok("超容量优先保留高热点（李子坝 6321 评未被丢）", keptLabels.includes("李子坝"));
    ok(" canonCmp 热度降序优先", canonCmp({ id: "A", reviews: 10 }, { id: "B", reviews: 99 }) > 0);
    ok("canonCmp 同热度按 id 升序", canonCmp({ id: "A", reviews: 5 }, { id: "B", reviews: 5 }) < 0);
  }

  // 半成品内容层判据：任一实质字段具备即放行，避免误伤局部内容
  ok("仅 stayMinutes 判为半成品", isPartialContent({ points: { X: { stayMinutes: 60 } } }) === true);
  ok("空对象判为半成品", isPartialContent({}) === true);
  ok("有骨架标记放行", isPartialContent({ _stubVersion: 1, points: {} }) === false);
  ok("有导语放行", isPartialContent({ overview: { lead: "x" } }) === false);
  ok("有 intro 放行", isPartialContent({ points: { X: { intro: "x" } } }) === false);
  ok("有 legs 放行", isPartialContent({ legs: { "A>B": { mode: "walk" } } }) === false);
  ok("纯空格导语仍判半成品", isPartialContent({ overview: { lead: "   " } }) === true);

  // 白名单开关必须真有实现：收了 --flag 却不读它，等于静默接受无效参数（本轮 citywalk --plan-only 即此类）。
  // 判据通用，不点名具体开关，新增开关自动纳入。
  for (const f of ["trip.mjs", "citywalk.mjs", "poi-detail.mjs"]) {
    const src = readFileSync(new URL(`./${f}`, import.meta.url), "utf8");
    const decl = src.match(/const KNOWN = new Set\(\[([\s\S]*?)\]\)/);
    ok(`${f} 能解析出 KNOWN 白名单`, !!decl);
    if (!decl) continue;
    const keys = [...decl[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    const unused = keys.filter((k) => !src.includes(`flags.${k}`) && !src.includes(`flags["${k}"]`) && !src.includes(`flags['${k}']`));
    ok(`${f} 白名单 ${keys.length} 个开关均有使用引用（无静默接受）`, unused.length === 0);
    if (unused.length) console.log(`      未实现：${unused.join("、")}`);
  }
}

// describe 的 schema 必须与渲染层实际读的字段一致：实测我写错 budget 为 amount，
// 照它写会渲染出「undefined–undefined 元 / 合计 0–0 元」。自描述错了比没有更坏。
{
  const d = describe();
  const bs = d.contentSchema.budget;
  ok("describe 的 budget 用 low/high 而非 amount", /low/.test(bs) && /high/.test(bs) && !/amount/.test(bs));
  // 反证：照 amount 写真的会渲染 undefined
  const bad = budgetHtml([{ item: "门票", amount: 50 }]);
  ok("照 amount 写确实渲染 undefined（说明 schema 必须准）", /undefined–undefined/.test(bad));
  const good = budgetHtml([{ item: "门票", low: 40, high: 60, unit: "元" }]);
  ok("按 describe 的 low/high 写渲染正常", /40–60 元/.test(good) && !/undefined/.test(good));
  const ct = d.contentSchema.cityTransit;
  ok("describe 的 cityTransit 含 line/use", /line/.test(ct) && /use/.test(ct));
  const cth = cityTransitHtml({ lines: [{ line: "1 号线", use: "直达青秀山" }] });
  ok("按 describe 的 cityTransit 写渲染正常", /1 号线/.test(cth) && /直达青秀山/.test(cth));
}

// 模板漏字与门点偏移：实测苏州 md 印出「住undefined一带」，丽江 Day1 被 entrances
// 甩到外环马路（古城 859m、四方街 496m、蓝月谷 3222m）。两类都要机器化拦住。
{
  ok("html 的 undefined 能抓", staticHtmlCheck("<p>住undefined一带</p><table></table>", { points: {} }, { dayPlans: [{ points: [] }], tagMax: 4 }).issues.some((x) => /undefined/.test(x)));
  ok("md 的 NaN 能抓", staticMdCheck("# T\n\n> 段间合计 1 公里\n\n合计 NaN 元\n").some((x) => /NaN/.test(x)));
  const gh = contentStub([{ points: [{ id: "X", name: "古城", label: "古城", lng: "100.2", lat: "26.9", entrances: [{ lng: 100.208, lat: 26.9 }], exits: [] }], legs: [] }], null, null);
  ok("骨架预填 _gateHint 带偏移量", gh.points.X._gateHint && gh.points.X._gateHint.entranceOffsetMeters > 500);
  const notes = softNotes({ transfers: [{ minutes: 90, mode: "bus" }], dayPlans: [{ day: 1, legs: [{ from: { name: "A" }, to: { name: "B" }, mode: "walk", meters: 2700, alternatives: [{ mode: "walk", meters: 2700, minutes: 36 }, { mode: "bus", meters: 2900, minutes: 21 }] }] }] });
  ok("长车程给软提示且不诱导删点", notes.some((x) => /跨天/.test(x) && /并非必须时才考虑调整/.test(x)));
  ok("长步行段提示写 legs 推荐", notes.some((x) => /值得在 legs 里写推荐/.test(x)));
  const walkNote = softNotes({ transfers: [{ minutes: 382, mode: "walk" }] });
  ok("回落步行时措辞说步行不说车程", walkNote.some((x) => /跨天步行/.test(x) && /已回落步行/.test(x)));
}

// overloaded 挂在 dayTiming 元素上而非 tl 上：直传 tm.tl 会让 md 节奏提示成死代码。
// 数值口径：标签用推荐方式时必须从 alternatives 取该方式的 meters/minutes，否则张冠李戴。
{
  const tl0 = { rows: [{ kind: "stop", label: "甲", arrive: "09:00", leave: "10:00", stayMinutes: 60, conflicts: [] }] };
  ok("直传 tl（无 overloaded）不出节奏提示", !renderMd.timelineMd(tl0, null).includes("节奏提示"));
  const spread = { ...tl0, overloaded: { hours: 11.8, capHours: 8.5 } };
  ok("展开 overloaded 后出节奏提示", renderMd.timelineMd(spread, null).includes("节奏提示"));
  ok("时间轴标题可带天数", renderMd.timelineMd(tl0, null, "Day 2").includes("## 时间轴与体力 · Day 2"));
  ok("约束类型用中文标签", renderMd.constraintMd({ kind: "booking", text: "须预约" }).includes("**预约**"));
  ok("约束不印英文 kind", !renderMd.constraintMd({ kind: "cutoff", text: "16:30 停止入园" }).includes("cutoff"));
}
// Markdown 8 区块：与 HTML 同口径，缺数据返回空串，绝不吐 undefined/NaN。
// 实测两份样例 md 曾缺全部 7 个实战区块＋时间轴，导入飞书/Notion 会丢最实用的一半。
{
  const fns = { mealsMd: [{ slot: "午餐", text: "面馆", area: "湖滨" }], lodgingMd: [{ area: "湖滨", why: "地铁直达" }], returnMd: [{ to: "东站", mode: "地铁", minutes: 35, note: "留 40 分钟安检" }], checklistMd: [{ text: "提前预约" }], planBMd: [{ when: "下雨", swap: "换室内", why: "湖岸无遮蔽" }], budgetMd: [{ item: "门票", low: 40, high: 60, unit: "元", note: "淡季" }], cityTransitMd: { lines: [{ line: "1 号线", use: "直达", exit: "B 口" }] } };
  for (const [fn, arg] of Object.entries(fns)) {
    const out = renderMd[fn](arg);
    ok(`${fn} 有数据出二级标题`, /^## \S/m.test(out));
    ok(`${fn} 无 undefined/NaN`, !/\bundefined\b|\bNaN\b/.test(out));
    ok(`${fn} 空值返回空串`, renderMd[fn](null) === "" && renderMd[fn]([]) === "");
  }
  ok("checklist 用标准任务列表语法", /- \[ \] 提前预约/.test(renderMd.checklistMd(fns.checklistMd)));
  const bt = renderMd.budgetMd([{ item: "门票", low: 40, high: 60 }, { item: "交通" }]);
  ok("预算合计不出现 NaN", !/NaN/.test(bt) && /40–60 元/.test(bt));
  ok("预算缺 low/high 按 0 计", /0–0 元/.test(bt));
  const tl = { rows: [{ kind: "stop", label: "甲", arrive: "09:00", leave: "10:00", stayMinutes: 60, conflicts: ["晚于停止入园"] }], endClock: "18:00", overloaded: { hours: 11.8, capHours: 8.5 } };
  const tm = renderMd.timelineMd(tl, { walkLegMeters: 1000, walkTotal: 1000, steps: 1400, totalMinutes: 700, insideEstimated: false });
  ok("时间轴 md 有表头", tm.includes("| 时段 | 站点 / 用餐 | 建议停留 |"));
  ok("时间轴 md 冲突行标 ⚠", tm.includes("⚠ 晚于停止入园"));
  ok("时间轴 md 有当日体力与节奏提示", tm.includes("当日体力") && tm.includes("节奏提示"));
  ok("时间轴空 rows 返回空串", renderMd.timelineMd({ rows: [] }, null) === "");

  // staticMdCheck 正反例：缺任一已填区块即报错
  const goodMd = "# T\n\n> 某市 ｜ 段间合计 1 公里\n\n## 行程简介\n\n有内容\n\n| 时段 | 站点 / 用餐 | 建议停留 |\n| --- | --- | --- |\n\n当日体力：步行 1 公里\n\n## 吃在当地\n\n- 面\n\n## 预算参考（人均）\n\n| 项目 |\n";
  const j2 = { meals: [{ text: "面" }], budget: [{ item: "门票", low: 1, high: 2 }] };
  const d2 = { timing: [{ rows: [] }] };
  ok("md 齐全时不报", staticMdCheck(goodMd, j2, d2).length === 0);
  ok("缺 meals 区块能抓", staticMdCheck(goodMd.replace("## 吃在当地", "## 别的"), j2, d2).some((x) => x.includes("meals")));
  ok("缺 budget 区块能抓", staticMdCheck(goodMd.replace("## 预算参考（人均）", "## 别的"), j2, d2).some((x) => x.includes("budget")));
  ok("缺时间轴表能抓", staticMdCheck(goodMd.replace("| 时段 | 站点 / 用餐 | 建议停留 |", "x"), j2, d2).some((x) => x.includes("时间轴表")));
  ok("缺当日体力能抓", staticMdCheck(goodMd.replace("当日体力", "x"), j2, d2).some((x) => x.includes("当日体力")));
  ok("cityTransit 缺区块能抓", staticMdCheck(goodMd, { ...j2, cityTransit: { lines: [{ line: "1" }] } }, d2).some((x) => x.includes("cityTransit")));

  // citywalk 孤儿键：单日 data 也要能被 staticHtmlCheck 捕获
  const cwData = { points: [{ id: "A", name: "甲", label: "甲" }, { id: "B", name: "乙", label: "乙" }], legs: [], orphanLegKeys: ["A>B"], tagMax: 4 };
  ok("单日孤儿键能被捕获", staticHtmlCheck("<table></table>", { points: {} }, cwData).issues.some((x) => x.includes("孤儿推荐键")));
}
// pace 软提示复用 .load 会把「体力行数 == 天数」断言撞成假 FAIL（实测西安 4 个、丽江 3 个）。
// 提示必须带 load-note，断言只数体力行。这条锁死该回归。
{
  const tl = { rows: [{ kind: "stop", label: "甲", arrive: "09:00", leave: "10:00", stayMinutes: 60, conflicts: [] }], overloaded: { hours: 11.8, capHours: 8.5 }, endClock: "18:00" };
  const html = timelineHtml(tl, { walkLegMeters: 1000, walkTotal: 1000, steps: 1400, totalMinutes: 700, insideEstimated: false });
  ok("pace 提示带 load-note 类", /class="load load-note"/.test(html));
  ok("体力行仍是纯 load", /class="load">当日体力/.test(html));
  const pure = (html.match(/class="load"/g) || []).length;
  const noted = (html.match(/class="load load-note"/g) || []).length;
  ok("排除提示后体力行数 == 1", pure === 1 && noted === 1);
}

// 0.8.1 收口：单日软提示、_gateHint.center、SKILL 体量、references 全覆盖零断链
{
  const single = { points: [{ id: "A", name: "甲", label: "甲" }, { id: "B", name: "乙", label: "乙" }],
    legs: [{ from: { name: "甲" }, to: { name: "乙" }, mode: "walk", meters: 2700,
      alternatives: [{ mode: "walk", meters: 2700, minutes: 36 }, { mode: "bus", meters: 2900, minutes: 21 }] }] };
  ok("单日形态（无 dayPlans）长步行段能触发软提示", softNotes(single).some((x) => /值得在 legs 里写推荐/.test(x)));
  const gh = contentStub([{ points: [{ id: "X", name: "古城", label: "古城", lng: "100.2", lat: "26.9", entrances: [{ lng: 100.208, lat: 26.9 }], exits: [] }], legs: [] }], null, null);
  const c = gh.points.X._gateHint.center;
  ok("_gateHint 含数值型 center", c && typeof c.lng === "number" && typeof c.lat === "number" && c.lng === 100.2);
  const skill = readFileSync(new URL("../SKILL.md", import.meta.url), "utf8");
  ok(`SKILL.md 字符数 <= 9500（实测 ${skill.length}）`, skill.length <= 9500);
  const refDir = new URL("../references/", import.meta.url);
  const refs = readdirSync(refDir).filter((f) => f.endsWith(".md"));
  const unref = refs.filter((f) => !skill.includes("references/" + f));
  ok(`references 全部 ${refs.length} 份被 SKILL 显式引用（未引用 ${unref.length}）`, unref.length === 0);
  const docs = ["SKILL.md", ...refs.map((f) => "references/" + f)];
  let broken = [];
  for (const d of docs) {
    const t = readFileSync(new URL("../" + d, import.meta.url), "utf8");
    const base = d.includes("/") ? "../references/" : "../";
    for (const u of new Set([...t.matchAll(/\]\(([^)#][^)]*)\)/g)].map((x) => x[1]).filter((u) => !/^https?:/.test(u)))) {
      if (!existsSync(new URL(base + u, import.meta.url))) broken.push(d + " → " + u);
    }
  }
  ok(`全仓文档零断链（断链 ${broken.length}）`, broken.length === 0);
  if (broken.length) console.log("      " + broken.join(" | "));
}

// 软链 CLI 入口：宿主用软链挂载技能目录，import.meta.url 是 realpath 而 argv[1] 是软链路径。
// 直接字符串比较会不等 → CLI 静默退出、0 输出、exit 0（实测直路径 152B、软链 0B），
// 害 Agent 花 127 秒 ＋ 17 条命令 ＋ 2 个探针自己排查软链。
{
  const dir = mkdtempSync(join(tmpdir(), "tmlnk-"));
  const link = join(dir, "skill");
  const target = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
  try {
    symlinkSync(target, link);
    const r = spawnSync(process.execPath, [join(link, "scripts", "amap.mjs"), "city", "南宁"], { encoding: "utf8", timeout: 60000 });
    const bytes = (r.stdout || "").length + (r.stderr || "").length;
    ok(`软链路径调 CLI 有输出（实测 ${bytes}B，修前 0B）`, bytes > 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// ── 无开关行为改动的防线：锁释放与提前退出判失败 ──────────────────
// 这两处曾「呈报了但代码里没有」，且无开关可查，白名单判据覆盖不到。
// 用假二进制走真实 launchBrowser 路径，不起真 Chrome，全程本地毫秒级。
{
  const { launchBrowser, START_LOCK } = await import("./browser.mjs");
  const dir = mkdtempSync(join(tmpdir(), "tmtest-"));
  const mkBin = (name, body) => {
    const p = join(dir, name);
    writeFileSync(p, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    return p;
  };
  const saved = process.env.AMAP_BROWSER;
  const lockGone = () => !existsSync(START_LOCK);
  console.log("\n[14] 启动锁与冷崩退出（假二进制，无真浏览器）");
  try {
    rmSync(START_LOCK, { force: true });

    process.env.AMAP_BROWSER = mkBin("cold-exit.sh", "exit 1");
    const t0 = Date.now();
    let err = null;
    try { await launchBrowser({ prefix: "tmtest-" }); } catch (e) { err = e; }
    const ms = Date.now() - t0;
    ok("进程提前退出被判失败且报出 code", !!err && /code=1/.test(err.message), err ? err.message : "竟未抛错");
    ok(`冷崩 2 秒内返回（实测 ${ms}ms，不白等 25 秒超时）`, ms < 2000);
    ok("失败路径释放启动锁", lockGone());

    process.env.AMAP_BROWSER = mkBin("fake-ready.sh", 'echo "DevTools listening on ws://127.0.0.1:1/" >&2; sleep 5');
    let err2 = null;
    try { await launchBrowser({ prefix: "tmtest-" }); } catch (e) { err2 = e; }
    ok("就绪路径也释放启动锁", lockGone());
    ok("确已走到就绪（错误不是冷启动退出/启动超时）", !!err2 && !/冷启动退出|启动超时/.test(err2.message), err2 ? err2.message : "竟未抛错");
  } finally {
    if (saved === undefined) delete process.env.AMAP_BROWSER; else process.env.AMAP_BROWSER = saved;
    rmSync(START_LOCK, { force: true });
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log(`\n=== ${pass} 通过 / ${fail} 失败 ===`);
process.exit(fail ? 1 : 0);