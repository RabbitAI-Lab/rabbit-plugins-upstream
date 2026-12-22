// 通用池页验收：滚动全程逐屏核对「带 src ≤2」与底图渲染；滚完后核对全部内容（图/文/链接）。
// 用法：node verify-render.mjs <html> <data.json> <label> [--max 2] [--no-content]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { launchBrowser, reapStale } from "./browser.mjs";
import { scanContentFile, staticReport, NOT_VERIFIED } from "./static-check.mjs";

const OUT = "/tmp/pool-verify";
mkdirSync(OUT, { recursive: true });
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const htmlPath = process.argv[2];
const dataPath = process.argv[3];
const label = process.argv[4] || "page";
const MAX = Number((process.argv.find((a, i) => process.argv[i - 1] === "--max")) || 2);
const noContent = process.argv.includes("--no-content");
const contentPath = process.argv.find((a, i) => process.argv[i - 1] === "--content") || null;
const offline = process.argv.includes("--offline");

// 内容层 schema 与 HTML 静态断言的判据统一在 static-check.mjs，生成脚本末尾也调同一份，
// 避免各写一份导致口径漂移（实测宿主里 Agent 因浏览器崩溃自写过复刻脚本）。
const html = readFileSync(htmlPath, "utf8");
const data = JSON.parse(readFileSync(dataPath, "utf8"));
const contentScan = scanContentFile(contentPath, data);
const allPoints = data.dayPlans ? data.dayPlans.flatMap((d) => d.points) : (data.points || [data.point]);
const expectMaps = data.dayMaps ? data.dayMaps.length + 1 : 1;  // 多日 +1 为全局总览图；单日只有路线图（总览与路线同点集，冗余已去掉）

// 离线档：只跑静态判据，绝不标全量 PASS。底图/WebGL/溢出/naturalWidth 只有真浏览器能验。
if (offline) {
  const j = contentPath && existsSync(contentPath) ? JSON.parse(readFileSync(contentPath, "utf8")) : null;
  const r = staticReport(html, j, data);
  console.log(`\n=== ${label} (offline) ===`);
  console.log(`${r.ok ? "STATIC-OK" : "STATIC-FAIL"}（仅静态规则，未验浏览器渲染）  图${r.counts.imgs} 地图${r.counts.frames}/${expectMaps} 表${r.counts.tables}`);
  console.log(`        未验：${NOT_VERIFIED.join("、")}`);
  if (r.issues.length) r.issues.forEach((x) => console.log("        ✗ " + x));
  if (r.warns.length) r.warns.forEach((x) => console.log("        WARN " + x));
  process.exit(r.ok ? 0 : 1);
}

const server = createServer((q, r) => { r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); r.end(html); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

// 浏览器生命周期交给 browser.mjs：进程组回收 + 退出兜底 + 陈旧实例清理。
// 旧写法只 child.kill()，脚本被打断时子树被 launchd 收养，实测遗留近 20 小时。
reapStale(["pv-", "poitags-", "tm-"]);
// 裸 await 会让启动失败变成未捕获崩溃、零处置指引（实测宿主里连崩三次，Agent 只能自写离线脚本）。
let main;
try { main = await launchBrowser({ prefix: "pv-", width: 1280, height: 900 }); }
catch (e) {
  server.close();
  console.error(`无法启动浏览器：${e.message}。`);
  console.error(`处置：改用 --offline 只跑静态判据（输出 STATIC-OK，不是 PASS）；或设 AMAP_BROWSER 指向可用浏览器后重试。`);
  console.error(`注意：底图瓦片、WebGL、横向溢出、图片 naturalWidth 离线档验不了，别把 STATIC-OK 当全量 PASS——PASS 只保留给跑过真浏览器的全量档。`);
  process.exit(3);
}

const MAP_ANALYZE = (b64) => `(() => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let map = 0, white = 0, total = 0;
    for (let p = 0; p < d.length; p += 4) {
      const r = d[p], gg = d[p+1], b = d[p+2]; total++;
      const mx = Math.max(r,gg,b), mn = Math.min(r,gg,b);
      if (mx > 238 && mx - mn < 8) { white++; continue; }
      if ((b > r + 6 && b > 195 && gg > 200 && r < 235) || (r > 225 && gg > 218 && b > 200 && b < 238 && r - b > 6)
        || (gg > r + 6 && gg > b + 6 && gg > 195) || (mx > 240 && mx - mn < 14 && mn > 225 && mn <= 238)) map++;
    }
    resolve(JSON.stringify({ mapPct: +(map/total*100).toFixed(2), whitePct: +(white/total*100).toFixed(2) }));
  };
  img.src = 'data:image/png;base64,${b64}';
}))()`;

async function run(width, height, mobile, tag) {
  main.errors.length = 0;
  await main.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  await main.send("Page.navigate", { url: `http://127.0.0.1:${port}/` });
  await sleep(9000);

  // 地图容器：池页用 [data-pool-frame]，单图页（citywalk）是裸 iframe。
  // 必须兼容两者——否则单图页的地图循环为空、mapsOk 空数组恒真，等于没验地图。
  const frames = JSON.parse((await main.send("Runtime.evaluate", { expression: `(() => {
    const pools=[...document.querySelectorAll('[data-pool-frame]')];
    const els = pools.length ? pools : [...document.querySelectorAll('iframe')];
    return JSON.stringify(els.map(f=>{const r=f.getBoundingClientRect();
      return {top:r.top+window.scrollY,height:r.height};}));
  })()`, returnByValue: true })).result.value);
  const docH = JSON.parse((await main.send("Runtime.evaluate", { expression: `JSON.stringify({h:document.documentElement.scrollHeight})`, returnByValue: true })).result.value).h;

  // 逐个地图：滚到框中心对齐视口中心 → 等加载 → 查 src 数 + 截视口按框裁剪分析
  const mapResults = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const targetY = Math.max(0, Math.min(f.top + f.height / 2 - height / 2, docH - height));
    await main.send("Runtime.evaluate", { expression: `window.scrollTo(0,${targetY})` });
    await sleep(9000);
    const state = JSON.parse((await main.send("Runtime.evaluate", { expression: `(() => {
      const pools=[...document.querySelectorAll('[data-pool-frame]')];
      const fs = pools.length ? pools.map(p=>p.querySelector('iframe')) : [...document.querySelectorAll('iframe')];
      const withSrc=fs.filter(x=>x.getAttribute('src')).length;
      const me=fs[${i}];
      const r=me.getBoundingClientRect();
      return JSON.stringify({withSrc,total:fs.length,meHasSrc:!!me.getAttribute('src'),
        rect:{x:Math.max(0,r.x),y:Math.max(0,r.y),width:r.width,height:Math.min(r.height,window.innerHeight-Math.max(0,r.y))},
        visible:r.top<window.innerHeight&&r.bottom>0});
    })()`, returnByValue: true })).result.value);
    const shot = await main.send("Page.captureScreenshot", { format: "png" });
    // 裁剪分析
    await main.send("Page.navigate", { url: "about:blank" }); await sleep(500);
    const crop = JSON.parse((await main.send("Runtime.evaluate", { expression: `(() => new Promise((resolve) => {
      const R=${JSON.stringify(state.rect)}; const img=new Image();
      img.onload=()=>{const c=document.createElement('canvas');c.width=Math.round(R.width);c.height=Math.round(R.height);
        const g=c.getContext('2d');g.drawImage(img,Math.round(R.x),Math.round(R.y),c.width,c.height,0,0,c.width,c.height);
        resolve(JSON.stringify({b64:c.toDataURL('image/png').split(',')[1]}));};
      img.src='data:image/png;base64,${shot.data}';}))()`, returnByValue: true, awaitPromise: true })).result.value);
    let px = JSON.parse((await main.send("Runtime.evaluate", { expression: MAP_ANALYZE(crop.b64), returnByValue: true, awaitPromise: true })).result.value);
    let bestCrop = crop.b64, attempts = 1;
    // 底图瓦片可能比路线层晚到（实测移动端骑行图首测 2.23%、桌面同图 64%）。
    // 未达判定线时再等再测，最多 3 次；区分「加载慢」与「真的不渲染」，避免假失败。
    while (px.mapPct <= 3 && attempts < 3) {
      attempts++;
      await main.send("Page.navigate", { url: `http://127.0.0.1:${port}/` }); await sleep(7000);
      await main.send("Runtime.evaluate", { expression: `window.scrollTo(0,${targetY})` });
      await sleep(12000);
      const s2 = await main.send("Page.captureScreenshot", { format: "png" });
      await main.send("Page.navigate", { url: "about:blank" }); await sleep(500);
      const c2 = JSON.parse((await main.send("Runtime.evaluate", { expression: `(() => new Promise((resolve) => {
        const R=${JSON.stringify(state.rect)}; const img=new Image();
        img.onload=()=>{const c=document.createElement('canvas');c.width=Math.round(R.width);c.height=Math.round(R.height);
          const g=c.getContext('2d');g.drawImage(img,Math.round(R.x),Math.round(R.y),c.width,c.height,0,0,c.width,c.height);
          resolve(JSON.stringify({b64:c.toDataURL('image/png').split(',')[1]}));};
        img.src='data:image/png;base64,${s2.data}';}))()`, returnByValue: true, awaitPromise: true })).result.value);
      const p2 = JSON.parse((await main.send("Runtime.evaluate", { expression: MAP_ANALYZE(c2.b64), returnByValue: true, awaitPromise: true })).result.value);
      if (p2.mapPct > px.mapPct) { px = p2; bestCrop = c2.b64; }
    }
    writeFileSync(join(OUT, `${label}-${tag}-map${i + 1}.png`), Buffer.from(bestCrop, "base64"));
    await main.send("Page.navigate", { url: `http://127.0.0.1:${port}/` }); await sleep(7000);
    mapResults.push({ i: i + 1, ...state, ...px, attempts });
    console.log(`  [${tag}] 地图${i + 1}: 带src=${state.withSrc}/${state.total} 本图带src=${state.meHasSrc} 底图=${px.mapPct}% 纯白=${px.whitePct}%${attempts > 1 ? `（第 ${attempts} 次测得，首测瓦片未到）` : ""}`);
  }

  // 滚完全页触发 lazy 图：慢滚 + 轮询等到全部加载完成（固定 sleep 在长页上会假失败）
  for (let y = 0; y < docH; y += Math.floor(height * 0.7)) {
    await main.send("Runtime.evaluate", { expression: `window.scrollTo(0,${y})` });
    await sleep(1600);
  }
  let shots = [];
  for (let attempt = 0; attempt < 20; attempt++) {
    shots = JSON.parse((await main.send("Runtime.evaluate", { expression: `JSON.stringify([...document.querySelectorAll('.shot img, .hero img:not([data-cover])')].map(i=>({ok:i.complete&&i.naturalWidth>0})))`, returnByValue: true })).result.value);
    if (shots.length && shots.every((s) => s.ok)) break;
    // 未加载完：滚到第一张未加载的图，再等
    await main.send("Runtime.evaluate", { expression: `(()=>{const i=[...document.querySelectorAll('.shot img, .hero img:not([data-cover])')].find(x=>!(x.complete&&x.naturalWidth>0));if(i)i.scrollIntoView({block:'center'});})()` });
    await sleep(2000);
  }
  await main.send("Runtime.evaluate", { expression: `window.scrollTo(0,0)` }); await sleep(1500);
  const content = JSON.parse((await main.send("Runtime.evaluate", { expression: `(() => {
    const names=${JSON.stringify(allPoints.map((p) => p.label || p.name))};
    const txt=document.body.innerText||'';
    return JSON.stringify({
      scrollW:document.documentElement.scrollWidth,innerW:window.innerWidth,
      shots:[...document.querySelectorAll('.shot img, .hero img:not([data-cover])')].map(i=>({ok:i.complete&&i.naturalWidth>0,complete:i.complete,nw:i.naturalWidth,src:(i.currentSrc||i.src||'').slice(-42)})),
      intros:document.querySelectorAll('.intro').length,
      whys:document.querySelectorAll('.why').length,
      srcLinks:document.querySelectorAll('.src a').length,
      stops:document.querySelectorAll('.stop').length,
      namesHit:names.filter(n=>txt.includes(n)).length,namesTotal:names.length,
      links:document.querySelectorAll('a[target=_blank]').length,
      relOk:[...document.querySelectorAll('a[target=_blank]')].every(a=>(a.rel||'').includes('noopener')),
      transfers:document.querySelectorAll('.transfer').length,
      days:document.querySelectorAll('.day').length,
      leadLen:(document.querySelector('.lead')?.innerText||'').trim().length,
      briefItems:document.querySelectorAll('.brief > div').length,
      rateNodes:document.querySelectorAll('.rate, .reviews, .meta').length,
      officialTagRows:document.querySelectorAll('.tags.official').length,
      authoredTagRows:document.querySelectorAll('.tags:not(.official)').length,
      roleNotes:document.querySelectorAll('.why .role').length,
      failedLegs:(txt.match(/算路失败/g)||[]).length,
      transferFailed:document.querySelectorAll('.transfer-failed').length,
      departShown:/出发/.test(txt),
      leadText:(document.querySelector('.lead')?.innerText||'').trim(),
      whyTexts:[...document.querySelectorAll('.why')].map(e=>e.innerText||''),
      briefTexts:[...document.querySelectorAll('.brief dd')].map(e=>e.innerText||''),
      autoBriefTexts:[...document.querySelectorAll('.brief [data-auto] dd')].map(e=>e.innerText||''),
      toc:document.querySelectorAll('.toc').length,
      ovMaps:document.querySelectorAll('.ovmap').length,
      tlTables:document.querySelectorAll('.tl').length,
      tlRows:document.querySelectorAll('.tl tbody tr').length,
      tlBadRows:document.querySelectorAll('.tl tr.bad').length,
      loadRows:document.querySelectorAll('.load:not(.load-note)').length,
      tagCounts:[...document.querySelectorAll('.tags.official')].map(e=>e.querySelectorAll('span:not(.tags-label)').length),
      navLabels:[...document.querySelectorAll('.acts a')].map(a=>(a.innerText||'').trim()).filter(t=>/导航$/.test(t)),
      metaChips:document.querySelectorAll('.stopmeta').length,
      consRows:document.querySelectorAll('.cons li').length,
      blockIds:[...document.querySelectorAll('.blk')].map(e=>e.id),
      cliLeak:(txt.match(/--[a-z][a-z-]{2,}/g)||[]),
      imgSrcs:[...document.querySelectorAll('img')].map(i=>i.getAttribute('src')||''),
      legAltRows:document.querySelectorAll('.leg-alts').length,
      legWhyRows:document.querySelectorAll('.leg-why').length,
      imgResources:performance.getEntriesByType('resource').filter(r=>/showpic/.test(r.name)).map(r=>({name:r.name.slice(-30),dur:Math.round(r.duration),size:r.transferSize,status:r.responseStatus??null})),
      reviewText:/条评价/.test(txt)
    });
  })()`, returnByValue: true })).result.value);
  const full = await main.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  writeFileSync(join(OUT, `${label}-${tag}-full.png`), Buffer.from(full.data, "base64"));

  const webgl = main.errors.filter((e) => /WebGL|OES_element|ANGLE_instanced/i.test(e)).length;
  const overflow = content.scrollW > content.innerW + 1;
  const mapsOk = mapResults.length === expectMaps && mapResults.every((m) => m.withSrc <= MAX && m.meHasSrc && m.mapPct > 3);
  // 照片数应等于「有 photo 的站点数」，不是站点总数——否则任一站缺图即假失败
  const withPhoto = allPoints.filter((p) => p.photo).length;
  let shotsOk = content.shots.length === withPhoto && content.shots.every((s) => s.ok);
  let neededRetry = false;
  // 内容-数据一致性：有内容时每站必须有 intro/why/位置句/来源；无内容时不得出现编造内容
  const n = allPoints.length;
  const withIntro = allPoints.filter((p) => p.intro).length;
  const contentOk = content.namesHit === content.namesTotal && content.relOk
    && (noContent
      ? (content.intros === 0 && content.srcLinks === 0)
      : (content.intros === withIntro && content.whys === n && content.roleNotes === n && content.srcLinks > 0
         && content.officialTagRows === allPoints.filter((p) => (p.officialTags || []).length).length
         && content.authoredTagRows === allPoints.filter((p) => (p.tags || []).length).length));
  // 结构一致性：天数块 / 转移块 / 段失败标注 与 data.json 对齐
  const expectDays = data.dayPlans ? data.dayPlans.length : 0;
  const expectTransfers = data.transfers ? data.transfers.length : 0;
  const expectFailed = (data.dayPlans ? data.dayPlans.flatMap((d) => d.legs) : (data.legs || [])).filter((l) => l.failed || l.meters == null).length
    + (data.transfers || []).filter((t) => t.failed).length;
  const structOk = content.days === expectDays && content.transfers === expectTransfers
    && content.transferFailed === (data.transfers || []).filter((t) => t.failed).length
    && content.failedLegs >= expectFailed;
  const departOk = data.depart ? content.departShown : true;
  // 行程整体介绍必须存在且有实质文字；评分/评价数必须已彻底移除
  const overviewOk = content.leadLen >= 40;
  const ratingsRemoved = content.rateNodes === 0 && !content.reviewText;
  const schemaOk = !contentScan.checked || (contentScan.issues.length === 0 && contentScan.arrowIssues.length === 0);
  // 脚本自生成事实的准确性：日卡声称的各方式段数必须与 data.json 的实际采用方式一致。
  // 这类错误本项目犯过（文案写死段数而与实际数据不符），故加断言而非只靠人眼。
  const allLegs = data.dayPlans ? data.dayPlans.flatMap((d) => d.legs) : (data.legs || []);
  // 只扫脚本生成的 brief 项（data-auto），避免内容层文本干扰。
  // 用 length 判断回落：空数组是 truthy，`[] || fallback` 不会回落（旧产物会因此假 FAIL）。
  const autoTexts = content.autoBriefTexts || [];
  const briefJoined = (autoTexts.length ? autoTexts : (content.briefTexts || [])).join(" ");
  // 脚本事实核对：日卡声称的「各方式段数」必须与 data.json 的实际采用方式一致。
  const MODES = { 步行: "walk", 骑行: "ride", "公交/地铁": "bus", 驾车: "car", 摩托车: "motor" };
  const actual = {};
  allLegs.forEach((l) => { const m = l.recommend?.mode || l.mode; if (m) actual[m] = (actual[m] || 0) + 1; });
  const claimed = {};
  for (const [label, key] of Object.entries(MODES)) {
    const n = [...briefJoined.matchAll(new RegExp(label + "\\s*(\\d+)\\s*段", "g"))].reduce((s, m) => s + Number(m[1]), 0);
    if (n) claimed[key] = n;
  }
  const keys = new Set([...Object.keys(actual), ...Object.keys(claimed)]);
  const factsOk = [...keys].every((k) => (actual[k] || 0) === (claimed[k] || 0));
  const factDetail = [...keys].map((k) => `${k} 声称${claimed[k] || 0}/实际${actual[k] || 0}`).join("，") || "无段";
  // 多方式对照必须与 data 的 alternatives 数量一致（有候选就要展示出来）
  const altRows = content.legAltRows ?? 0;
  const expectAltRows = allLegs.filter((l) => (l.alternatives || []).length > 1).length;
  const altsOk = altRows === expectAltRows;
  if (!shotsOk) {
    console.log("        未加载图片明细（区分网络抖动与真实回归）：");
    content.shots.forEach((s, i) => { if (!s.ok) console.log(`          图${i + 1} complete=${s.complete} naturalWidth=${s.nw} src=…${s.src}`); });
    console.log("        图片资源计时（status/duration/transferSize）：");
    (content.imgResources || []).slice(0, 10).forEach((r) => console.log(`          …${r.name} status=${r.status} ${r.dur}ms ${r.size}B`));
    // 整页 reload 重试一次：能把「请求挂起」与「轮询逻辑」区分开
    console.log("        整页 reload 重试一次…");
    await main.send("Page.navigate", { url: `http://127.0.0.1:${port}/` });
    await sleep(8000);
    for (let y = 0; y < docH; y += Math.floor(height * 0.7)) {
      await main.send("Runtime.evaluate", { expression: `window.scrollTo(0,${y})` });
      await sleep(1600);
    }
    await sleep(4000);
    const retry = JSON.parse((await main.send("Runtime.evaluate", { expression: `JSON.stringify([...document.querySelectorAll('.shot img, .hero img:not([data-cover])')].map(i=>({ok:i.complete&&i.naturalWidth>0})))`, returnByValue: true })).result.value);
    const retryOk = retry.length === withPhoto && retry.every((s) => s.ok);
    console.log(`        重试结果：${retry.filter((s) => s.ok).length}/${retry.length} 加载 → ${retryOk ? "重试通过（首次属请求挂起/轮询抖动）" : "重试仍失败（更可能是真实回归）"}`);
    if (retryOk) { content.shots = retry; shotsOk = true; neededRetry = true; }
  }
  // ── 实战化新增断言 ──────────────────────────────────────────────
  const expectDaysTl = data.timing ? data.timing.length : 0;
  const expectRows = data.timing ? data.timing.reduce((s, t) => s + t.rows.length, 0) : 0;
  const timelineOk = !data.timing || (content.tlTables === expectDaysTl && content.tlRows === expectRows && content.loadRows === expectDaysTl);
  // 总览图：marker 形态，单图页与多日页都应有 1 张
  const ovMapOk = content.ovMaps === (data.dayMaps ? 1 : 0);  // 单日总览与路线同点集，已去冗余
  const tocOk = content.toc === 1;
  // 官方标签不得超过脚本上限（精选由内容层做，脚本兜底截断）
  const tagCapOk = !data.tagMax || content.tagCounts.every((n) => n <= data.tagMax);
  // 导航按钮方式必须与「到该站实际采用方式」一致，不能一律步行
  const MODE_CN = { walk: "步行", ride: "骑行", bus: "公交/地铁", car: "驾车", motor: "摩托车" };
  const expectNav = allPoints.map((p, i) => {
    const legsOf = data.dayPlans ? data.dayPlans.find((d) => d.points.some((x) => x.id === p.id))?.legs : data.legs;
    const idx = data.dayPlans ? data.dayPlans.find((d) => d.points.some((x) => x.id === p.id)).points.findIndex((x) => x.id === p.id) : i;
    const prev = idx === 0 ? null : legsOf?.[idx - 1];
    let mode = prev?.recommend?.mode || prev?.mode;
    if (!mode) {   // 首站按当日主导方式（里程占比最大）
      const sum = {};
      for (const l of legsOf || []) {
        const m = l?.recommend?.mode || l?.mode; if (!m) continue;
        const a = (l.alternatives || []).find((x) => x.mode === m);
        sum[m] = (sum[m] || 0) + (a ? a.meters : (l.meters || 0));
      }
      mode = Object.entries(sum).sort((a, b) => b[1] - a[1])[0]?.[0] || "walk";
    }
    return `${MODE_CN[mode]}导航`;
  });
  const navOk = content.navLabels.length === expectNav.length && content.navLabels.every((t, i) => t === expectNav[i]);
  // 工具参数不得泄漏到面向用户的产物里
  const cliOk = content.cliLeak.length === 0;
  // 图片 URL：不得双问号，必须 https
  const imgOk = content.imgSrcs.every((u) => !u || (u.startsWith("https://") && (u.match(/\?/g) || []).length <= 1));
  // 内容层给了区块就必须渲染出来
  const ex = data.extras || {};
  const expectBlocks = [["meals", ex.meals], ["lodging", ex.lodging], ["return", ex.returnTrip], ["checklist", ex.checklist], ["planb", ex.planB], ["budget", ex.budget]]
    .filter(([, v]) => Array.isArray(v) && v.length).map(([k]) => k);
  if (ex.cityTransit?.lines?.length) expectBlocks.push("transit");
  const blocksOk = expectBlocks.every((id) => content.blockIds.includes(id));
  // 冲突必须在页面上可见（不能只打在 stderr）
  const expectConflicts = (data.conflicts || []).length;
  const conflictsOk = expectConflicts === 0 || content.tlBadRows >= expectConflicts;
  // 途经点徽标核验：底图占比查不出「画错路线」。把地图 URL 当页面直接打开数 经N 徽标，
  // 因为宿主页面读不到跨域 iframe 内容。徽标数应等于 via 点数。
  const mapUrls = (data.dayMaps || []).map((m) => m.url).concat(data.dayMaps ? [] : [data.mapUrl]).filter(Boolean);
  let viaOk = true; const viaDetail = [];
  for (const u of mapUrls) {
    const viaRaw = (u.match(/[?&]via=([^&]*)/) || [])[1];
    const expectVia = viaRaw ? decodeURIComponent(viaRaw).split(";").filter(Boolean).length : 0;
    await main.send("Page.navigate", { url: u });
    await sleep(13000);
    const t = (await main.send("Runtime.evaluate", { expression: "document.body ? document.body.innerText : ''", returnByValue: true })).result.value || "";
    const got = (t.match(/经\d+/g) || []).length;
    viaDetail.push(`${got}/${expectVia}`);
    if (got !== expectVia) viaOk = false;
  }
  if (mapUrls.length) await main.send("Page.navigate", { url: `http://127.0.0.1:${port}/` });

  const orphanOk = !(data.orphanLegKeys || []).length;
  const ok = mapsOk && shotsOk && contentOk && structOk && departOk && overviewOk && ratingsRemoved && schemaOk && factsOk && altsOk && timelineOk && ovMapOk && tocOk && tagCapOk && navOk && cliOk && imgOk && blocksOk && conflictsOk && viaOk && orphanOk && !overflow && webgl === 0;
  console.log(`  [${tag}] ${ok ? "PASS" : "FAIL"}  图${content.shots.filter((s) => s.ok).length}/${content.shots.length}真加载 点名${content.namesHit}/${content.namesTotal} 介绍${content.intros} 理由${content.whys} 史料${content.srcLinks} 外链relOk=${content.relOk} 溢出=${overflow} WebGL=${webgl}${content.days ? ` 天数块=${content.days} 转移=${content.transfers}` : ""}`);
  const nws = content.shots.map((s) => s.nw).filter((n) => n > 0);
  const nwRange = nws.length ? `${Math.min(...nws)}–${Math.max(...nws)}px` : "无";
  console.log(`        导语${content.leadLen}字 要点${content.briefItems}项 | 评分残留=${content.rateNodes} 评价文案=${content.reviewText} | 照片${content.shots.length}/应有${withPhoto} 实际宽度${nwRange}`);
  console.log(`        内容一致=${contentOk}（intro ${content.intros}/${withIntro} why ${content.whys}/${n} 位置句 ${content.roleNotes}/${n} 官方标签行 ${content.officialTagRows} 归纳行 ${content.authoredTagRows}）结构一致=${structOk}（天 ${content.days}/${expectDays} 转移 ${content.transfers}/${expectTransfers} 失败标注 ${content.failedLegs}≥${expectFailed}）出发时刻声明=${departOk}`);
  console.log(`        实战块：时间轴${content.tlTables}/${expectDaysTl}表·${content.tlRows}/${expectRows}行=${timelineOk} 总览图${content.ovMaps}=${ovMapOk} 目录${content.toc}=${tocOk} 标签上限=${tagCapOk} 导航方式=${navOk} 无CLI泄漏=${cliOk} 图片URL=${imgOk} 区块=${blocksOk} 冲突可见=${conflictsOk} 途经徽标=${viaDetail.join(",")||"无"}=${viaOk} 孤儿推荐键=${(data.orphanLegKeys||[]).length}=${orphanOk}`);
  if (!navOk) console.log(`          导航期望 ${expectNav.join(",")} ／ 实际 ${content.navLabels.join(",")}`);
  if (!cliOk) console.log(`          CLI 泄漏：${content.cliLeak.join(" ")}`);
  if (!imgOk) console.log(`          问题图片：${content.imgSrcs.filter((u) => u && (!u.startsWith("https://") || (u.match(/\?/g) || []).length > 1)).join(" ")}`);
  console.log("        脚本事实核对=" + (factsOk ? "一致" : "不一致") + `（${factDetail}）｜多方式对照 ${altRows}/${expectAltRows} 段=${altsOk ? "齐" : "缺"}｜推荐说明 ${content.legWhyRows ?? 0} 条` + (neededRetry ? " | 图片首次未加载，reload 重试后通过" : ""));
  if (contentScan.checked) {
    if (contentScan.arrowIssues?.length) console.log("        有向边校验 FAIL：" + contentScan.arrowIssues.join("；"));
  if (contentScan.warns?.length) console.log("        承接句式 WARN（需复核）：" + contentScan.warns.join("；"));
  console.log("        内容 schema（禁位置/时段断言）=" + (schemaOk ? "通过" : "违反 " + contentScan.issues.length + " 处"));
    contentScan.issues.slice(0, 8).forEach((x) => console.log("          - " + x));
  }
  return { tag, ok, mapResults, content };
}

const rs = [];
rs.push(await run(1280, 900, false, "desktop"));
rs.push(await run(390, 844, true, "mobile"));
console.log(`\n=== ${label} ===`);
for (const r of rs) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.tag}`);
console.log(`截图: ${OUT}`);
await main.close(); server.close(); await sleep(900);
process.exit(rs.every((r) => r.ok) ? 0 : 1);