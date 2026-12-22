import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { layout } from './engine/layout.mjs';
import { measure, connectorPath } from './engine/router.mjs';
const [input, out] = process.argv.slice(2);
if (!input || !out) throw Error('Usage: node scripts/render-diagram.mjs input.json output.html');
const inputStat = statSync(input),
  outputStat = statSync(out, { throwIfNoEntry: false });
if (outputStat && inputStat.dev === outputStat.dev && inputStat.ino === outputStat.ino)
  throw Error('Choose an output file distinct from the diagram input');
const read = (name) => readFileSync(new URL('../resources/' + name, import.meta.url), 'utf8');
const template = read('template.html');
const ir = layout(JSON.parse(readFileSync(input, 'utf8')));
const zh = ir.language?.startsWith('zh');
const t = (cn, en) => (zh ? cn : en);
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const colors = Object.fromEntries(
  [...template.matchAll(/--([\w-]+): (#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]),
);
const roleGlyphs = {
  actor: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2Z',
  entry: 'M11 3h9v18h-9M3 12h12m-5-5 5 5-5 5',
  compute: 'M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  control: 'M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5ZM8 12l3 3 5-6',
  message: 'M3 4h18v13H10l-5 4v-4H3ZM7 9h10M7 13h6',
  state: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  external: 'M10 4H4v16h16v-6M13 3h8v8M21 3 10 14',
  telemetry: 'M2 13h5l3-9 4 16 3-7h5',
};
const glyphs = {
  ...roleGlyphs,
  phone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2ZM10 18h4',
  voice: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
  cloud: 'M7 19a5 5 0 1 1 0-10 6 6 0 0 1 11.8 1.5A4.3 4.3 0 0 1 18 19Z',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
  image: 'M3 4h18v16H3ZM3 16l6-6 6 6 3-3 3 3M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  navigation: 'M3 10 21 3l-7 18-3-8Z',
  adapter: 'M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0ZM12 18v4',
  tools: 'M7 6l-5 6 5 6M17 6l5 6-5 6M14 3l-4 18',
  server: 'M3 3h18v7H3ZM3 14h18v7H3ZM7 6.5h1m-1 11h1',
};
const color = (o) => (Object.hasOwn(roleGlyphs, o.role) ? colors[o.role] : colors.external);
function icon(role, x, y, c) {
  const d = Object.hasOwn(glyphs, role) ? glyphs[role] : glyphs.external;
  return `<g transform="translate(${x} ${y})" aria-hidden="true"><rect width="32" height="32" rx="10" fill="${c}" fill-opacity=".10"/><path d="${d}" transform="translate(6 6) scale(.83)" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`;
}
const rect = ({ x, y, width, height }, fill, stroke = 'none', r = 10) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
const text = (x, y, s, fill, size, bold = false, anchor = 'middle') =>
  !s
    ? ''
    : `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${bold ? 650 : 450}" text-anchor="${anchor}">${esc(s)}</text>`;
function node(n) {
  const { x, y, width: w } = n.bounds,
    c = color(n);
  let sub = n.detail || n.responsibility || '';
  if (measure(sub) > w - 62) {
    let width = 0,
      prefix = '';
    for (const char of sub) {
      width += measure(char);
      if (width > w - 76) break;
      prefix += char;
    }
    sub = prefix + '…';
  }
  return `<g data-node-id="${n.id}" tabindex="0" role="button" aria-label="${esc(n.label)}"><title>${esc(n.responsibility || n.label)}</title>
 <rect class="surface" x="${x}" y="${y}" width="${w}" height="72" rx="13" fill="#fff" stroke="${c}" stroke-opacity=".43" filter="url(#lift)"/>
 ${rect({ ...n.bounds, x: x + 1, y: y + 1, width: w - 2, height: 70 }, c + '06', 'none', 12)}
 ${icon(n.icon || n.role, x + 12, y + 20, c)}
 ${text(x + 53, y + (sub ? 31 : 42), n.label, '#1c3047', 16, true, 'start')}${text(x + 53, y + 53, sub, '#51647b', 13, false, 'start')}</g>`;
}
function edge(e) {
  const c = color(e),
    l = e.labelAnchor;
  return `<g data-link="${e.id}"><path data-edge-id="${e.id}" d="${connectorPath(e.points)}" fill="none" stroke="${c}" stroke-width="1.8" stroke-linejoin="round" ${e.kind === 'async' ? 'stroke-dasharray="6 4"' : ''} marker-end="url(#arrow-${e.id})"/>
 ${l ? rect({ x: l.x - l.width / 2, y: l.y - 15, width: l.width, height: 20 }, '#f8fafc', 'none', 5) + text(l.x, l.y, e.label, c, 13, true) : ''}</g>`;
}
const [, , w, h] = ir.canvas.viewBox.split(' ');
const svg = `<svg id="system-map" xmlns="http://www.w3.org/2000/svg" viewBox="${ir.canvas.viewBox}" width="${w}" height="${h}" font-family="system-ui, PingFang SC, sans-serif" aria-label="${esc(ir.title)}">
<defs><filter id="lift" x="-15%" y="-30%" width="130%" height="170%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#314967" flood-opacity=".10"/></filter>${ir.edges.map((e) => `<marker id="arrow-${e.id}" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" refX="9" refY="4.5" orient="auto"><path d="M0 0 L9 4.5 L0 9 Z" fill="${color(e)}"/></marker>`).join('')}</defs>
${(ir.regions ?? [])
  .map((r, i) => {
    const c = i % 2 ? '#b45309' : '#2563eb';
    return (
      rect(r.bounds, c + '08', c + '48', 18) +
      text(r.bounds.x + 10, r.bounds.y + 20, r.label, c, 13, true, 'start')
    );
  })
  .join('')}
${ir.edges.map(edge).join('')}${ir.nodes.map(node).join('')}</svg>`;
const roles = {
  actor: '用户端',
  entry: '接入',
  compute: '计算',
  control: '控制',
  state: '状态',
  message: '消息',
  external: '外部',
  telemetry: '观测',
};
const used = new Set(ir.nodes.map((n) => n.role || 'external'));
const keys = [...new Set([...Object.keys(roles), ...used])]
  .filter((role) => used.has(role))
  .map((role) => ({
    label: zh && Object.hasOwn(roles, role) ? roles[role] : role,
    ink: color({ role }),
  }));
const swatch = (ink) => rect({ x: 1, y: 1, width: 18, height: 13 }, ink + '24', ink, 3);
const legend = keys
  .map(
    ({ ink, label }) =>
      `<span><svg viewBox="0 0 20 15" aria-hidden="true">${swatch(ink)}</svg>${esc(label)}</span>`,
  )
  .join('');

// Build the export frame independently of the viewer's current selection.
const lineKeys = [t('同步 / 控制', 'Sync / control'), t('异步', 'Async')];
const exportWidth = Math.max(
  +w,
  560,
  Math.ceil(measure(ir.title) * 1.8) + 64,
  ...keys.map((k) => measure(k.label) + 104),
);
let x = 26,
  y = +h + 94;
const keyRow = [...keys, ...lineKeys.map((label, i) => ({ label, dash: i === 1 }))]
  .map(({ ink, label, dash }) => {
    const size = measure(label) + (ink ? 54 : 76);
    if (x + size > exportWidth - 12) {
      x = 26;
      y += 33;
    }
    const mark = ink
      ? swatch(ink)
      : `<path d="M0 8H32" stroke="#475569" stroke-width="2" ${dash ? 'stroke-dasharray="5 3"' : ''}/><path d="M31 4L39 8L31 12Z" fill="#475569"/>`;
    const result = `<g transform="translate(${x} ${y})">${mark}${text(ink ? 27 : 46, 13, label, '#334155', 14, false, 'start')}</g>`;
    x += size;
    return result;
  })
  .join('');
const exportHeight = y + 40;
const frame = `<template id="export-frame"><svg xmlns="http://www.w3.org/2000/svg" width="${exportWidth}" height="${exportHeight}" viewBox="0 0 ${exportWidth} ${exportHeight}" font-family="system-ui, PingFang SC, sans-serif">
<rect width="100%" height="100%" fill="white"/>
<rect y="66" width="100%" height="${h}" fill="#f8fafc"/>
${text(26, 42, ir.title, '#172033', 23, true, 'start')}
<g id="export-legend">${keyRow}</g></svg></template>`;
const flows = ir.flows ?? [];
const sections = [
  ...(ir.notes ?? []),
  ...(ir.assumptions?.length ? [{ title: t('待确认', 'Assumptions'), bullets: ir.assumptions }] : []),
];
const tools = [
  ['motion', t('动态', 'Motion')],
  ['minus', '−'],
  ['fit', t('适应', 'Fit')],
  ['plus', '+'],
  ['full', '⛶'],
  ['notes', t('说明', 'Notes')],
];
const downloads = [
  ['svg', 'SVG'],
  ['png', 'PNG'],
  ['copy', t('复制', 'Copy')],
];
const exportsScript = template
  .split('<script>')
  .at(-1)
  .split('</script>')[0]
  .replace(
    'const box = svg.viewBox.baseVal;',
    'const box = document.getElementById("export-frame").content.firstElementChild.viewBox.baseVal;',
  )
  .replace('serializeToString(clone)', 'serializeToString(frame)')
  .replace(
    'const clone = svg.cloneNode(true);',
    `const clone = svg.cloneNode(true);
 const frame=document.getElementById('export-frame').content.firstElementChild.cloneNode(true);
 clone.setAttribute('x',(frame.viewBox.baseVal.width-svg.viewBox.baseVal.width)/2);
 clone.setAttribute('y',66);
 frame.append(clone);
 clone.removeAttribute('style');
 clone.removeAttribute('class');
 clone.querySelectorAll('[aria-pressed]').forEach(el=>el.removeAttribute('aria-pressed'));
 clone.querySelectorAll('.signal').forEach(el=>el.remove());
 clone.querySelectorAll('[data-emphasis]').forEach(el=>el.removeAttribute('data-emphasis'));
 clone.querySelectorAll('[style]').forEach(el=>el.removeAttribute('style'));`,
  );
const html = `<!doctype html><html lang="${esc(ir.language || 'en')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(ir.title)}</title><style>${template.slice(template.indexOf(':root'), template.indexOf('    * {'))}${read('viewer.css')}</style></head>
<body><main><header><div><h1>${esc(ir.title)}</h1><div class="scope">${esc(ir.scope)}</div></div>
<nav class="toolbar">${tools.map(([id, s]) => `<button id="${id}">${s}</button>`).join('')}<details id="exports"><summary>${t('导出', 'Export')} ▾</summary><div>${downloads.map(([id, s]) => `<button id="${id}">${s}</button>`).join('')}</div></details></nav></header>
<section><nav id="flows"><button data-flow="" aria-pressed="true">${t('系统总览', 'Overview')}</button>${flows.map((f) => `<button data-flow="${f.id}">${esc(f.label || f.id)}</button>`).join('')}<button id="reader" hidden></button><button id="play" hidden></button></nav><small>${t('实线 同步 / 控制　┄ 异步　·　悬停预览，点击锁定', 'Solid sync / control　┄ Async　·　Hover to preview, click to pin')}</small></section>
<div id="viewport"><div id="stage">${svg}</div></div>
<ol id="steps" hidden></ol>
<footer aria-live="polite" id="status"><div id="legend">${legend}</div></footer>
<aside class="notes" hidden><button id="close">×</button><h2>${t('阅读说明', 'Notes')}</h2>
${sections.map((n) => `<h3>${esc(n.title)}</h3><ul>${n.bullets.map((b) => '<li>' + esc(b) + '</li>').join('')}</ul>`).join('')}</aside>
</main>${frame}<script type="application/json" id="diagram-ir">${JSON.stringify(ir).replaceAll('<', '\\u003c')}</script>
<script>${exportsScript}\n${read('viewer.js')}</script></body></html>`;
writeFileSync(out, html);
console.log(out, ir.quality);
