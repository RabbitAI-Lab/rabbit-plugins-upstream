'use strict';

// The contact sheet: every device side by side in one image. Part of device_check.cjs.

const fs = require('fs');
const path = require('path');
const { VERSION } = require('./version.cjs');

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// A results.json handed to --sheet-from is untrusted input: its file names must stay inside the results folder (a plain
// "<id>.png" / "<id>-fold.png" name, no folders), and every value placed in the page is escaped or turned into a number.
const SAFE_IMAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.png$/;
const num = (v, dflt) => (Number.isFinite(Number(v)) ? Number(v) : dflt);

async function contactSheet(pw, browser, results, dir) {
  if (!results || !Array.isArray(results.devices)) throw new Error('not a device_check results.json (needs a devices list)');
  const H = 520;
  const color = { pass: '#1a9d5a', warn: '#d98a00', fail: '#d6342c' };
  const mark = { pass: 'PASS', warn: 'WARN', fail: 'FAIL' };
  let tiles = '';
  for (const d of results.devices) {
    let img = '<div class="noimg">no screenshot</div>';
    if (typeof d.fold === 'string' && SAFE_IMAGE_NAME.test(d.fold) && fs.existsSync(path.join(dir, d.fold))) {
      img = `<img height="${H}" src="data:image/png;base64,${fs.readFileSync(path.join(dir, d.fold)).toString('base64')}">`;
    }
    const facts = [
      d.status ? `HTTP ${d.status}` : 'no response',
      d.loadMs != null ? `${d.loadMs} ms` : '',
      `${(d.consoleErrors || []).length + (Number(d.consoleErrorsMore) || 0) + (d.pageErrors || []).length + (Number(d.pageErrorsMore) || 0)} JS errors`,
      d.overflow ? (num(d.overflow.px, 0) > 1 ? `overflow +${num(d.overflow.px, 0)}px` : 'no overflow') : '',
      d.tapTargets ? `${num(d.tapTargets.count, 0)} small taps` : '',
    ].filter(Boolean).join(' · ');
    const first = String((d.problems || [])[0] || (d.warnings || [])[0] || '');
    const vw = num(d.viewport && d.viewport.width, 0); const vh = num(d.viewport && d.viewport.height, 1) || 1;
    const tw = Math.round(H * vw / vh);
    if (!color[d.verdict]) throw new Error(`device ${esc(d.id)}: unknown verdict`);
    tiles += `<div class="tile" style="border-color:${color[d.verdict]};width:${tw}px">
      <div class="img">${img}</div>
      <div class="cap"><b>${esc(String(d.label))}</b> <span class="vp">${vw}×${vh}</span>
        <span class="badge" style="background:${color[d.verdict]}">${mark[d.verdict]}</span></div>
      <div class="facts">${esc(facts)}</div>
      <div class="why">${esc(first.slice(0, 110))}</div></div>`;
  }
  const s = { pass: num(results.summary && results.summary.pass, 0), warn: num(results.summary && results.summary.warn, 0), fail: num(results.summary && results.summary.fail, 0) };
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#0f1419;color:#e8edf2;font:14px/1.35 -apple-system,system-ui,Segoe UI,Helvetica,Arial,sans-serif;padding:22px}
    h1{font-size:20px;margin:0 0 4px} .sub{color:#8fa1b3;margin-bottom:16px;font-size:13px}
    .row{display:flex;gap:14px;align-items:flex-start}
    .tile{background:#18202a;border:2px solid;border-radius:10px;padding:10px;flex:0 0 auto}
    .img{background:#fff;border-radius:6px;overflow:hidden;display:block;line-height:0;height:${H}px}
    .noimg{color:#555;line-height:${H}px;text-align:center;width:200px}
    .cap{margin-top:8px;font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    .vp{color:#8fa1b3;font-size:12px} .badge{color:#fff;font-size:11px;font-weight:700;padding:1px 7px;border-radius:9px;margin-left:auto}
    .facts{color:#b8c4d0;font-size:11px;margin-top:4px;max-width:100%} .why{color:#ff9d96;font-size:11px;margin-top:3px;min-height:15px}
    .tile{box-sizing:content-box;overflow-wrap:anywhere}
    .img img{display:block}
  </style>
  <h1>${esc(results.url)}</h1>
  <div class="sub">device_check ${VERSION} · ${esc(results.generatedAt)} · ${s.pass} pass, ${s.warn} warn, ${s.fail} fail of ${results.devices.length} devices</div>
  <div class="row">${tiles}</div>`;
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 });
  await ctx.route('**/*', (route) => route.abort()); // the sheet is built from local data only: nothing in it may reach the network
  const page = await ctx.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  const width = await page.evaluate(() => Math.ceil(document.querySelector('.row').scrollWidth + 44));
  await page.setViewportSize({ width: Math.max(1000, width), height: 700 });
  await page.screenshot({ path: path.join(dir, 'contact-sheet.png'), fullPage: true });
  await ctx.close();
  return 'contact-sheet.png';
}

module.exports = { contactSheet };
