#!/usr/bin/env node
'use strict';

/**
 * 故事原型图谱按需召回工具（零第三方依赖）
 *
 * 从 ZenStory 故事原型图谱公开机器可读端点（或本地缓存 / 本地目录）按需拉取并过滤脱敏桥段原型卡：
 *   - 索引端点：<baseUrl>/org/archetypes/search-index.json（回退 <baseUrl>/zh/research/atlas.md）
 *   - 赛道卡片：<baseUrl>/zh/research/<mode>/<slug>.md（亦支持结构化 .json / .min.json）
 *
 * 用法：
 *   node archetype-recall.js \
 *     [--project <书目录或短篇目录>] \
 *     [--track <long/slug|short/slug|slug>] [--genre <流派名>] [--mode <long|short>] \
 *     [--world <故事背景>] [--stage <阶段名|序号1..5|opening|mid|climax|unstuck>] [--leaf <子类名>] \
 *     [--band <1-3|4-15|16-50|51-100|51-150|151+>] [--chapters <A-B>] [--chapter <N>] \
 *     [--query <关键词>] [--limit <N>] [--chains] [--list-tracks] \
 *     [--cache-dir <目录>] [--project-cache] [--ttl-hours <H>] \
 *     [--base-url <URL>] [--data-dir <本地目录>] [--track-file <本地JSON或MD>] \
 *     [--offline] [--refresh] [--json]
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');

const DEFAULT_BASE_URL = process.env.ZENSTORY_ARCHETYPES_BASE_URL || 'https://zenstory.ai';
const DEFAULT_TTL_HOURS = 24;
const DEFAULT_TIMEOUT_MS = 4500;
const DEFAULT_LIMIT = 6;
const MAX_LIMIT = 30;
const MAX_REDIRECTS = 3;

// 内置 58 个线上实证题材赛道（36 长篇 + 22 短篇），冷启动与完全离线时也可直接映射正式流派包名。
const BUILTIN_TRACKS = [
  ['long', 'chuantong-xuanhuan', '传统玄幻仙侠'],
  ['long', 'xingzhen-tanan', '刑侦探案悬疑'],
  ['long', 'dongman-yansheng', '动漫男频衍生'],
  ['long', 'lishi-quanmou', '历史架空权谋'],
  ['long', 'lishi-tianmu', '历史脑洞天幕'],
  ['long', 'gudai-zhongtian', '古代种田经商'],
  ['long', 'guyan-zhaidou', '古言宅斗重生'],
  ['long', 'guyan-chuanshu', '古言脑洞穿书'],
  ['long', 'nvpin-niandai-junhun', '女频年代军婚'],
  ['long', 'nvpin-moshi-tunhuo', '女频末世天灾囤货'],
  ['long', 'nvpin-majia', '女频马甲星光'],
  ['long', 'guanchang-shangzhan', '官场商战职场'],
  ['long', 'jiazu-zongmen', '家族宗门修仙'],
  ['long', 'huanxiang-yanqing', '幻想言情仙侠'],
  ['long', 'yushou-zhuanzhi', '御兽全民转职'],
  ['long', 'kuaichuan-wuxian', '快穿无限流'],
  ['long', 'xuanyi-lingyi', '悬疑灵异'],
  ['long', 'kangzhan-diezhan', '抗战谍战军事'],
  ['long', 'moshi-kehuan', '末世规则科幻'],
  ['long', 'youxi-dianjing', '游戏电竞体育'],
  ['long', 'keyan-heikeji', '爱国科研黑科技'],
  ['long', 'xuanhuan-fantaolu', '玄幻脑洞反套路'],
  ['long', 'xianyan-chigua', '现言脑洞吃瓜'],
  ['long', 'nanpin-niandai-xiangcun', '男频年代乡村'],
  ['long', 'nanpin-wenyu', '男频文娱华娱'],
  ['long', 'nanpin-chongsheng-qingchun', '男频重生青春'],
  ['long', 'meishi-jingying', '美食日常经营'],
  ['long', 'zhichang-hunlian', '职场婚恋现实'],
  ['long', 'xifang-qihuan', '西方奇幻领主'],
  ['long', 'zhutian-chuansuo', '诸天万界穿梭'],
  ['long', 'haomen-nuelian', '豪门虐恋追妻'],
  ['long', 'dushi-shenhao', '都市日常神豪'],
  ['long', 'dushi-naodong-xitong', '都市脑洞系统'],
  ['long', 'dushi-xiuzhen', '都市高手修真'],
  ['long', 'dushi-gaowu', '都市高武异能'],
  ['long', 'xiaoyuan-tianchong', '青春校园甜宠'],
  ['short', 'zhuiqi-huozangchang', '追妻火葬场'],
  ['short', 'shiqing-dalian', '世情打脸'],
  ['short', 'qinqing-jiushu', '亲情温情救赎'],
  ['short', 'xianxia-qihuan', '仙侠奇幻'],
  ['short', 'guyan-qingyuan', '古言情缘'],
  ['short', 'fuchou-dalian', '复仇打脸'],
  ['short', 'yulequan-mingxing', '娱乐圈明星'],
  ['short', 'zhaidou-gongdou', '宅斗宫斗'],
  ['short', 'niandai-chongsheng-dalian', '年代重生打脸'],
  ['short', 'zongcai-haomen', '总裁豪门'],
  ['short', 'xuanyi', '悬疑'],
  ['short', 'moshi-qiusheng', '末世重生求生'],
  ['short', 'xiaoyuan-anlian', '校园青春暗恋'],
  ['short', 'tianchong', '甜宠'],
  ['short', 'nanpin-lishi-jiakong', '男频历史架空'],
  ['short', 'nanpin-xuanhuan-gaowu', '男频玄幻高武'],
  ['short', 'nanpin-dushi-fansha', '男频都市反杀'],
  ['short', 'nanpin-chongsheng-xiaoyuan', '男频重生校园'],
  ['short', 'zhichang-fansha', '职场行业反杀'],
  ['short', 'naodong-sheding', '脑洞设定流'],
  ['short', 'guize-guaitan', '规则民俗怪谈'],
  ['short', 'dushi-xuanxue', '都市玄学奇幻'],
];

const BAND_ORDER = ['1-3', '4-15', '16-50', '51-100', '51-150', '151+'];
const BAND_DISPLAY = {
  '1-3': '常放黄金三章',
  '4-15': '4–15 章',
  '16-50': '16–50 章',
  '51-100': '51–100 章',
  '51-150': '51–150 章',
  '151+': '151+ 章',
};

const USAGE = [
  '用法: node archetype-recall.js [选项]',
  '  --project <目录>        从长篇（设定/题材定位.md）或短篇（设定.md）自动识别流派包与篇幅模式',
  '  --track <mode/slug>     显式指定赛道（如 long/chuantong-xuanhuan 或 short/zhuiqi-huozangchang）',
  '  --genre <流派名>        按中文流派名定位赛道（如 传统玄幻仙侠、追妻火葬场），可配合 --mode long|short',
  '  --world <故事背景>      按故事背景过滤（如 仙侠玄幻、现代、古风、末世系统、科幻怪谈）',
  '  --stage <阶段>          按推进阶段名、序号（1..5）或别名（opening|mid|climax|unstuck）过滤',
  '  --leaf <分类>           按子分类（桥段分类）过滤',
  '  --band <章节段>         按章节段过滤（1-3 | 4-15 | 16-50 | 51-100）',
  '  --chapters <A-B>        按目标章节范围自动匹配章节段（亦支持 --chapter <N>）',
  '  --query <关键词>        按冲突词、桥段动作或变体检索排序（如 "退婚 打脸"）',
  '  --limit <N>             最多返回卡片数（默认 6，上限 30）',
  '  --chains                一并输出该赛道「热书常用的连环套路」',
  '  --list-tracks           列出全部可用题材赛道',
  '  --cache-dir <目录>      指定缓存目录（默认使用系统缓存目录，并优先读取项目 .story/cache/archetypes）',
  '  --project-cache         将拉取结果写入 <project>/.story/cache/archetypes',
  '  --offline               仅使用本地缓存或离线降级，不发起网络请求',
  '  --refresh               忽略缓存新鲜度，优先尝试联网刷新',
  '  --json                  输出结构化 JSON',
].join('\n');

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function readTextSafe(p) {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return '';
  }
}

function defaultOsCacheDir() {
  if (process.env.ZENSTORY_ARCHETYPES_CACHE_DIR) {
    return path.resolve(process.env.ZENSTORY_ARCHETYPES_CACHE_DIR);
  }
  const home = os.homedir();
  if (process.platform === 'darwin' && home) {
    return path.join(home, 'Library', 'Caches', 'oh-story', 'archetypes');
  }
  if (process.platform === 'win32') {
    const base = process.env.LOCALAPPDATA || (home ? path.join(home, 'AppData', 'Local') : os.tmpdir());
    return path.join(base, 'oh-story', 'archetypes');
  }
  const xdg = process.env.XDG_CACHE_HOME || (home ? path.join(home, '.cache') : os.tmpdir());
  return path.join(xdg, 'oh-story', 'archetypes');
}

function resolveCacheDirs(opts) {
  if (opts.cacheDir) {
    const dir = path.resolve(opts.cacheDir);
    return { readDirs: [dir], writeDir: dir };
  }
  const osDir = defaultOsCacheDir();
  if (opts.project) {
    const projCache = path.join(path.resolve(opts.project), '.story', 'cache', 'archetypes');
    if (opts.projectCache) {
      return { readDirs: [projCache, osDir], writeDir: projCache };
    }
    return { readDirs: [projCache, osDir], writeDir: osDir };
  }
  return { readDirs: [osDir], writeDir: osDir };
}

function writeCacheAtomic(dir, relPath, content) {
  try {
    const target = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, content, 'utf8');
    fs.renameSync(tmp, target);
    return true;
  } catch {
    return false;
  }
}

function readCacheEntry(readDirs, relPath, ttlMs, allowStale) {
  const now = Date.now();
  let staleFallback = null;
  for (const dir of readDirs) {
    const full = path.join(dir, relPath);
    try {
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      const content = fs.readFileSync(full, 'utf8');
      const ageMs = Math.max(0, now - st.mtimeMs);
      if (ageMs <= ttlMs) {
        return { content, stale: false, path: full };
      }
      if (allowStale && !staleFallback) {
        staleFallback = { content, stale: true, path: full };
      }
    } catch {
      // ignore missing/unreadable cache entry
    }
  }
  return staleFallback;
}

function httpGetText(urlStr, timeoutMs = DEFAULT_TIMEOUT_MS, redirectsLeft = MAX_REDIRECTS) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch (err) {
      reject(err);
      return;
    }
    const client = parsed.protocol === 'https:' ? https : parsed.protocol === 'http:' ? http : null;
    if (!client) {
      reject(new Error(`不支持的协议: ${parsed.protocol}`));
      return;
    }
    const req = client.get(
      parsed,
      {
        headers: {
          'User-Agent': 'oh-story-archetype-recall/1.0',
          Accept: 'text/markdown, application/json, text/plain;q=0.9, */*;q=0.1',
        },
      },
      (res) => {
        const code = res.statusCode || 0;
        if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            reject(new Error(`重定向次数过多: ${urlStr}`));
            return;
          }
          const nextUrl = new URL(res.headers.location, parsed).toString();
          resolve(httpGetText(nextUrl, timeoutMs, redirectsLeft - 1));
          return;
        }
        if (code < 200 || code >= 300) {
          res.resume();
          const err = new Error(`HTTP ${code}: ${urlStr}`);
          err.statusCode = code;
          reject(err);
          return;
        }
        const chunks = [];
        let total = 0;
        const maxBytes = 8 * 1024 * 1024;
        res.on('data', (chunk) => {
          total += chunk.length;
          if (total > maxBytes) {
            req.destroy(new Error('响应体积超出 8MB 上限'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          resolve(Buffer.concat(chunks).toString('utf8'));
        });
        res.on('error', reject);
      }
    );
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`请求超时 (${timeoutMs}ms): ${urlStr}`));
    });
    req.on('error', reject);
  });
}

function cleanGenreToken(raw) {
  if (!raw) return '';
  let val = String(raw)
    .replace(/`+/g, '')
    .replace(/\*\*/g, '')
    .split(/[（(｜|#]/)[0]
    .trim();
  if (!val || /^\[.*\]$/.test(val) || /^\{.*\}$/.test(val) || val === '待定' || val === '无') {
    return '';
  }
  if (val.includes('/') || val.endsWith('.md')) {
    val = path.basename(val, '.md');
  }
  return val.trim();
}

/**
 * 从长篇或短篇项目目录自动检测模式（long/short）与选定的流派包名称。
 */
function detectProjectGenre(projectDir) {
  const root = path.resolve(projectDir);
  const longProfilePath = path.join(root, '设定', '题材定位.md');
  if (isFile(longProfilePath)) {
    const text = readTextSafe(longProfilePath);
    const labels = ['题材参考包', '主选流派包', '流派包', '辅题材包', '题材'];
    for (const label of labels) {
      // 优先匹配键值行或 Markdown 表格行
      const lineRe = new RegExp(`(?:^|\\n)[ \\t]*[-*+]?[ \\t]*\\*{0,2}${label}\\*{0,2}[ \\t]*[：:][ \\t]*([^\\n|]+)`);
      const mLine = lineRe.exec(text);
      if (mLine) {
        const cleaned = cleanGenreToken(mLine[1]);
        if (cleaned) return { mode: 'long', genre: cleaned, sourceFile: '设定/题材定位.md' };
      }
      const tableRe = new RegExp(`\\|[ \\t]*\\*{0,2}${label}\\*{0,2}[ \\t]*\\|[ \\t]*([^|\\n]+)\\|`);
      const mTable = tableRe.exec(text);
      if (mTable) {
        const cleaned = cleanGenreToken(mTable[1]);
        if (cleaned) return { mode: 'long', genre: cleaned, sourceFile: '设定/题材定位.md' };
      }
    }
    return { mode: 'long', genre: '', sourceFile: '设定/题材定位.md' };
  }

  for (const shortFile of ['设定.md', '题材与大纲.md', '构思.md']) {
    const p = path.join(root, shortFile);
    if (!isFile(p)) continue;
    const text = readTextSafe(p);
    for (const label of ['题材参考包', '流派包', '题材', '流派']) {
      const re = new RegExp(`(?:^|\\n)[ \\t]*[-*+]?[ \\t]*\\*{0,2}${label}\\*{0,2}[ \\t]*[：:][ \\t]*([^\\n|]+)`);
      const m = re.exec(text);
      if (m) {
        const cleaned = cleanGenreToken(m[1]);
        if (cleaned) return { mode: 'short', genre: cleaned, sourceFile: shortFile };
      }
    }
    return { mode: 'short', genre: '', sourceFile: shortFile };
  }

  if (isDir(path.join(root, '大纲')) || isDir(path.join(root, '追踪'))) {
    return { mode: 'long', genre: '', sourceFile: '' };
  }
  if (isFile(path.join(root, '小节大纲.md')) || isFile(path.join(root, '正文.md'))) {
    return { mode: 'short', genre: '', sourceFile: '' };
  }
  return { mode: '', genre: '', sourceFile: '' };
}

function buildCatalog(searchIndex) {
  const map = new Map();
  for (const [mode, slug, name] of BUILTIN_TRACKS) {
    map.set(`${mode}/${slug}`, { mode, slug, name, trackId: `${mode}/${slug}` });
  }
  if (searchIndex && Array.isArray(searchIndex.t)) {
    for (const item of searchIndex.t) {
      if (Array.isArray(item) && item.length >= 3) {
        const [mode, slug, name] = item;
        map.set(`${mode}/${slug}`, { mode, slug, name, trackId: `${mode}/${slug}` });
      }
    }
  }
  return [...map.values()];
}

function resolveTrackFromCatalog(catalog, { track, genre, mode }) {
  if (track) {
    const norm = String(track).trim().replace(/^\/+|\/+$/g, '');
    if (norm.includes('/')) {
      const exact = catalog.find((t) => t.trackId === norm);
      if (exact) return exact;
      const [m, s] = norm.split('/');
      if ((m === 'long' || m === 'short') && s) {
        return { mode: m, slug: s, name: s, trackId: `${m}/${s}` };
      }
    }
    const bySlug = catalog.filter((t) => t.slug === norm && (!mode || t.mode === mode));
    if (bySlug.length === 1) return bySlug[0];
    if (bySlug.length > 1) return bySlug.find((t) => t.mode === 'long') || bySlug[0];
    const byName = catalog.filter((t) => t.name === norm && (!mode || t.mode === mode));
    if (byName.length >= 1) return byName[0];
  }

  if (genre) {
    const g = cleanGenreToken(genre) || String(genre).trim();
    const pool = mode ? catalog.filter((t) => t.mode === mode) : catalog;
    const exact = pool.find((t) => t.name === g || t.slug === g || t.trackId === g);
    if (exact) return exact;
    const partial = pool.filter((t) => t.name.includes(g) || g.includes(t.name));
    if (partial.length === 1) return partial[0];
    if (partial.length > 1) {
      return partial.sort((a, b) => Math.abs(a.name.length - g.length) - Math.abs(b.name.length - g.length))[0];
    }
  }
  return null;
}

function normalizeBandKey(raw) {
  if (!raw) return '';
  const s = String(raw).trim().replace(/–|—|~/g, '-').replace(/\s+/g, '');
  if (s === '1-3' || /黄金三章/.test(s)) return '1-3';
  if (s === '4-15' || /^4-15章?$/.test(s)) return '4-15';
  if (s === '16-50' || /^16-50章?$/.test(s)) return '16-50';
  if (s === '51-100' || /^51-100章?$/.test(s)) return '51-100';
  if (s === '51-150' || /^51-150章?$/.test(s)) return '51-150';
  if (s === '151+' || /151\+|150章后/.test(s)) return '151+';
  return s;
}

function bandsForChapterRange(startCh, endCh) {
  const lo = Math.max(1, Math.min(startCh, endCh));
  const hi = Math.max(lo, Math.max(startCh, endCh));
  const matched = [];
  if (lo <= 3 && hi >= 1) matched.push('1-3');
  if (lo <= 15 && hi >= 4) matched.push('4-15');
  if (lo <= 50 && hi >= 16) matched.push('16-50');
  if (lo <= 150 && hi >= 51) {
    matched.push('51-100', '51-150');
  }
  if (hi >= 151) matched.push('151+', '51-150');
  return [...new Set(matched)];
}

function parseBandsFromLabel(bandLabel) {
  if (!bandLabel) return [];
  const bands = [];
  if (/黄金三章|1[–-]3/.test(bandLabel)) bands.push('1-3');
  if (/4[–-]15/.test(bandLabel)) bands.push('4-15');
  if (/16[–-]50/.test(bandLabel)) bands.push('16-50');
  if (/51[–-]100/.test(bandLabel)) bands.push('51-100');
  if (/51[–-]150/.test(bandLabel)) bands.push('51-150');
  if (/151\+|150\s*章后/.test(bandLabel)) bands.push('151+');
  return bands;
}

function formatBandLabelFromMap(chapterBands) {
  if (!chapterBands || typeof chapterBands !== 'object') return '';
  const active = Object.entries(chapterBands)
    .filter(([, n]) => Number(n) > 0)
    .sort((a, b) => Number(b[1]) - Number(a[1]));
  if (!active.length) return '';
  const top = active[0];
  const total = active.reduce((acc, [, n]) => acc + Number(n), 0);
  const labelOf = (k) => {
    if (k === '51-150' && Number(chapterBands['151+'] || 0) === 0) return '51–100 章';
    return BAND_DISPLAY[k] || `${k} 章`;
  };
  if (active.length === 1 || Number(top[1]) / total >= 0.6) {
    if (top[0] === '1-3') return '常放黄金三章';
    return `常在 ${labelOf(top[0])}`;
  }
  return `常在 ${active.slice(0, 2).map(([k]) => labelOf(k)).join(' · ')}`;
}

function splitVariantsLine(raw) {
  const text = String(raw || '').trim();
  if (!text) return [];
  return text
    .split(/(?<=。)；|；/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * 解析线上 <baseUrl>/zh/research/<mode>/<slug>.md 镜像文件，无损还原全部卡片字段。
 */
function parseTrackMarkdown(markdown, trackMeta, searchMetaLookup = null) {
  const lines = String(markdown || '').split(/\r?\n/);
  let updatedAt = '';
  const worlds = [];
  const stagesByWorld = {};
  const combosByWorld = {};
  const cards = [];

  let currentWorld = '';
  let currentStage = '';
  let currentStageIndex = 0;
  let inCombos = false;
  let currentCard = null;

  const flushCard = () => {
    if (!currentCard) return;
    const key = `${currentCard.world}::${currentCard.title}`;
    const meta = searchMetaLookup ? (searchMetaLookup.get(key) || searchMetaLookup.get(`*::${currentCard.title}`)) : null;
    if (meta) {
      currentCard.id = meta.id;
      currentCard.book_count = meta.book_count;
      if (meta.motifs && meta.motifs.length) currentCard.motifs = meta.motifs;
    } else if (!currentCard.id) {
      currentCard.id = `M${String(cards.length + 1).padStart(4, '0')}`;
    }
    cards.push(currentCard);
    currentCard = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('- 桥段总数：')) {
      const mDate = /更新日期[：:]\s*([0-9-]+)/.exec(line);
      if (mDate) updatedAt = mDate[1];
      continue;
    }

    const mWorld = /^##\s+故事背景[：:]\s*([^（(\n]+?)(?:[（(]\d+\s*个桥段[）)])?$/.exec(line);
    if (mWorld) {
      flushCard();
      currentWorld = mWorld[1].trim();
      if (!worlds.includes(currentWorld)) worlds.push(currentWorld);
      if (!stagesByWorld[currentWorld]) stagesByWorld[currentWorld] = [];
      if (!combosByWorld[currentWorld]) combosByWorld[currentWorld] = [];
      currentStage = '';
      currentStageIndex = 0;
      inCombos = false;
      continue;
    }

    if (line.startsWith('**剧情推进节奏**')) {
      const after = line.replace(/^\*\*剧情推进节奏\*\*[：:]\s*/, '');
      const parsedStages = after
        .split(/\s*→\s*/)
        .map((s) => s.replace(/^\d+\.\s*/, '').trim())
        .filter(Boolean);
      if (currentWorld && parsedStages.length) {
        stagesByWorld[currentWorld] = parsedStages;
      }
      continue;
    }

    if (/^###\s+热书常用的连环套路$/.test(line)) {
      flushCard();
      inCombos = true;
      continue;
    }

    const mStage = /^###\s+(.+)$/.exec(line);
    if (mStage) {
      flushCard();
      inCombos = false;
      currentStage = mStage[1].trim();
      if (!currentWorld) {
        currentWorld = '默认';
        if (!worlds.includes(currentWorld)) worlds.push(currentWorld);
        stagesByWorld[currentWorld] = [];
        combosByWorld[currentWorld] = [];
      }
      const list = stagesByWorld[currentWorld];
      let idx = list.indexOf(currentStage);
      if (idx === -1) {
        list.push(currentStage);
        idx = list.length - 1;
      }
      currentStageIndex = idx + 1;
      continue;
    }

    if (inCombos) {
      const mCombo = /^\d+\.\s+(.+)$/.exec(line);
      if (mCombo && currentWorld) {
        combosByWorld[currentWorld].push(mCombo[1].trim());
      }
      continue;
    }

    const mCard = /^####\s+(.+)$/.exec(line);
    if (mCard) {
      flushCard();
      currentCard = {
        id: '',
        title: mCard[1].trim(),
        world: currentWorld || '默认',
        stage: currentStage || '',
        stage_index: currentStageIndex || 1,
        branch_path: currentStage ? [currentStage] : [],
        leaf: '',
        chapter_band_label: '',
        chapter_bands: [],
        story: '',
        variants: [],
        co_occurs_with: [],
        book_count: 1,
      };
      continue;
    }

    if (currentCard && line.startsWith('- ')) {
      if (line.startsWith('- 桥段分类：')) {
        const rest = line.slice('- 桥段分类：'.length).trim();
        const mBand = /^(.*?)（(常(?:放|在)[^）]+)）$/.exec(rest);
        if (mBand) {
          currentCard.leaf = mBand[1].trim();
          currentCard.chapter_band_label = mBand[2].trim();
          currentCard.chapter_bands = parseBandsFromLabel(currentCard.chapter_band_label);
        } else {
          currentCard.leaf = rest;
        }
        if (currentCard.leaf) {
          currentCard.branch_path = currentCard.stage && currentCard.stage !== currentCard.leaf
            ? [currentCard.stage, currentCard.leaf]
            : [currentCard.leaf];
        }
      } else if (line.startsWith('- 桥段写法：')) {
        currentCard.story = line.slice('- 桥段写法：'.length).trim();
      } else if (line.startsWith('- 不同写法：')) {
        currentCard.variants = splitVariantsLine(line.slice('- 不同写法：'.length));
      } else if (line.startsWith('- 常搭着写：')) {
        currentCard.co_occurs_with = line
          .slice('- 常搭着写：'.length)
          .split(/\s+\/\s+/)
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }
  }
  flushCard();

  return {
    track: trackMeta,
    updated_at: updatedAt,
    worlds,
    stages_by_world: stagesByWorld,
    combos_by_world: combosByWorld,
    cards,
  };
}

/**
 * 解析结构化赛道 JSON（.json / .min.json：{ meta, tree, prototypes }），支持任意深度树（stage -> branch -> leaf）。
 */
function parseTrackJson(data, fallbackTrackMeta) {
  const meta = data.meta || {};
  const trackMeta = {
    mode: meta.mode || fallbackTrackMeta?.mode || 'long',
    slug: meta.slug || fallbackTrackMeta?.slug || '',
    name: meta.name || fallbackTrackMeta?.name || '',
    trackId: `${meta.mode || fallbackTrackMeta?.mode || 'long'}/${meta.slug || fallbackTrackMeta?.slug || ''}`,
  };
  const byId = new Map();
  for (const p of data.prototypes || []) {
    byId.set(p.id, p);
  }

  const worlds = [];
  const stagesByWorld = {};
  const combosByWorld = {};
  const protoTreeMeta = new Map();

  for (const wNode of data.tree || []) {
    const worldName = wNode.name || '默认';
    worlds.push(worldName);
    stagesByWorld[worldName] = [];
    combosByWorld[worldName] = [];

    const rawStages = wNode.children || [];
    rawStages.forEach((sNode, sIdx) => {
      const stageName = sNode.name || '';
      stagesByWorld[worldName].push(stageName);

      const walk = (node, ancestorNames) => {
        const pathNames = [...ancestorNames, node.name].filter(Boolean);
        for (const pid of node.prototype_ids || []) {
          if (byId.has(pid) && !protoTreeMeta.has(pid)) {
            protoTreeMeta.set(pid, {
              world: worldName,
              stage: stageName,
              stage_index: sIdx + 1,
              branch_path: pathNames,
              leaf: node.name || stageName,
            });
          }
        }
        for (const child of node.children || []) {
          walk(child, pathNames);
        }
      };
      walk(sNode, []);
    });
  }

  const cards = [];
  for (const p of data.prototypes || []) {
    const tm = protoTreeMeta.get(p.id) || {
      world: p.world || worlds[0] || '默认',
      stage: '',
      stage_index: 1,
      branch_path: [],
      leaf: '',
    };
    const activeBands = Object.entries(p.chapter_bands || {})
      .filter(([, n]) => Number(n) > 0)
      .map(([k]) => (k === '51-150' && Number((p.chapter_bands || {})['151+'] || 0) === 0 ? '51-100' : k));
    const bandLabel = trackMeta.mode === 'long' ? formatBandLabelFromMap(p.chapter_bands) : '';
    const paired = (p.co_occurs_with || [])
      .map((c) => {
        if (typeof c === 'string') return byId.get(c)?.title || c;
        const target = byId.get(c.id || c.proto_id);
        return target ? target.title : c.title || '';
      })
      .filter(Boolean)
      .slice(0, 4);

    cards.push({
      id: p.id,
      title: p.title || '',
      world: tm.world,
      stage: tm.stage,
      stage_index: tm.stage_index,
      branch_path: tm.branch_path,
      leaf: tm.leaf,
      chapter_band_label: bandLabel,
      chapter_bands: [...new Set(activeBands)],
      story: p.story || '',
      variants: Array.isArray(p.variants) ? p.variants : [],
      co_occurs_with: paired,
      book_count: Number(p.book_count || 1),
    });
  }

  cards.sort((a, b) => a.stage_index - b.stage_index || b.book_count - a.book_count || String(a.id).localeCompare(String(b.id)));

  return {
    track: trackMeta,
    updated_at: meta.updated_at || '',
    worlds,
    stages_by_world: stagesByWorld,
    combos_by_world: combosByWorld,
    cards,
  };
}

function buildSearchMetaForTrack(searchIndex, trackMeta) {
  if (!searchIndex || !Array.isArray(searchIndex.t) || !Array.isArray(searchIndex.r)) return null;
  const ti = searchIndex.t.findIndex((item) => item[0] === trackMeta.mode && item[1] === trackMeta.slug);
  if (ti === -1) return null;
  const worlds = searchIndex.w || [];
  const motifsDict = searchIndex.k || [];
  const lookup = new Map();
  for (const row of searchIndex.r) {
    if (row[0] !== ti) continue;
    const rawId = row[1];
    const id = typeof rawId === 'number' ? `P${String(rawId).padStart(5, '0')}` : String(rawId);
    const world = worlds[row[2]] || '';
    const title = row[4] || '';
    const bc = typeof row[6] === 'number' ? row[6] : 1;
    const motifIndices = Array.isArray(row[7]) ? row[7] : [];
    const motifs = motifIndices.map((idx) => motifsDict[idx]).filter(Boolean);
    const entry = { id, book_count: bc, motifs };
    lookup.set(`${world}::${title}`, entry);
    if (!lookup.has(`*::${title}`)) lookup.set(`*::${title}`, entry);
  }
  return lookup;
}

function tokenizeQuery(query) {
  const cleaned = String(query || '')
    .trim()
    .replace(/[，。！？、；：,.!?;:/\\|（）()【】[\]《》“”‘’"'+]+/g, ' ')
    .trim();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const tokens = [];
  for (const tok of rawTokens) {
    const stripped = tok.length >= 3 && tok.endsWith('流') ? tok.slice(0, -1) : tok;
    tokens.push(stripped);
    // 对无空格连续 4 字以上中文短语补充双字切分，保证“重生退婚”“假死脱身”能宽容命中
    if (/^[\u4e00-\u9fff]{4,8}$/.test(stripped)) {
      for (let i = 0; i <= stripped.length - 2; i += 2) {
        tokens.push(stripped.slice(i, i + 2));
      }
    }
  }
  return [...new Set(tokens)];
}

function scoreCardQuery(card, tokens, rawQuery) {
  if (!tokens.length) return 1;
  let score = 0;
  let matchedTokens = 0;
  const fullPhrase = String(rawQuery || '').trim();
  if (fullPhrase.length >= 2) {
    if (card.title.includes(fullPhrase)) score += 18;
    else if (card.story.includes(fullPhrase)) score += 8;
  }
  const variantsText = (card.variants || []).join(' ');
  const coText = (card.co_occurs_with || []).join(' ');
  const motifsText = (card.motifs || []).join(' ');
  const branchText = `${card.stage} ${(card.branch_path || []).join(' ')} ${card.leaf}`;

  for (const tok of tokens) {
    let hit = false;
    if (card.title.includes(tok)) {
      score += 10;
      hit = true;
    }
    if (branchText.includes(tok)) {
      score += 6;
      hit = true;
    }
    if (variantsText.includes(tok)) {
      score += 5;
      hit = true;
    }
    if (card.story.includes(tok)) {
      score += 4;
      hit = true;
    }
    if (coText.includes(tok) || motifsText.includes(tok)) {
      score += 3;
      hit = true;
    }
    if (hit) matchedTokens += 1;
  }
  if (matchedTokens === 0) return 0;
  return score + matchedTokens * 4 + Math.min(6, Math.log2((card.book_count || 1) + 1) * 1.5);
}

function matchesStageFilter(card, stageFilter, totalStagesInWorld) {
  if (!stageFilter) return true;
  const sf = String(stageFilter).trim().toLowerCase();
  if (!sf || sf === 'all') return true;
  if (/^\d+$/.test(sf)) {
    return card.stage_index === Number(sf);
  }
  if (sf === 'opening' || sf === '开篇' || sf === '开局') {
    return card.stage_index === 1 || (card.chapter_bands || []).includes('1-3');
  }
  if (sf === 'mid' || sf === 'unstuck' || sf === '中段' || sf === '卡文') {
    if (totalStagesInWorld <= 2) return true;
    return card.stage_index >= 2 && card.stage_index <= Math.max(2, totalStagesInWorld - 1);
  }
  if (sf === 'climax' || sf === 'end' || sf === '高潮' || sf === '收尾' || sf === '升阶') {
    return card.stage_index >= Math.max(1, totalStagesInWorld - 1);
  }
  const raw = String(stageFilter).trim();
  return (
    (card.stage && card.stage.includes(raw)) ||
    (card.leaf && card.leaf.includes(raw)) ||
    (card.branch_path || []).some((b) => b.includes(raw))
  );
}

function matchesBandFilter(card, targetBands) {
  if (!targetBands || !targetBands.length) return true;
  if (!card.chapter_bands || !card.chapter_bands.length) return true;
  for (const b of targetBands) {
    if (card.chapter_bands.includes(b)) return true;
    if (b === '51-100' && card.chapter_bands.includes('51-150')) return true;
    if (b === '51-150' && card.chapter_bands.includes('51-100')) return true;
  }
  return false;
}

function filterAndRankCards(parsedTrack, filters) {
  const tokens = tokenizeQuery(filters.query);
  const targetBands = [];
  if (filters.band) {
    targetBands.push(normalizeBandKey(filters.band));
  }
  if (filters.chapters) {
    const m = /^(\d+)(?:\s*[-–~]\s*(\d+))?$/.exec(String(filters.chapters).trim());
    if (m) {
      const a = Number(m[1]);
      const b = m[2] ? Number(m[2]) : a;
      targetBands.push(...bandsForChapterRange(a, b));
    }
  }
  if (filters.chapter) {
    const n = Number(filters.chapter);
    if (Number.isFinite(n) && n > 0) {
      targetBands.push(...bandsForChapterRange(n, n));
    }
  }
  const uniqueBands = [...new Set(targetBands.filter(Boolean))];

  const scored = [];
  for (const card of parsedTrack.cards) {
    if (filters.world && !card.world.includes(filters.world) && !filters.world.includes(card.world)) {
      continue;
    }
    const worldStages = (parsedTrack.stages_by_world[card.world] || []).length || 4;
    if (!matchesStageFilter(card, filters.stage, worldStages)) {
      continue;
    }
    if (filters.leaf && !(card.leaf && card.leaf.includes(filters.leaf)) && !(card.branch_path || []).some((b) => b.includes(filters.leaf))) {
      continue;
    }
    if (!matchesBandFilter(card, uniqueBands)) {
      continue;
    }
    const qScore = scoreCardQuery(card, tokens, filters.query);
    if (tokens.length > 0 && qScore <= 0) {
      continue;
    }
    scored.push({ card, score: qScore });
  }

  if (tokens.length > 0) {
    scored.sort((a, b) => b.score - a.score || (b.card.book_count || 1) - (a.card.book_count || 1));
  } else {
    // 无关键词查询时：跨选中阶段均匀交错抽样高复现母题，避免前 N 张卡全挤在同一子分类
    const byStage = new Map();
    for (const item of scored) {
      const key = `${item.card.world}::${item.card.stage_index}`;
      if (!byStage.has(key)) byStage.set(key, []);
      byStage.get(key).push(item);
    }
    for (const bucket of byStage.values()) {
      bucket.sort((a, b) => (b.card.book_count || 1) - (a.card.book_count || 1));
    }
    const buckets = [...byStage.values()];
    const interleaved = [];
    let idx = 0;
    while (interleaved.length < scored.length) {
      let progressed = false;
      for (const bucket of buckets) {
        if (idx < bucket.length) {
          interleaved.push(bucket[idx]);
          progressed = true;
        }
      }
      if (!progressed) break;
      idx += 1;
    }
    return {
      total_matched: scored.length,
      applied_bands: uniqueBands,
      cards: interleaved.slice(0, filters.limit).map((x) => x.card),
    };
  }

  return {
    total_matched: scored.length,
    applied_bands: uniqueBands,
    cards: scored.slice(0, filters.limit).map((x) => x.card),
  };
}

async function fetchSearchIndex(opts, cacheInfo) {
  const relCache = 'search-index.json';
  const ttlMs = opts.refresh ? 0 : opts.ttlHours * 3600 * 1000;

  if (opts.dataDir) {
    for (const cand of [
      path.join(opts.dataDir, 'org', 'archetypes', 'search-index.json'),
      path.join(opts.dataDir, 'search-index.json'),
    ]) {
      if (isFile(cand)) {
        try {
          return { data: JSON.parse(readTextSafe(cand)), source: 'local-dir' };
        } catch {
          // fall through
        }
      }
    }
  }

  if (!opts.refresh) {
    const fresh = readCacheEntry(cacheInfo.readDirs, relCache, ttlMs, opts.offline);
    if (fresh) {
      try {
        return { data: JSON.parse(fresh.content), source: fresh.stale ? 'cache-offline' : 'cache' };
      } catch {
        // corrupt cache -> refetch
      }
    }
  }

  if (opts.offline) {
    return { data: null, source: 'offline-empty' };
  }

  const url = `${opts.baseUrl.replace(/\/+$/, '')}/org/archetypes/search-index.json`;
  try {
    const text = await httpGetText(url, opts.timeoutMs);
    const parsed = JSON.parse(text);
    writeCacheAtomic(cacheInfo.writeDir, relCache, text);
    return { data: parsed, source: 'network' };
  } catch (err) {
    const stale = readCacheEntry(cacheInfo.readDirs, relCache, ttlMs, true);
    if (stale) {
      try {
        return { data: JSON.parse(stale.content), source: 'cache-offline', warning: err.message };
      } catch {
        // ignore
      }
    }
    return { data: null, source: 'offline-degraded', warning: err.message };
  }
}

async function fetchAndParseTrack(trackMeta, searchIndex, opts, cacheInfo) {
  if (opts.trackFile) {
    const fp = path.resolve(opts.trackFile);
    if (!isFile(fp)) {
      throw new Error(`指定的 --track-file 不存在: ${fp}`);
    }
    const raw = readTextSafe(fp);
    if (fp.endsWith('.json')) {
      return { parsed: parseTrackJson(JSON.parse(raw), trackMeta), source: 'track-file', offline: false };
    }
    const lookup = buildSearchMetaForTrack(searchIndex, trackMeta);
    return { parsed: parseTrackMarkdown(raw, trackMeta, lookup), source: 'track-file', offline: false };
  }

  if (opts.dataDir) {
    const root = path.resolve(opts.dataDir);
    const jsonCandidates = [
      path.join(root, 'tracks', trackMeta.mode, `${trackMeta.slug}.min.json`),
      path.join(root, 'tracks', trackMeta.mode, `${trackMeta.slug}.json`),
      path.join(root, trackMeta.mode, `${trackMeta.slug}.min.json`),
      path.join(root, trackMeta.mode, `${trackMeta.slug}.json`),
    ];
    for (const jc of jsonCandidates) {
      if (isFile(jc)) {
        return { parsed: parseTrackJson(JSON.parse(readTextSafe(jc)), trackMeta), source: 'local-dir', offline: false };
      }
    }
    const mdCandidates = [
      path.join(root, 'zh', 'research', trackMeta.mode, `${trackMeta.slug}.md`),
      path.join(root, trackMeta.mode, `${trackMeta.slug}.md`),
    ];
    for (const mc of mdCandidates) {
      if (isFile(mc)) {
        const lookup = buildSearchMetaForTrack(searchIndex, trackMeta);
        return { parsed: parseTrackMarkdown(readTextSafe(mc), trackMeta, lookup), source: 'local-dir', offline: false };
      }
    }
  }

  const relMdCache = path.join('tracks', trackMeta.mode, `${trackMeta.slug}.md`);
  const relJsonCache = path.join('tracks', trackMeta.mode, `${trackMeta.slug}.min.json`);
  const ttlMs = opts.refresh ? 0 : opts.ttlHours * 3600 * 1000;
  const lookup = buildSearchMetaForTrack(searchIndex, trackMeta);

  if (!opts.refresh) {
    const freshJson = readCacheEntry(cacheInfo.readDirs, relJsonCache, ttlMs, opts.offline);
    if (freshJson) {
      try {
        return {
          parsed: parseTrackJson(JSON.parse(freshJson.content), trackMeta),
          source: freshJson.stale ? 'cache-offline' : 'cache',
          offline: Boolean(freshJson.stale || opts.offline),
        };
      } catch {
        // ignore corrupt cache
      }
    }
    const freshMd = readCacheEntry(cacheInfo.readDirs, relMdCache, ttlMs, opts.offline);
    if (freshMd) {
      return {
        parsed: parseTrackMarkdown(freshMd.content, trackMeta, lookup),
        source: freshMd.stale ? 'cache-offline' : 'cache',
        offline: Boolean(freshMd.stale || opts.offline),
      };
    }
  }

  if (opts.offline) {
    return { parsed: null, source: 'offline-empty', offline: true };
  }

  const base = opts.baseUrl.replace(/\/+$/, '');
  const mdUrl = `${base}/zh/research/${trackMeta.mode}/${trackMeta.slug}.md`;
  try {
    const mdText = await httpGetText(mdUrl, opts.timeoutMs);
    writeCacheAtomic(cacheInfo.writeDir, relMdCache, mdText);
    return {
      parsed: parseTrackMarkdown(mdText, trackMeta, lookup),
      source: 'network',
      offline: false,
    };
  } catch (err) {
    const staleJson = readCacheEntry(cacheInfo.readDirs, relJsonCache, ttlMs, true);
    if (staleJson) {
      try {
        return {
          parsed: parseTrackJson(JSON.parse(staleJson.content), trackMeta),
          source: 'cache-offline',
          offline: true,
          warning: err.message,
        };
      } catch {
        // fall through
      }
    }
    const staleMd = readCacheEntry(cacheInfo.readDirs, relMdCache, ttlMs, true);
    if (staleMd) {
      return {
        parsed: parseTrackMarkdown(staleMd.content, trackMeta, lookup),
        source: 'cache-offline',
        offline: true,
        warning: err.message,
      };
    }
    return {
      parsed: null,
      source: 'offline-degraded',
      offline: true,
      warning: err.message,
    };
  }
}

/**
 * 当流派为「通用长篇」「通用短篇」「双男主」等无单一对应赛道、但提供了 --query 时，跨全库索引检索最佳匹配赛道并召回卡片。
 */
async function crossTrackQueryRecall(searchIndex, catalog, opts, cacheInfo) {
  const tokens = tokenizeQuery(opts.query);
  if (!searchIndex || !Array.isArray(searchIndex.r) || !tokens.length) {
    return null;
  }
  const tracks = searchIndex.t || [];
  const worlds = searchIndex.w || [];
  const stages = searchIndex.st || [];
  const motifs = searchIndex.k || [];

  const trackScores = new Map();
  const rowHits = [];

  for (const row of searchIndex.r) {
    const tInfo = tracks[row[0]];
    if (!tInfo) continue;
    const [tMode, tSlug, tName] = tInfo;
    if (opts.mode && tMode !== opts.mode) continue;
    const world = worlds[row[2]] || '';
    if (opts.world && !world.includes(opts.world) && !opts.world.includes(world)) continue;
    const title = row[4] || '';
    const snippet = row[5] || '';
    const bc = typeof row[6] === 'number' ? row[6] : 1;
    const rowMotifs = Array.isArray(row[7]) ? row[7].map((i) => motifs[i] || '').join(' ') : '';

    let sc = 0;
    let hits = 0;
    for (const tok of tokens) {
      if (title.includes(tok)) {
        sc += 10;
        hits += 1;
      } else if (snippet.includes(tok) || rowMotifs.includes(tok)) {
        sc += 4;
        hits += 1;
      }
    }
    if (!hits) continue;
    sc += hits * 3 + Math.min(5, Math.log2(bc + 1));
    const tid = `${tMode}/${tSlug}`;
    trackScores.set(tid, (trackScores.get(tid) || 0) + sc);
    rowHits.push({
      trackId: tid,
      mode: tMode,
      slug: tSlug,
      trackName: tName,
      id: typeof row[1] === 'number' ? `P${String(row[1]).padStart(5, '0')}` : String(row[1]),
      world,
      stage: stages[row[3]] || '',
      title,
      snippet,
      book_count: bc,
      score: sc,
    });
  }

  if (!rowHits.length) return { total_matched: 0, cards: [], tracks_searched: tracks.length };

  const topTrackIds = [...trackScores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([tid]) => tid);

  const hydratedCards = [];
  for (const tid of topTrackIds) {
    const meta = catalog.find((c) => c.trackId === tid);
    if (!meta) continue;
    const loaded = await fetchAndParseTrack(meta, searchIndex, opts, cacheInfo);
    if (loaded.parsed) {
      const filtered = filterAndRankCards(loaded.parsed, { ...opts, limit: opts.limit });
      for (const card of filtered.cards) {
        hydratedCards.push({ ...card, track_id: meta.trackId, track_name: meta.name });
      }
    }
  }

  if (hydratedCards.length) {
    hydratedCards.sort((a, b) => scoreCardQuery(b, tokens, opts.query) - scoreCardQuery(a, tokens, opts.query));
    return {
      total_matched: rowHits.length,
      cards: hydratedCards.slice(0, opts.limit),
    };
  }

  rowHits.sort((a, b) => b.score - a.score);
  return {
    total_matched: rowHits.length,
    cards: rowHits.slice(0, opts.limit).map((r) => ({
      id: r.id,
      track_id: r.trackId,
      track_name: r.trackName,
      title: r.title,
      world: r.world,
      stage: r.stage,
      stage_index: 1,
      branch_path: r.stage ? [r.stage] : [],
      leaf: r.stage,
      chapter_band_label: '',
      chapter_bands: [],
      story: r.snippet,
      variants: [],
      co_occurs_with: [],
      book_count: r.book_count,
    })),
  };
}

function formatRecallMarkdown(result) {
  if (result.degraded) {
    return `[原型图谱离线跳过] ${result.message}`;
  }
  const lines = [];
  if (result.track) {
    const t = result.track;
    const sourceLabel = result.source === 'cache-offline' ? '本地离线缓存' : result.source === 'cache' ? '本地缓存' : '线上图谱';
    lines.push(`## 故事原型图谱召回：${t.name}（${t.trackId}｜${sourceLabel}）`);
    if (result.worlds && result.worlds.length) {
      for (const w of result.worlds) {
        if (result.filters?.world && !w.includes(result.filters.world) && !result.filters.world.includes(w)) continue;
        const st = (result.stages_by_world && result.stages_by_world[w]) || [];
        if (st.length) {
          lines.push(`- **推进节奏（${w}）**：${st.map((s, i) => `${i + 1}. ${s}`).join(' → ')}`);
        }
      }
    }
    if (result.include_chains && result.combos_by_world) {
      const comboLines = [];
      for (const [w, combos] of Object.entries(result.combos_by_world)) {
        if (result.filters?.world && !w.includes(result.filters.world) && !result.filters.world.includes(w)) continue;
        for (const c of combos || []) {
          comboLines.push(`  - ${result.worlds.length > 1 ? `[${w}] ` : ''}${c}`);
        }
      }
      if (comboLines.length) {
        lines.push('- **热书常用连环套路**：');
        lines.push(...comboLines);
      }
    }
  } else {
    lines.push(`## 故事原型图谱跨赛道检索（关键词：${result.filters?.query || ''}）`);
  }

  lines.push(`- **命中卡片**：共匹配 ${result.total_matched} 条，展示前 ${result.cards.length} 条`);
  lines.push('');

  if (!result.cards.length) {
    lines.push('未筛出匹配桥段，可放宽 `--stage` / `--band` / `--query` 条件或直接按本地流派包推进。');
    return lines.join('\n');
  }

  result.cards.forEach((card, idx) => {
    const bandSuffix = card.chapter_band_label ? `｜${card.chapter_band_label}` : '';
    const trackPrefix = card.track_name ? `${card.track_name} · ` : '';
    const stageLeaf = card.leaf && card.leaf !== card.stage ? `${card.stage} / ${card.leaf}` : card.stage || card.leaf || '';
    lines.push(`### ${idx + 1}. [${card.id}] ${card.title}`);
    lines.push(`- **定位**：${trackPrefix}${card.world}${stageLeaf ? ` · ${stageLeaf}` : ''}${bandSuffix}`);
    if (card.story) lines.push(`- **桥段写法**：${card.story}`);
    if (card.variants && card.variants.length) {
      lines.push(`- **不同写法**：${card.variants.join('；')}`);
    }
    if (card.co_occurs_with && card.co_occurs_with.length) {
      lines.push(`- **常搭着写**：${card.co_occurs_with.join(' / ')}`);
    }
    lines.push('');
  });

  lines.push('> 化用边界：只借冲突机制、选择分叉与因果反转，按本书角色立场与场景重塑，禁照搬原句。');
  return lines.join('\n');
}

function parseArgs(argv) {
  const opts = {
    project: '',
    track: '',
    genre: '',
    mode: '',
    world: '',
    stage: '',
    leaf: '',
    band: '',
    chapters: '',
    chapter: '',
    query: '',
    limit: DEFAULT_LIMIT,
    chains: false,
    listTracks: false,
    cacheDir: '',
    projectCache: false,
    ttlHours: DEFAULT_TTL_HOURS,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    baseUrl: DEFAULT_BASE_URL,
    dataDir: process.env.ZENSTORY_ARCHETYPES_DATA_DIR || '',
    trackFile: '',
    offline: false,
    refresh: false,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`参数缺少取值: ${arg}`);
      i += 1;
      return argv[i];
    };
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--project') opts.project = next();
    else if (arg === '--track') opts.track = next();
    else if (arg === '--genre') opts.genre = next();
    else if (arg === '--mode') opts.mode = next();
    else if (arg === '--world') opts.world = next();
    else if (arg === '--stage') opts.stage = next();
    else if (arg === '--leaf') opts.leaf = next();
    else if (arg === '--band' || arg === '--chapter-band') opts.band = next();
    else if (arg === '--chapters') opts.chapters = next();
    else if (arg === '--chapter') opts.chapter = next();
    else if (arg === '--query' || arg === '-q') opts.query = next();
    else if (arg === '--limit') {
      const n = Number(next());
      if (!Number.isFinite(n) || n < 1) throw new Error('--limit 须为正整数');
      opts.limit = Math.min(MAX_LIMIT, Math.floor(n));
    } else if (arg === '--chains') opts.chains = true;
    else if (arg === '--list-tracks') opts.listTracks = true;
    else if (arg === '--cache-dir') opts.cacheDir = next();
    else if (arg === '--project-cache') opts.projectCache = true;
    else if (arg === '--ttl-hours') {
      const h = Number(next());
      if (!Number.isFinite(h) || h < 0) throw new Error('--ttl-hours 须为非负数');
      opts.ttlHours = h;
    } else if (arg === '--timeout-ms') {
      const ms = Number(next());
      if (!Number.isFinite(ms) || ms < 100) throw new Error('--timeout-ms 须 >= 100');
      opts.timeoutMs = Math.floor(ms);
    } else if (arg === '--base-url') opts.baseUrl = next();
    else if (arg === '--data-dir') opts.dataDir = next();
    else if (arg === '--track-file') opts.trackFile = next();
    else if (arg === '--offline') opts.offline = true;
    else if (arg === '--refresh') opts.refresh = true;
    else if (arg === '--json') opts.json = true;
    else throw new Error(`未知参数: ${arg}`);
  }
  return opts;
}

async function runRecall(rawOpts = {}) {
  const opts = {
    project: '',
    track: '',
    genre: '',
    mode: '',
    world: '',
    stage: '',
    leaf: '',
    band: '',
    chapters: '',
    chapter: '',
    query: '',
    limit: DEFAULT_LIMIT,
    chains: false,
    listTracks: false,
    cacheDir: '',
    projectCache: false,
    ttlHours: DEFAULT_TTL_HOURS,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    baseUrl: DEFAULT_BASE_URL,
    dataDir: process.env.ZENSTORY_ARCHETYPES_DATA_DIR || '',
    trackFile: '',
    offline: false,
    refresh: false,
    json: false,
    ...rawOpts,
  };

  if (opts.project && (!opts.genre || !opts.mode)) {
    const detected = detectProjectGenre(opts.project);
    if (!opts.mode && detected.mode) opts.mode = detected.mode;
    if (!opts.genre && !opts.track && detected.genre) opts.genre = detected.genre;
  }

  const cacheInfo = resolveCacheDirs(opts);
  const indexRes = await fetchSearchIndex(opts, cacheInfo);
  const catalog = buildCatalog(indexRes.data);

  if (opts.listTracks) {
    const tracks = opts.mode ? catalog.filter((t) => t.mode === opts.mode) : catalog;
    return {
      ok: true,
      offline: indexRes.source.startsWith('offline') || indexRes.source === 'cache-offline',
      source: indexRes.source,
      tracks,
    };
  }

  let trackMeta = resolveTrackFromCatalog(catalog, opts);
  if (!trackMeta && opts.trackFile) {
    const base = path.basename(opts.trackFile).replace(/\.(?:min\.)?json$|\.md$/i, '');
    trackMeta = resolveTrackFromCatalog(catalog, { track: base, mode: opts.mode }) || {
      mode: opts.mode || 'long',
      slug: base,
      name: opts.genre || base,
      trackId: `${opts.mode || 'long'}/${base}`,
    };
  }

  if (!trackMeta) {
    if (opts.query) {
      const cross = await crossTrackQueryRecall(indexRes.data, catalog, opts, cacheInfo);
      if (cross) {
        return {
          ok: true,
          offline: indexRes.source !== 'network' && indexRes.source !== 'local-dir',
          degraded: false,
          source: indexRes.source,
          track: null,
          filters: {
            mode: opts.mode || null,
            genre: opts.genre || null,
            world: opts.world || null,
            query: opts.query,
            limit: opts.limit,
          },
          total_matched: cross.total_matched,
          cards: cross.cards,
        };
      }
      if (indexRes.source.startsWith('offline')) {
        return {
          ok: true,
          offline: true,
          degraded: true,
          source: indexRes.source,
          track: null,
          cards: [],
          total_matched: 0,
          message: '当前处于离线状态且本地无原型图谱缓存，请直接依据本地流派包与对标切片推进，不阻断写作。',
        };
      }
    }
    const hint = opts.genre
      ? `流派「${opts.genre}」暂无独立图谱赛道（如通用包或双男主），可加 --query "<冲突关键词>" 跨赛道检索，或通过 --track 指定具体背景赛道。`
      : '未能识别题材赛道；请传入 --project <书目录>、--genre <正式流派包名> 或 --track <mode/slug>（可用 --list-tracks 查看全部 58 个赛道）。';
    return {
      ok: false,
      error: 'track_not_resolved',
      message: hint,
      cards: [],
      total_matched: 0,
    };
  }

  const loaded = await fetchAndParseTrack(trackMeta, indexRes.data, opts, cacheInfo);
  if (!loaded.parsed) {
    return {
      ok: true,
      offline: true,
      degraded: true,
      source: loaded.source,
      track: trackMeta,
      cards: [],
      total_matched: 0,
      message: '当前无法连接线上原型图谱且本地无该赛道缓存，请直接依据本地流派包与对标切片推进，不阻断写作。',
    };
  }

  const filtered = filterAndRankCards(loaded.parsed, opts);
  return {
    ok: true,
    offline: loaded.offline,
    degraded: false,
    source: loaded.source,
    track: loaded.parsed.track,
    updated_at: loaded.parsed.updated_at,
    worlds: loaded.parsed.worlds,
    stages_by_world: loaded.parsed.stages_by_world,
    combos_by_world: loaded.parsed.combos_by_world,
    include_chains: Boolean(opts.chains),
    filters: {
      world: opts.world || null,
      stage: opts.stage || null,
      leaf: opts.leaf || null,
      bands: filtered.applied_bands,
      query: opts.query || null,
      limit: opts.limit,
    },
    total_matched: filtered.total_matched,
    cards: filtered.cards,
  };
}

async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    process.stderr.write(`错误: ${err.message}\n${USAGE}\n`);
    return 2;
  }
  if (opts.help) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }

  const result = await runRecall(opts);
  if (opts.listTracks) {
    if (opts.json) {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } else {
      for (const t of result.tracks) {
        process.stdout.write(`${t.trackId}\t${t.name}\n`);
      }
    }
    return 0;
  }

  if (!result.ok) {
    if (opts.json) {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } else {
      process.stderr.write(`${result.message}\n`);
    }
    return 1;
  }

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    process.stdout.write(`${formatRecallMarkdown(result)}\n`);
  }
  return 0;
}

if (require.main === module) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stderr.write(`执行异常: ${err?.message || err}\n`);
      process.exitCode = 1;
    }
  );
}

module.exports = {
  BUILTIN_TRACKS,
  detectProjectGenre,
  buildCatalog,
  resolveTrackFromCatalog,
  parseTrackMarkdown,
  parseTrackJson,
  tokenizeQuery,
  filterAndRankCards,
  formatRecallMarkdown,
  parseArgs,
  runRecall,
};
