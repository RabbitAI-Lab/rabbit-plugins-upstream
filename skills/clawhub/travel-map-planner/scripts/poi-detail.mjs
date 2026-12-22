// 一次浏览器会话抓两样东西：详情页官方标签 + 图集里分辨率最高的实景图。
// 用法：
//   node poi-detail.mjs --data ../examples/杭州两日漫游.data.json --out detail.json
//   node poi-detail.mjs --ids "B023B02842,120.101406,30.240826;B023B09LKR,120.148849,30.230934"
// 抓不到的点标 verified:false 并留空，不阻断产出——官方标签宁可留空也不能从父级景区推断。
// 图片只用高德自有素材（poiInfo 主图或该点详情页图集），不外取网图，避免版权与地点错配。
import { launchBrowser, reapStale } from "./browser.mjs";
import { contentStub } from "./render.mjs";
import { imageSize, imageFormat } from "./image-size.mjs";
import { photoUrl, hashOf, mainUrlOf } from "./photo-url.mjs";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const argv = process.argv.slice(2);
const flags = {};
const KNOWN = new Set(["data", "ids", "out", "limit", "dump", "no-photos", "prefer-gallery", "emit-stub", "depart", "from-pages"]);
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) { console.error(`无法识别的参数：${argv[i]}`); process.exit(2); }
  const key = argv[i].slice(2);
  if (!KNOWN.has(key)) { console.error(`未知参数：--${key}。可用：--data --ids --out --limit --dump --no-photos --prefer-gallery --emit-stub --depart --from-pages`); process.exit(2); }
  flags[key] = (key === "dump" || key === "no-photos" || key === "prefer-gallery") ? "1" : argv[++i];
}
if (!flags.data && !flags.ids) {
  console.error('用法：node poi-detail.mjs --data <产物.data.json> [--out detail.json] [--limit N] [--dump] [--no-photos]\n      node poi-detail.mjs --ids "id,lng,lat;id,lng,lat"');
  process.exit(2);
}
// 文档写的是二选一；同时给时若静默偏向 --data，--ids 就成了看着生效实则无效的参数
if (flags.data && flags.ids) {
  console.error("--data 与 --ids 二选一，不能同时给（同时给会让 --ids 被静默忽略）。");
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.error(...a);


let points = [];
if (flags.data) {
  const j = JSON.parse(readFileSync(resolve(flags.data), "utf8"));
  points = j.points || (j.dayPlans || []).flatMap((d) => d.points) || [];
} else {
  points = flags.ids.split(/[;；]/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const [id, lng, lat] = s.split(",").map((x) => x.trim());
    return { id, lng: Number(lng), lat: Number(lat), name: id };
  });
}
if (flags.limit) points = points.slice(0, Number(flags.limit));
if (!points.length) { console.error("没有可抓的点位"); process.exit(1); }

// Tier ②：宿主已有浏览器工具时，Agent 取原始页事实喂进来，脚本零浏览器完成解析。
// 契约只收原始事实 { text, imgSrcs }——切 head、提 hash、尺寸、判据 100% 留在脚本内，
// 避免不同宿主各自解析导致口径漂移。
let externalPages = null;
if (flags["from-pages"]) {
  const pf = resolve(flags["from-pages"]);
  if (!existsSync(pf)) { console.error(`--from-pages 文件不存在：${pf}`); process.exit(2); }
  const j = JSON.parse(readFileSync(pf, "utf8"));
  externalPages = j.pages || {};
  if (!Object.keys(externalPages).length) { console.error(`--from-pages 里 pages 为空，无法解析任何点。契约：{"version":1,"pages":{"<poiId>":{"text":"<document.body.innerText 原始换行文本>","imgSrcs":[…]}}}`); process.exit(2); }
  log(`  使用外部页面数据（${Object.keys(externalPages).length} 个点），本次不启动浏览器`);
}

let br = null;
if (!externalPages) {
  // 防误触门控（不是「锁死零弹窗」——有 shell 权就能自设环境变量）。
  // 主防线是 SKILL 正文不暴露本脚本 ＋ 这里不教解锁 ＋ 明禁自写探针。
  if (process.env.AMAP_ALLOW_BROWSER !== "1") {
    console.error(`本地浏览器默认关闭，以避免运行期崩溃弹窗。本命令属可选精修，不在日常生成流程内。`);
    console.error(`默认流请直接用骨架/data.json 里的 poiInfo 主图，官方标签留空并在交付时标注「未核实」——这是如实降级，不是缺陷。`);
    console.error(`严禁自写 HTTP 探针抓 /place/：那是 SSR 空壳，内容靠 JS hydration，纯 HTTP 拿不到标签与图集（实测 showpic 0、无 __NEXT_DATA__）。到此为止，不要另想办法。`);
    process.exit(3);
  }
  // 只有真要自起浏览器时才回收陈旧实例；零浏览器模式下没有自己的进程可清
  reapStale(["pv-", "poitags-", "tm-"]);
  try { br = await launchBrowser({ prefix: "poitags-", width: 1280, height: 900 }); }
  catch (e) {
    console.error(`无法启动浏览器：${e.message}。`);
    console.error(`处置：officialTags 留空并标注「官方标签未核实」，图片用 poiInfo 主图。到此为止，不要重试、不要自写 HTTP 探针抓 /place/（SSR 空壳拿不到标签与图集）。`);
    process.exit(3);
  }
}
const send = br ? br.send : null;
if (br) log(`浏览器已启动（pid ${br.pid}）`);
log(`待抓 ${points.length} 个点`);

const innerText = async () => (await send("Runtime.evaluate", { expression: "document.body ? document.body.innerText : ''", returnByValue: true })).result.value || "";

// 头部结构（实测）：名称 / 评分 / 评价词 / N评价 / 分类 / 标签… / 营业中|休息中|营业时间
// 分类与标签是两回事：灵隐寺只有分类「寺庙」、标签为空，此时不得借父级景区的标签填充。
const STOP = /^(营业中|休息中|营业时间|暂停营业|已关闭|永久关闭|24小时营业|评价$|周边$|收藏$)/;
function parseHead(txt) {
  const lines = txt.split("\n").map((s) => s.trim()).filter(Boolean);
  const i = lines.findIndex((l) => /^\d+评价$/.test(l));
  if (i < 0 || i + 1 >= lines.length) return null;
  const category = lines[i + 1];
  const tags = [];
  for (let k = i + 2; k < lines.length && tags.length < 30; k++) {
    const l = lines[k];
    if (STOP.test(l)) break;
    if (/^\d/.test(l) || /%/.test(l) || l.length > 20) break;
    tags.push(l);
  }
  return { category, tags, name: lines[i - 3] || "", head: lines.slice(Math.max(0, i - 3), i + 2 + tags.length + 1).join(" | ").slice(0, 420) };
}

async function grab(p) {
  if (externalPages) {
    const pg = externalPages[p.id];
    if (!pg || !pg.text) return null;
    const parsed = parseHead(pg.text);
    return parsed ? { ...parsed, raw: pg.text } : null;
  }
  await send("Page.navigate", { url: `https://www.amap.com/ssr/place/${p.id}?id=${p.id}&lon=${p.lng}&lat=${p.lat}` });
  for (let i = 0; i < 20; i++) {
    await sleep(600);
    const txt = await innerText();
    if (txt.length > 120 && /\d+评价/.test(txt)) {
      await sleep(1200);
      const settled = await innerText();
      const parsed = parseHead(settled);
      if (parsed) return { ...parsed, raw: settled };
    }
  }
  return null;
}

// 图片 URL 形态判据见 photo-url.mjs（纯函数，已单测）

// 只取前 64KB 交严格多格式头解析（PNG/GIF/WebP/JPEG），不下整张图。
// 高德 CDN 会返回 PNG——旧实现只认 JPEG 却对 PNG 扫 FF C0，撞出 56959×60119 乱数。
// 必须区分「网络失败」与「格式未知」：前者不该触发点图集（否则图床抖动时每点再发 6 次超时请求，
// 把 38 秒拖爆）；后者才走图集，并打 WARN 暴露新格式。
let netFails = 0, breakerWarned = false;
async function sizeOfUrl(url) {
  try {
    const r = await fetch(url, { headers: { Range: "bytes=0-65535" }, signal: AbortSignal.timeout(4000) });
    if (!r.ok && r.status !== 206) { netFails++; return { ok: false, reason: "network" }; }
    let buf = Buffer.from(await r.arrayBuffer());
    let sz = imageSize(buf);
    if (!sz && r.status === 206) {          // 头部被截断（如 EXIF 超 64KB）才全量重取
      const r2 = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (r2.ok) { buf = Buffer.from(await r2.arrayBuffer()); sz = imageSize(buf); }
    }
    if (sz) { netFails = 0; return { ok: true, ...sz, format: imageFormat(buf) }; }   // 成功即清零，才是「连续失败」
    return { ok: false, reason: "unknown", hex: buf.subarray(0, 8).toString("hex") };
  } catch { netFails++; return { ok: false, reason: "network" }; }
}
const photoSize = (hash) => sizeOfUrl(photoUrl(hash));
const galleryBlocked = () => {
  if (netFails >= 2 && !breakerWarned) { breakerWarned = true; log("  ⚠ 图床连续失败，熔断后续图集探测（主图仍照常输出）"); }
  return netFails >= 2;
};

// 图集里的用户上传图常比 poiInfo 主图清晰得多（实测主图 622×350，图集有 1536×864 与 2048×1152）
async function galleryHashes() {
  const expr = `JSON.stringify([...new Set([...document.querySelectorAll('img')].map(i=>i.src)
    .filter(s=>/showpic/.test(s)).map(s=>s.split('/showpic/')[1].split('?')[0]))])`;
  return JSON.parse((await send("Runtime.evaluate", { expression: expr, returnByValue: true })).result.value || "[]");
}

async function pickPhoto(p) {
  const mainHash = hashOf(p.photo);
  const mainUrl = mainUrlOf(p.photo);
  // 外部页数据里直接给 img.src 列表，hash 提取仍由脚本做
  const extSrcs = externalPages ? (externalPages[p.id]?.imgSrcs || []) : null;
  const probe = mainUrl ? await sizeOfUrl(mainUrl) : null;
  const mainSize = probe && probe.ok ? probe : null;
  const main = mainUrl ? { url: mainUrl, hash: mainHash || null, from: "pic_info", ...(mainSize || {}) } : null;
  if (flags["no-photos"]) return { main, candidates: [] };
  // 网络失败不等于「尺寸未知」，不因此点图集；连续失败直接熔断
  if (probe && probe.reason === "network") return { main, candidates: [], mainFetchFailed: true };
  if (probe && probe.reason === "unknown") log(`  ⚠ 未知图片格式，前 8 字节 hex=${probe.hex}（${p.label || p.name}）`);
  if (galleryBlocked()) return { main, candidates: [] };
  // 默认保主图，主图已够清时点图集纯属浪费（每点白等 3 秒 + 串行下图）
  if (!flags["prefer-gallery"] && mainSize && mainSize.w >= 1200) return { main, candidates: [] };   // 格式未知时 mainSize 为 null，会走取图集
  // 点开照片入口把图集加载出来；入口不存在也不影响主图兜底
  let clicked = !!extSrcs;
  if (!extSrcs) try {
    clicked = (await send("Runtime.evaluate", {
      expression: `(() => { const el=[...document.querySelectorAll('*')].find(e=>/^照片\\d+/.test((e.innerText||'').trim()) && e.children.length<3); if(el) el.click(); return !!el; })()`,
      returnByValue: true,
    })).result?.value === true;
  } catch {}
  if (!clicked) return { main, candidates: [] };   // 没有图集入口就别空转轮询
  // 轮询等图集出现，替代固定 3000ms 死等
  let hashes = [];
  if (extSrcs) {
    hashes = [...new Set(extSrcs.filter((x) => /showpic/.test(x)).map((x) => x.split("/showpic/")[1].split("?")[0]))];
  } else {
    for (let i = 0; i < 10; i++) {
      await sleep(300);
      try { hashes = await galleryHashes(); } catch {}
      if (hashes.filter((x) => x && x !== mainHash).length >= 2) break;
    }
  }
  const picks = hashes.filter((x) => x && x !== mainHash).slice(0, 6);
  const sizes = await Promise.all(picks.map((h) => photoSize(h)));   // CDN 并发读头，详情页仍串行
  const candidates = [];
  picks.forEach((h, i) => { const r = sizes[i]; if (r && r.ok) candidates.push({ url: photoUrl(h), w: r.w, h: r.h, format: r.format }); });
  candidates.sort((a, b) => b.w - a.w);
  // 默认保主图：图集是用户上传，分辨率高但可能拍的是泛景而非该地点本体（实测断桥换成西湖日落）。
  // 换图必须目视确认主体，所以只给候选，不默认替换。
  const best = candidates[0] || null;
  if (flags["prefer-gallery"] && best) return { main: { url: best.url, hash: hashOf(best.url), from: "gallery", w: best.w, h: best.h }, candidates };
  return { main, candidates };
}

const out = { generatedAt: new Date().toISOString(), source: "高德详情页（官方标签 + 该点图集实景图，不外取网图）", points: {}, unverified: [], lowRes: [] };
for (const p of points) {
  let r = null;
  try { r = await grab(p); } catch (e) { log(`  ${p.label || p.name} 首次抓取异常：${e.message}`); }
  if (!r && !externalPages) {
    log(`  ${p.label || p.name} 未就绪，重试一次`);
    try { r = await grab(p); } catch (e) { log(`  重试仍异常：${e.message}`); }
  } else if (!r) {
    // 外部页缺该点时重试只是重读同一份内存对象，必然同样失败，别报成「未就绪」
    log(`  ${p.label || p.name} 外部页数据里没有该点或 text 为空，跳过（不重试）`);
  }
  let photo = null;
  try { photo = await pickPhoto(p); } catch (e) { log(`  ${p.label || p.name} 取图异常：${e.message}`); }
  const m = photo && photo.main;
  // 不变量：pickPhoto 的每个 main 分支都必须给 url。漏给会让 photo 字段静默丢失，
  // 而 WARN 容易被忽略，所以在这里硬失败——新增分支自动受约束，不靠逐个点名。
  if (m && !m.url) {
    console.error(`内部错误：pickPhoto 返回的 main 缺 url（from=${m.from}）。所有 main 分支都必须给 url，否则 detail 与骨架会静默丢 photo 字段。`);
    process.exit(1);
  }
  const cands = (photo && photo.candidates) || [];
  const photoFields = {
    ...(m ? { photo: m.url, photoWidth: m.w || null, photoHeight: m.h || null, photoFrom: m.from } : {}),
    // 候选与主图各自独立输出：没有主图时也要把图集候选交出去，不能连带丢弃
    ...(cands.length ? { photoCandidates: cands.slice(0, 3) } : {}),
    ...(m && (!m.w || m.w < 1200) && cands.length ? { photoSuggestion: cands[0].url, photoNote: "主图分辨率偏低；换用候选前必须目视确认拍的是该地点本体，不是泛景" } : {}),
  };
  if (m && (!m.w || m.w < 1200)) out.lowRes.push(p.id);
  if (r) {
    out.points[p.id] = { name: p.name, label: p.label || p.name, category: r.category, tags: r.tags, verified: true, head: r.head, ...photoFields };
    log(`  ✓ ${p.label || p.name}：分类「${r.category}」｜标签 ${r.tags.length} 个 ${r.tags.join("、")}`);
    if (flags.dump) log(`      head: ${r.head}`);
  } else {
    out.points[p.id] = { name: p.name, label: p.label || p.name, category: null, tags: [], verified: false, note: "官方标签未核实（详情页未在预算内就绪）", ...photoFields };
    out.unverified.push(p.id);
    log(`  ✗ ${p.label || p.name}：未核实，officialTags 请留空并在交付时标注`);
  }
  if (m) log(`      图：${m.w || "?"}x${m.h || "?"}（${m.from === "gallery" ? "图集，需目视确认主体" : "poiInfo 主图"}）${cands.length ? `｜更大候选 ${cands[0].w}x${cands[0].h}（换前目视确认）` : ""}`);
}

const outPath = resolve(flags.out || "./poi-detail.json");
writeFileSync(outPath, JSON.stringify(out, null, 2));
// 顺带出内容层骨架：data.json 已含站序与实测值，这里 0 网络写出，
// 省掉「再跑一次生成脚本」那整轮重复算路与一次 Agent 往返。
let stubPath = null;
if (flags["emit-stub"] && !flags.data) log("  提示：--emit-stub 需配合 --data 使用（骨架要复用产物里的站序与实测值），本次已跳过");
if (flags["emit-stub"] && flags.data) {
  const dj = JSON.parse(readFileSync(resolve(flags.data), "utf8"));
  const groups = dj.dayPlans || [{ points: dj.points || [], legs: dj.legs || [] }];
  stubPath = resolve(flags["emit-stub"]);
  writeFileSync(stubPath, JSON.stringify(contentStub(groups, out, dj.depart || flags.depart || null), null, 2));
  log(`  内容层骨架已写出：${stubPath}（零网络，复用本次 data 与 detail）`);
}

// 出口自检：全员无候选却存在低清/未知图，说明换图通路可能被误关（历史事故：尺寸解析错致候选全 0）
const noCand = Object.values(out.points).every((v) => !(v.photoCandidates || []).length);
if (noCand && out.lowRes.length) log(`  ⚠ WARN 全部点都没有图集候选，却有 ${out.lowRes.length} 个低清/未知图——换图通路可能被误关，请检查尺寸解析与图床连通性`);
// 连 photo 字段都没有的点，骨架里也就没有照片可填。历史事故：主图 URL 形态没认全导致静默缺字段。
const noPhoto = Object.values(out.points).filter((v) => !v.photo);
if (noPhoto.length) log(`  ⚠ WARN ${noPhoto.length} 个点没有主图字段：${noPhoto.map((v) => v.label || v.name).join("、")}——请核对 poiInfo 是否真的无图，别是 URL 形态没认出来`);

const okCount = points.length - out.unverified.length;
log(`\n核实 ${okCount}/${points.length} 个点${out.unverified.length ? `，未核实 ${out.unverified.length} 个（留空并标注，不阻断产出）` : ""}`);
if (out.lowRes.length) log(`主图分辨率偏低 ${out.lowRes.length} 个点：${out.lowRes.join("、")}——已给更大候选，换图前必须目视确认主体；不外取网图冒充`);
console.log(JSON.stringify({ out: outPath, stub: stubPath, points: points.length, verified: okCount, unverified: out.unverified, lowRes: out.lowRes }, null, 2));
if (br) await br.close();
process.exit(0);