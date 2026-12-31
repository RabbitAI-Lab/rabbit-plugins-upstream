'use strict';

const { sanitizeRecord, pageOutput, total, cleanMessage } = require('./sanitize.cjs');

// What runs inside the page (pageProbe) and how a device record becomes pass / warn / fail. Part of device_check.cjs.

// Runs inside the page. Keep it dependency free.
function pageProbe(arg) {
  const kind = arg.kind;
  // Compare against the DEVICE width, not innerWidth: mobile Chromium (like iOS Safari) widens the layout
  // viewport to fit wide content, so innerWidth would silently grow to match the bug.
  const W = arg.deviceW;
  const docW = Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0, window.innerWidth);
  const describe = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = [...el.classList].slice(0, 2).join('.');
    if (cls) s += '.' + cls;
    return s;
  };
  // Sideways swipe rows (overflow auto/scroll) and marquees/carousels (overflow hidden/clip on a box that itself
  // fits the screen) extend past the edge on purpose. The page stays W wide, so they are not "cut off".
  const inScroller = (e) => {
    for (let n = e.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const o = getComputedStyle(n).overflowX;
      if (o === 'auto' || o === 'scroll') return true;
      if ((o === 'hidden' || o === 'clip') && n.getBoundingClientRect().right <= W + 1) return true;
    }
    return false;
  };
  // A hidden panel (opacity 0, pointer-events none, visibility hidden) cannot be tapped or seen.
  const usable = (e) => {
    for (let n = e; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.opacity === '0' || s.pointerEvents === 'none' || s.visibility === 'hidden') return false;
    }
    return true;
  };
  const off = [];
  document.querySelectorAll('body *').forEach((el) => {
    if (el.offsetParent === null || inScroller(el) || !usable(el)) return;
    const b = el.getBoundingClientRect();
    if (b.width && b.right > W + 1 && b.left > -100) off.push({ el: describe(el), right: Math.round(b.right), width: Math.round(b.width) });
  });
  const seen = new Set();
  const offscreen = off.filter((o) => (seen.has(o.el) ? false : seen.add(o.el))).sort((a, b) => b.right - a.right).slice(0, 8);
  let small = [];
  if (kind !== 'desktop') {
    small = [...document.querySelectorAll('button, a[href], [role=button], input:not([type=hidden]), select, textarea')]
      .filter((e) => e.offsetParent !== null && usable(e))
      .filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.width < 44 || b.height < 44); })
      .map((e) => ((e.innerText || e.getAttribute('aria-label') || e.getAttribute('name') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 24) || e.tagName));
  }
  const vm = document.querySelector('meta[name=viewport]');
  const links = [...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => /^https?:/i.test(h));
  return {
    W, docW,
    offscreen,
    small: { count: small.length, examples: [...new Set(small)].slice(0, 8) },
    viewportMeta: vm ? vm.getAttribute('content') : null,
    title: document.title || '',
    text: (document.body ? document.body.innerText : '').slice(0, 200000),
    // A plain #anchor is the same page; a hash-route (#/x or #!x) is a different page, so it is kept.
    links: [...new Set(links.map((h) => { const i = h.indexOf('#'); return i < 0 || /^#[/!]/.test(h.slice(i)) ? h : h.slice(0, i); }))],
  };
}

function judge(d, opts) {
  sanitizeRecord(d); // the page's own words are cleaned and capped before anything is built from them
  const problems = [];
  const warns = [];
  const phoneish = d.kind !== 'desktop';
  if (d.navError) problems.push(`page did not load: ${d.navError}`);
  else if (d.status === null) problems.push('no HTTP response');
  else if (d.status >= 400) problems.push(`HTTP ${d.status}`);
  // The page that loaded must be the page that was asked for. A URL that sends the browser to another site (a login, an error
  // page, a parking page) answers 200 there, so the numbers below would describe a different page.
  if (!d.navError && d.requestedUrl && d.finalUrl) {
    try {
      const a = new URL(d.requestedUrl); const b = new URL(d.finalUrl);
      const host = (u) => u.hostname.toLowerCase().replace(/^www\./, '');
      const path = (u) => decodeURIComponent(u.pathname).replace(/\/+$/, '') + u.search;
      if (host(a) !== host(b) || a.port !== b.port && a.protocol === b.protocol) problems.push(`the URL redirected to another site (${cleanMessage(d.finalUrl)}); these results describe that page, not ${cleanMessage(d.requestedUrl)}. Check the final URL itself`);
      else if (path(a) !== path(b)) warns.push(`the URL redirected to ${cleanMessage(d.finalUrl)}; these results describe that page`);
    } catch (e) { /* unparseable URLs are reported by the load itself */ }
  }
  // Only internal addresses are ever refused (another public site is allowed and listed as information, see thirdPartyHosts).
  // What the page said is NOT put into these sentences: only counts. The messages themselves are listed in d.pageOutput and shown in a
  // fenced block marked as untrusted data.
  const SEE = 'messages under "Page output"';
  const nRefused = total(d, 'refusedRequests');
  if (nRefused) problems.push(`prove-it refused ${nRefused} request(s) to internal addresses (this page, or a redirect from it, tried to reach this machine's network; ${SEE})`);
  const nConsole = total(d, 'consoleErrors'); const nPage = total(d, 'pageErrors'); const nFailed = total(d, 'failedRequests');
  if (nConsole) problems.push(`${nConsole} console error(s) (${SEE})`);
  if (nPage) problems.push(`${nPage} uncaught page error(s) (${SEE})`);
  if (nFailed) problems.push(`${nFailed} failed/4xx/5xx request(s) (${SEE})`);
  const nThird = total(d, 'thirdPartyIssues');
  if (nThird) {
    const reqs = (d.thirdPartyIssues || []).filter((x) => !x.startsWith('console:'));
    warns.push(`${(reqs.length ? reqs.length + (d.thirdPartyIssuesMore || 0) : 0) || nThird} third-party request(s) failed (could be a local blocker; ${SEE})`);
  }
  if (d.overflow && d.overflow.px > 1) problems.push(`page is ${d.overflow.px}px wider than the ${d.overflow.viewportW}px screen (horizontal scroll)`);
  if (d.offscreen && d.offscreen.length) {
    const msg = `${d.offscreen.length} element(s) cut off at the right edge: ${d.offscreen.slice(0, 3).map((o) => `${o.el} (${o.width}px wide)`).join(', ')}`;
    if (phoneish || opts.strict) problems.push(msg); else warns.push(msg);
  }
  if (phoneish && d.tapTargets && d.tapTargets.count) {
    const msg = `${d.tapTargets.count} tap target(s) under 44px: ${d.tapTargets.examples.slice(0, 4).join(', ')}`;
    if (opts.strict) problems.push(msg); else warns.push(msg);
  }
  if (phoneish && d.status && d.status < 400 && !d.navError && d.viewportMeta === null) warns.push('no <meta name="viewport">: phones render the desktop layout zoomed out');
  for (const e of d.expectText) if (!e.found) problems.push(`expected text not on page: "${e.text}"`);
  d.problems = problems;
  d.warnings = warns;
  d.pageOutput = pageOutput(d);
  d.verdict = problems.length ? 'fail' : warns.length ? 'warn' : 'pass';
  return d;
}

// Scroll the whole page once so lazy images and scroll-reveal sections render, then return to the top.
async function autoScroll(page) {
  try {
    await page.evaluate(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const start = Date.now();
      let y = 0;
      while (y < document.documentElement.scrollHeight && y < 40000 && Date.now() - start < 12000) {
        window.scrollTo(0, y);
        y += Math.max(300, Math.round(window.innerHeight * 0.8));
        await sleep(100);
      }
      window.scrollTo(0, 0);
      await sleep(400);
    });
  } catch (e) { /* page navigated away or blocked scripts: screenshots still work */ }
}

module.exports = { pageProbe, judge, autoScroll };
