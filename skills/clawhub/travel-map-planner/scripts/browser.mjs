// 无头浏览器统一生命周期：进程组启动 + 退出兜底 + 临时目录回收 + 陈旧实例清理。
// 为什么必须这样：只给主进程发 SIGTERM，脚本被超时打断或抛异常时整棵子树会被 launchd 收养，
// 实测遗留两个 pv-* 实例存活近 20 小时；累积后每个 browser 进程都向 WindowServer 注册 GUI app，
// 触发 HIServices _RegisterApplication abort，用户侧表现为「Google Chrome 意外退出」弹窗。
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const DESKTOP_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// 浏览器探测四级：环境变量 → 缓存中的 chrome-headless-shell（动态扫，不写死版本/架构）
// → 系统 Chrome/Chromium/Edge → which 兜底。
// 优先 headless-shell 的实测理由：功能等价（详情页文本 2213=2213、底图 82.5% vs 82.98%）
// ＋ 冷启动快约 2.4 倍（~103ms vs ~250ms）＋ 不走 macOS GUI bundle 注册路径。
// 注意：偶发冷崩在 10×2 小样本下未复现，「是否彻底消除崩溃」未经证实，留长期观察。
function scanHeadlessShell() {
  const roots = [
    join(process.env.HOME || "", "Library/Caches/ms-playwright"),
    join(process.env.HOME || "", ".cache/ms-playwright"),
    join(process.env.HOME || "", ".cache/puppeteer"),
  ];
  const found = [];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    let dirs = [];
    try { dirs = readdirSync(root); } catch { continue; }
    for (const d of dirs) {
      if (!/headless.?shell/i.test(d)) continue;
      const base = join(root, d);
      let subs = [];
      try { subs = readdirSync(base); } catch { continue; }
      for (const sub of subs) {
        const cand = join(base, sub, "chrome-headless-shell");
        if (existsSync(cand)) found.push(cand);
        const cand2 = join(base, sub, "chrome-headless-shell.exe");
        if (existsSync(cand2)) found.push(cand2);
      }
      const direct = join(base, "chrome-headless-shell");
      if (existsSync(direct)) found.push(direct);
    }
  }
  // 目录名含版本号，取字典序最大即最新，不硬编码 -1255 / arm64
  found.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));   // 版本号按数值比，字典序会把 999 排到 1255 之后
  return found[found.length - 1] || null;
}

export function findBrowser() {
  if (process.env.AMAP_BROWSER && existsSync(process.env.AMAP_BROWSER)) {
    return { bin: process.env.AMAP_BROWSER, isShell: /headless.?shell/i.test(process.env.AMAP_BROWSER) };
  }
  const shell = scanHeadlessShell();
  if (shell) return { bin: shell, isShell: true };
  for (const c of [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ]) if (existsSync(c)) return { bin: c, isShell: false };
  for (const b of ["chromium", "google-chrome", "chrome"]) {
    try { const p = execFileSync("which", [b], { encoding: "utf8" }).trim(); if (p && existsSync(p)) return { bin: p, isShell: false }; } catch {}
  }
  return null;
}

// 冷启动串行锁：只锁 spawn→port 就绪这 1–2 秒，绝不锁整个抓取期。
// 带 PID + 15 秒过期，防止持锁进程猝死导致死锁。
export const START_LOCK = join(tmpdir(), "travel-map-planner-browser-start.lock");
async function acquireStartLock() {
  for (let i = 0; i < 50; i++) {
    try {
      writeFileSync(START_LOCK, `${process.pid} ${Date.now()}`, { flag: "wx" });
      return true;
    } catch {
      let stale = true;
      try {
        const [pid, ts] = readFileSync(START_LOCK, "utf8").trim().split(/\s+/);
        const age = Date.now() - Number(ts);
        let alive = false;
        try { process.kill(Number(pid), 0); alive = true; } catch {}
        stale = !(age < 15000 && alive);
      } catch {}
      if (stale) { try { rmSync(START_LOCK, { force: true }); } catch {} continue; }
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  return false;   // 拿不到锁也继续，不因锁失败而阻断业务
}
const releaseStartLock = () => { try { rmSync(START_LOCK, { force: true }); } catch {} };

// 只回收「真孤儿或超时」的本技能无头实例：
// 必须查 ppid 与 etime——同宿主并发跑两个攻略任务时（实测上海+桂林重叠 9 分钟），
// 只按前缀匹配会把另一个任务正在正常抓页的 Chrome 一刀杀掉。
// 判据：ppid===1（父 node 已死）或存活 >20 分钟；按 pgid 去重；杀后删临时目录。
export const etimeSeconds = (s) => {
  const m = String(s).trim().match(/^(?:(\d+)-)?(?:(\d+):)?(\d+):(\d+)$/);
  if (!m) return 0;
  return (Number(m[1] || 0) * 86400) + (Number(m[2] || 0) * 3600) + (Number(m[3]) * 60) + Number(m[4]);
};

// 回收判据抽成纯函数便于单测：只有真孤儿或超时才可回收，正在跑的并发任务不动
// 双判据：ppid===1 收真孤儿；超时兜底收「父 node 还活着但卡在 await send() 的僵死实例」
// （CDP send 无超时、ws 断开也不 reject，纯靠 ppid 永远收不掉）。
// 阈值 60 分钟：poi-detail 满载 42 点也就 3–5 分钟，放宽后长任务不会被误杀。
export const isReapable = (ppid, etimeSec, maxAgeSec = 3600) => Number(ppid) === 1 || etimeSec > maxAgeSec;

export function reapStale(prefixes = ["pv-", "poitags-", "tm-"], maxAgeSec = 3600) {
  const groups = new Map();
  let ownPgid = -1;
  try { ownPgid = execFileSync("ps", ["-o", "pgid=", "-p", String(process.pid)], { encoding: "utf8" }).trim() * 1; } catch {}
  try {
    const out = execFileSync("ps", ["-eo", "pid,ppid,pgid,etime,command"], { encoding: "utf8", timeout: 3000 });
    const base = tmpdir();
    for (const line of out.split("\n")) {
      const m = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/);
      if (!m) continue;
      const [, pid, ppid, pgid, etime, cmd] = m;
      if (!(cmd.includes("--headless") || /headless.?shell/i.test(cmd)) || !cmd.includes("--user-data-dir=")) continue;
      const prof = (cmd.match(/--user-data-dir=(\S+)/) || [])[1] || "";
      if (!prof.startsWith(base)) continue;
      const name = prof.slice(prof.lastIndexOf("/") + 1);
      if (!prefixes.some((p) => name.startsWith(p))) continue;
      if (Number(pgid) <= 1 || Number(pgid) === ownPgid) continue;   // 不碰系统组，也不杀自己
      if (!isReapable(ppid, etimeSeconds(etime), maxAgeSec)) continue;   // 正在跑的并发任务不动
      if (!groups.has(pgid)) groups.set(pgid, prof);
    }
  } catch {}
  let killed = 0;
  for (const [pgid, prof] of groups) {
    try { process.kill(-Number(pgid), "SIGKILL"); killed++; } catch {}
    try { rmSync(prof, { recursive: true, force: true }); } catch {}
  }
  return killed;
}

// 冷启动失败最多重试 1 次；首选 headless-shell 失败时回落系统浏览器一次。
// 不做多次重试，避免连续弹多个崩溃框。
export async function launchBrowser(opts = {}) {
  const picked = findBrowser();
  if (!picked) throw new Error("未找到 Chrome/Chromium/headless-shell；可设 AMAP_BROWSER 指向可执行文件");
  const attempts = [{ bin: picked.bin, isShell: picked.isShell }];
  if (picked.isShell) {
    for (const c of ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"]) {
      if (existsSync(c)) { attempts.push({ bin: c, isShell: false }); break; }
    }
  } else {
    attempts.push({ bin: picked.bin, isShell: false });   // 同二进制重试 1 次
  }
  let lastErr = null;
  for (const att of attempts) {
    try { return await launchOnce(att.bin, att.isShell, opts); }
    catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("浏览器启动失败");
}

async function launchOnce(BIN, isShell, opts) {
  const prefix = opts.prefix || "tm-";
  const profile = mkdtempSync(join(tmpdir(), prefix));
  const locked = await acquireStartLock();
  const child = spawn(BIN, [
    ...(isShell ? [] : ["--headless=new"]),   // headless-shell 本身即无头，不需该开关
    "--disable-gpu", "--enable-unsafe-swiftshader", "--no-first-run",
    "--no-default-browser-check", "--use-mock-keychain", "--password-store=basic",
    `--user-data-dir=${profile}`, "--remote-debugging-port=0",
    `--window-size=${opts.width || 1280},${opts.height || 900}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"], detached: true });   // detached → 自成进程组，可整组回收

  let closed = false;
  const SIGS = ["SIGINT", "SIGTERM", "SIGHUP"];
  const onProcExit = () => cleanup();
  const onSignal = () => { cleanup(); process.exit(130); };
  const cleanup = () => {
    if (closed) return;
    closed = true;
    // 监听必须摘掉：回落重试会再走一次 launchOnce，不摘就逐次累积到 MaxListeners 警告
    process.removeListener("exit", onProcExit);
    for (const s of SIGS) process.removeListener(s, onSignal);
    try { process.kill(-child.pid, "SIGKILL"); } catch { try { child.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  };
  // 正常退出、被中断、异常退出都要回收，否则子树被 launchd 收养
  process.once("exit", onProcExit);
  for (const s of SIGS) process.once(s, onSignal);

  let port;
  try {
    port = await new Promise((res, rej) => {
      let buf = "";
      const t = setTimeout(() => rej(new Error("浏览器启动超时")), 25000);
      child.stderr.on("data", (d) => {
        buf += d;
        const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
        if (m) { clearTimeout(t); res(Number(m[1])); }
      });
      child.once("error", (e) => { clearTimeout(t); rej(e); });
      // 冷崩走 exit 而非 error（SIGABRT 不触发 error），不接就要白等 25 秒超时才回落
      child.once("exit", (code, sig) => { clearTimeout(t); rej(new Error(`浏览器冷启动退出 code=${code} sig=${sig}`)); });
    });
  } catch (e) { cleanup(); throw e; }
  finally { if (locked) releaseStartLock(); }   // 锁只覆盖 spawn→port，就绪或失败都必须释放

  try {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error("cdp 连接失败")); });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(String(ev.data));
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push((m.params.args || []).map((a) => a.value ?? a.description ?? "").join(" "));
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(m.params.entry.text);
  };
  ws.onclose = () => { for (const [, p] of pending) p.rej(new Error("cdp 连接已断开")); pending.clear(); };
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;

  await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable"); await send("Network.enable");
  await send("Network.setUserAgentOverride", { userAgent: opts.ua || DESKTOP_UA });

  return {
    send, ev, profile, pid: child.pid, ws, errors,
    // 正常关闭先请浏览器自己退（让子进程有序结束），超时再整组强杀；
    // 信号/exit 兜底仍走 cleanup 的立即强杀，避免退出路径卡住。
    close: async () => {
      try { await Promise.race([send("Browser.close"), new Promise((r) => setTimeout(r, 800))]); } catch {}
      // 等子进程真正退出再删目录：强杀后立刻 rmSync 可能撞上未释放的文件句柄
      if (child.exitCode === null) {
        await Promise.race([new Promise((r) => child.once("exit", r)), new Promise((r) => setTimeout(r, 300))]);
      }
      try { ws.close(); } catch {}
      cleanup();
    },
  };
  } catch (e) { cleanup(); throw e; }
}