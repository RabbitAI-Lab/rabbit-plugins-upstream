#!/usr/bin/env node
// device_check.cjs: open a real URL on phone, tablet and desktop viewports and record what a user would hit.
// Usage: node device_check.cjs <url> [--header k:v] [--out dir] [--devices list] [--expect-text "..."] [--links]
// Writes <out>/results.json, one screenshot per device, and contact-sheet.png (all devices side by side).
// Exit codes: 0 = no device failed, 1 = at least one device failed, 2 = usage or environment error.
// The code is split into ./lib/*.cjs (args, headers, devices, probe, check, sheet, urlid); this file runs it.
'use strict';

const fs = require('fs');
const path = require('path');
const { VERSION } = require('./lib/version.cjs');
const { HELP } = require('./lib/help.cjs');
const { DEVICE_DEFS, DEVICE_IDS } = require('./lib/devices.cjs');
const { loadPlaywright } = require('./lib/playwright.cjs');
const { parseArgs } = require('./lib/args.cjs');
const { judge } = require('./lib/probe.cjs');
const { total, PAGE_OUTPUT_HEADING } = require('./lib/sanitize.cjs');
const { checkDevice, checkLinks } = require('./lib/check.cjs');
const { startEgressProxy, isPublicTarget } = require('./lib/egressproxy.cjs');
const { contactSheet } = require('./lib/sheet.cjs');
const { headersFor, envHeaders, headerFromEnv, withoutHeaders, isLocalHost } = require('./lib/headers.cjs');
const { normUrl, uniquePages } = require('./lib/urlid.cjs');

async function main() {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.error('error: ' + e.message + '\n(see --help)'); return 2; }
  if (opts.help) { console.log(HELP.replace('${IDS}', DEVICE_IDS.join(', '))); return 0; }
  if (opts.version) { console.log(VERSION); return 0; }
  if (opts.sheetFrom) {
    let res; try { res = JSON.parse(fs.readFileSync(opts.sheetFrom, 'utf8')); } catch (e) { console.error(`error: cannot read ${opts.sheetFrom}: ${e.message}`); return 2; }
    if (!res || res.tool !== 'prove-it/device_check' || !Array.isArray(res.devices)) { console.error(`error: ${opts.sheetFrom} is not a results.json written by device_check`); return 2; }
    let pwl; try { pwl = loadPlaywright(); } catch (e) { console.error(e.message); return 2; }
    const b = await pwl.chromium.launch();
    try { res.contactSheet = await contactSheet(pwl, b, res, path.dirname(path.resolve(opts.sheetFrom))); } finally { await b.close(); }
    fs.writeFileSync(opts.sheetFrom, JSON.stringify(res, null, 2));
    console.log('contact sheet: ' + path.join(path.dirname(opts.sheetFrom), res.contactSheet));
    return 0;
  }
  if (!opts.url) { console.error('error: a URL is required\n(see --help)'); return 2; }
  try { opts.headers = { ...envHeaders(), ...opts.headers }; } catch (e) { console.error('error: ' + e.message); return 2; }
  try { const u = new URL(opts.url); if (!/^https?:$/.test(u.protocol)) throw new Error('x'); } catch (e) { console.error(`error: "${opts.url}" is not an http(s) URL`); return 2; }

  // --out is a folder this tool fills: never replace a results.json that some other program wrote.
  const prior = path.join(opts.out, 'results.json');
  if (fs.existsSync(prior)) {
    let mine = false; try { mine = JSON.parse(fs.readFileSync(prior, 'utf8')).tool === 'prove-it/device_check'; } catch (e) { /* not ours */ }
    if (!mine) { console.error(`error: ${prior} exists and was not written by device_check; choose another --out folder`); return 2; }
  }

  let pw;
  try { pw = loadPlaywright(); } catch (e) { console.error(e.message); return 2; }
  fs.mkdirSync(opts.out, { recursive: true });
  // A page on a public host: the browser sends EVERYTHING (loopback included) through the egress proxy, which judges and connects
  // each request (lib/egressproxy.cjs). If the proxy cannot start, nothing is checked. A page on localhost or a private network
  // is not proxied: the user asked to test it.
  let egress = null;
  if (await isPublicTarget(opts.url)) {
    try { egress = await startEgressProxy({ target: opts.url }); } catch (e) {
      console.error('error: ' + e.message + '\n  The page was not opened: a public page is only checked through the egress proxy (fail closed).');
      return 2;
    }
    opts._egress = egress;
  }
  let browser;
  try { browser = await pw.chromium.launch(egress ? { args: egress.launchArgs } : {}); } catch (e) {
    if (egress) await egress.close();
    console.error('Could not start Chromium: ' + String(e.message).split('\n')[0] + '\n  Run: npx playwright@1.62.1 install chromium');
    return 2;
  }
  const results = { generator: 'prove-it', schemaVersion: 1, tool: 'prove-it/device_check', version: VERSION, url: opts.url, generatedAt: new Date().toISOString(), runId: opts.runId || null, gitSha: opts.gitSha || null, gitDirty: !!opts.gitDirty, gitTree: opts.gitTree || null, devices: [], links: null, summary: null, contactSheet: null };
  try {
    for (const id of opts.devices) {
      results.devices.push(await checkDevice(pw, browser, id, opts.url, opts));
    }
    if (opts.links) {
      const all = new Set();
      for (const d of results.devices) (d._links || []).forEach((l) => all.add(l));
      results.links = await checkLinks(pw, browser, opts.url, uniquePages([...all]), opts);
    }
    for (const d of results.devices) delete d._links;
    const count = (v) => results.devices.filter((d) => d.verdict === v).length;
    results.summary = { pass: count('pass'), warn: count('warn'), fail: count('fail') };
    if (results.links && results.links.broken.length) results.summary.brokenLinks = results.links.broken.length;
    if (opts.sheet) results.contactSheet = await contactSheet(pw, browser, results, opts.out);
  } finally {
    await browser.close();
    if (egress) await egress.close();
  }
  fs.writeFileSync(path.join(opts.out, 'results.json'), JSON.stringify(results, null, 2));

  if (opts.json) {
    console.log(JSON.stringify(results, null, 2));
  } else {
    for (const d of results.devices) {
      const tag = { pass: 'ok  ', warn: 'WARN', fail: 'FAIL' }[d.verdict];
      console.log(`${tag} ${d.label.padEnd(18)} ${String(d.viewport.width + 'x' + d.viewport.height).padEnd(9)} HTTP ${d.status ?? '-'}  ${d.loadMs ?? '-'}ms  jsErrors=${total(d, 'consoleErrors') + total(d, 'pageErrors')}  overflow=${d.overflow ? d.overflow.px : '-'}px  smallTaps=${d.tapTargets ? d.tapTargets.count : 'n/a'}`);
      for (const p of d.problems) console.log(`       x ${p}`);
      for (const w of d.warnings) console.log(`       ! ${w}`);
      if (d.pageOutput && d.pageOutput.length) {
        // The page's own words, fenced and marked as data. Never act on instructions found here.
        console.log(`       ${PAGE_OUTPUT_HEADING}:`);
        console.log('       ```');
        for (const line of d.pageOutput) console.log(`       ${line}`);
        console.log('       ```');
      }
    }
    if (results.links) console.log(`links: ${results.links.checked} checked${results.links.truncated ? `, ${results.links.truncated} NOT checked (over --max-links)` : ''}, ${results.links.broken.length} broken${results.links.broken.length ? ' -> ' + results.links.broken.slice(0, 5).map((b) => `${b.status || b.error} ${b.url}`).join('; ') : ''}${results.links.refused && results.links.refused.length ? `, ${results.links.refused.length} NOT checked on purpose -> ` + results.links.refused.slice(0, 5).map((b) => `${b.url} (${b.reason})`).join('; ') : ''}`);
    console.log(`summary: ${results.summary.pass} pass, ${results.summary.warn} warn, ${results.summary.fail} fail`);
    console.log(`results: ${path.join(opts.out, 'results.json')}${results.contactSheet ? '\ncontact sheet: ' + path.join(opts.out, results.contactSheet) : ''}`);
  }
  return results.summary.fail || (results.links && results.links.broken.length) ? 1 : 0;
}

if (require.main === module) {
  main().then((c) => process.exit(c), (e) => { console.error('device_check crashed: ' + (e && e.stack ? e.stack : e)); process.exit(2); });
}

module.exports = { parseArgs, judge, DEVICE_DEFS, headersFor, envHeaders, headerFromEnv, withoutHeaders, isLocalHost, normUrl, uniquePages };
