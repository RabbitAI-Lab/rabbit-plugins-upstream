'use strict';

// One device (checkDevice) and the same-site link check (checkLinks). Part of device_check.cjs.

const path = require('path');
const { DEVICE_DEFS, contextOptions } = require('./devices.cjs');
const { attachHeaders, headersFor } = require('./headers.cjs');
const { pageProbe, judge, autoScroll } = require('./probe.cjs');
const { checkLink } = require('./netguard.cjs');
const { isPublicTarget } = require('./egressproxy.cjs');
const { cleanMessage } = require('./sanitize.cjs');

async function checkDevice(pw, browser, id, url, opts) {
  const def = DEVICE_DEFS[id];
  const ctxOpts = contextOptions(pw, def);
  const origin = new URL(url).origin;
  // A page on a public host has no business calling loopback, private or metadata addresses on THIS machine's network (public third-party
  // sites are fine). For such a page the browser was started pointing at the egress proxy (egressproxy.cjs), which judges and connects every request, so the
  // context here is built on it. If the proxy is missing the check does not run (fail closed). A page the user named on localhost
  // or a private network is not proxied (they asked to test it, and it calls its own API there).
  const lookup = opts._lookup; // internal: lets the tests stand in for DNS; no command-line option sets it
  const egress = opts._egress || null;
  const publicTarget = await isPublicTarget(url, lookup);
  if (publicTarget && !egress) throw new Error('refused: no egress proxy for a public page, so the check does not run (fail closed)');
  const ctx = await browser.newContext({ ...ctxOpts, ignoreHTTPSErrors: false, ...(egress ? { serviceWorkers: 'block', proxy: { server: egress.url } } : {}) });
  const refused = [];
  if (egress) egress.take(); // refusals of an earlier device are not this device's
  await attachHeaders(ctx, origin, opts.headers); // the header you gave goes to the page's own origin only; a no-op without one
  const page = await ctx.newPage();
  const rec = {
    id, label: def.label, kind: def.kind, requestedUrl: url,
    viewport: ctxOpts.viewport, status: null, finalUrl: null, title: '', loadMs: null, navError: null,
    consoleErrors: [], pageErrors: [], failedRequests: [], refusedRequests: refused, overflow: null, offscreen: [], tapTargets: null,
    viewportMeta: null, expectText: [], screenshot: null, fold: null,
  };
  const pageOrigin = origin;
  const shortUrl = (u) => { try { const o = new URL(u); return (o.host + o.pathname).slice(0, 60); } catch (e) { return String(u).slice(0, 60); } };
  const thirdParty = (u) => { try { const o = new URL(u); return /^https?:$/.test(o.protocol) && o.origin !== pageOrigin; } catch (e) { return false; } };
  rec.thirdPartyIssues = [];
  // Other sites this page asked for (fonts, analytics, a CDN): listed in the report as information, not as failures. The egress
  // proxy has already judged each one (internal addresses are refused whatever the name), so a host listed here was reachable.
  const siteOf = (h) => String(h).toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '').replace(/^www\./, '');
  const pageSite = siteOf(new URL(url).hostname);
  const hosts = new Set();
  page.on('request', (r) => { try { const o = new URL(r.url()); if (/^https?:$/.test(o.protocol) && siteOf(o.hostname) !== pageSite) hosts.add(siteOf(o.hostname)); } catch (e) { /* not a URL */ } });
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const loc = m.location() && m.location().url;
    // "Failed to load resource" for another site's file (analytics beacon, ad, font) is a warning, not a page bug.
    if (/^Failed to load resource/i.test(m.text()) && loc && thirdParty(loc)) rec.thirdPartyIssues.push(`console: ${m.text().slice(0, 60)} (${shortUrl(loc)})`);
    else rec.consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => rec.pageErrors.push(String(e && e.message ? e.message : e)));
  page.on('requestfailed', (r) => {
    const f = (r.failure() && r.failure().errorText) || 'failed';
    if (/ERR_ABORTED/.test(f)) return; // navigations and cancelled prefetches
    (thirdParty(r.url()) ? rec.thirdPartyIssues : rec.failedRequests).push(`${r.method()} ${thirdParty(r.url()) ? shortUrl(r.url()) : r.url().slice(0, 160)} (${f})`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && r.request().resourceType() !== 'document') (thirdParty(r.url()) ? rec.thirdPartyIssues : rec.failedRequests).push(`${r.status()} ${thirdParty(r.url()) ? shortUrl(r.url()) : r.url().slice(0, 160)}`);
  });

  let probe = null;
  const t0 = Date.now();
  try {
    const resp = await page.goto(url, { waitUntil: 'load', timeout: opts.timeout });
    rec.loadMs = Date.now() - t0;
    rec.status = resp ? resp.status() : null;
    rec.finalUrl = page.url();
  } catch (e) {
    rec.loadMs = Date.now() - t0;
    rec.navError = String(e.message || e).split('\n')[0];
  }
  if (!rec.navError) {
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {}); // best effort: chatty pages never idle
    await page.waitForTimeout(opts.wait);
    if (opts.scroll) await autoScroll(page);
    try { probe = await page.evaluate(pageProbe, { kind: def.kind, deviceW: ctxOpts.viewport.width }); } catch (e) { rec.pageErrors.push('probe failed: ' + String(e.message).split('\n')[0]); }
  }
  if (probe) {
    rec.title = probe.title;
    rec.overflow = { viewportW: probe.W, docW: probe.docW, px: Math.max(0, probe.docW - probe.W) };
    rec.offscreen = probe.offscreen;
    rec.tapTargets = def.kind === 'desktop' ? null : probe.small;
    rec.viewportMeta = probe.viewportMeta;
    rec.expectText = opts.expect.map((t) => ({ text: t, found: probe.text.toLowerCase().includes(t.toLowerCase()) }));
    rec._links = probe.links;
  } else {
    rec.expectText = opts.expect.map((t) => ({ text: t, found: false }));
  }
  const dir = opts.out;
  try {
    rec.screenshot = `${id}.png`;
    await page.screenshot({ path: path.join(dir, rec.screenshot), fullPage: true, scale: 'css' });
  } catch (e) { rec.screenshot = null; }
  try {
    rec.fold = `${id}-fold.png`;
    await page.screenshot({ path: path.join(dir, rec.fold), fullPage: false, scale: 'css' });
  } catch (e) { rec.fold = null; }
  if (egress) {
    refused.push(...egress.take()); // everything the page tried, up to now
    // A blocked tunnel looks like a network error to the browser; say what really happened.
    const landedOnRefusal = refused.find((x) => x.url === rec.finalUrl); // a refused redirect target is shown by the browser as our 403 page
    if (rec.navError && refused.length) rec.navError = `refused: ${refused[0].url} (${refused[0].reason})`;
    else if (landedOnRefusal) rec.navError = `refused: ${landedOnRefusal.url} (${landedOnRefusal.reason})`;
  }
  const refusedHost = (x) => { const t = String(x.url); try { return siteOf(/^https?:/i.test(t) ? new URL(t).hostname : t.replace(/:\d+$/, '')); } catch (e) { return ''; } };
  const refusedHosts = new Set(refused.map(refusedHost));
  rec.thirdPartyHosts = [...hosts].filter((h) => !refusedHosts.has(h)).sort().slice(0, 50); // refused ones are failures, not info
  await ctx.close();
  return judge(rec, opts);
}

async function checkLinks(pw, browser, url, linkList, opts, probe) {
  const origin = new URL(url).origin;
  const eligible = linkList.filter((l) => opts.externalLinks || new URL(l).origin === origin);
  const todo = eligible.slice(0, opts.maxLinks);
  // truncated: links that were eligible but not checked because of the cap (--max-links). A claim about "all links" is only
  // provable when this is 0. external: other-site links that were not checked because --external-links was not given.
  // refused: links that were NOT fully checked on purpose (internal address, redirect to another origin): unverified, not broken.
  const out = { checked: todo.length, skipped: Math.max(0, linkList.length - todo.length), truncated: eligible.length - todo.length,
    external: linkList.length - eligible.length, broken: [], refused: [], results: [] };
  for (const l of todo) {
    // Redirects are followed by hand (max 5) so every hop is judged: headers only to the named origin, and EVERY host (the named
    // one too, unless you named a local address) is resolved once, judged and connected to like the egress proxy does (see
    // netguard.cjs). The response body is never read.
    const r = await checkLink(l, origin, opts, (t) => headersFor(t, origin, opts.headers), probe);
    // The link text came from the page: stored and printed only after cleaning (sanitize.cjs).
    const shown = cleanMessage(l); const err = r.error ? cleanMessage(r.error) : r.error;
    out.results.push({ url: shown, status: r.status, error: err, ...(r.refused ? { refused: cleanMessage(r.refused) } : {}) });
    if (r.refused) out.refused.push({ url: shown, reason: cleanMessage(r.refused) });
    else if (r.error || r.status >= 400) out.broken.push({ url: shown, status: r.status, error: err });
  }
  return out;
}

module.exports = { checkDevice, checkLinks };
