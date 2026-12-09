'use strict';
// Live web addresses connected to a repository: its GitHub Pages site and hosted helpers the code calls.
// Only HEAD and GET requests are made, with a 5 second limit, and redirects to other hosts are not followed.

const { safeText, plural, capList } = require('./util');

const TIMEOUT_MS = 5000;
const HOSTED_SUFFIX = /\.(onrender\.com|herokuapp\.com|vercel\.app|netlify\.app|workers\.dev|ngrok\.io|ngrok\.app|ngrok\.dev|ngrok-free\.app|ngrok-free\.dev|railway\.app|fly\.dev)$/i;
const INTERNAL_WORDS = '(staging|deploy|deployment|internal|drafts?|qa|sessions?|admin|tests?)';
const INTERNAL_PATH_RE = new RegExp(`(^|[/._-])${INTERNAL_WORDS}([/._-]|$)`, 'i');
const INTERNAL_TITLE_RE = new RegExp(`\\b${INTERNAL_WORDS}\\b`, 'i');

async function httpStatus(url, { method = 'GET', follow = false, fetchImpl = globalThis.fetch } = {}) {
  try {
    const res = await fetchImpl(url, {
      method,
      redirect: follow ? 'follow' : 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'repo-safety-check', accept: '*/*' },
    });
    try { if (res.body) await res.body.cancel(); } catch { /* nothing to cancel */ }
    return res.status;
  } catch {
    return 0;
  }
}

/** HEAD first; some hosts refuse HEAD, so fall back to one GET. Never anything else. */
async function probe(url, opts = {}) {
  let status = await httpStatus(url, { ...opts, method: 'HEAD' });
  if (status === 0 || status === 405 || status === 501 || status === 400 || status === 403) {
    const again = await httpStatus(url, { ...opts, method: 'GET' });
    if (again !== 0) status = again;
  }
  return status;
}

function statusWords(status) {
  if (status === 0) return 'no answer within 5 seconds';
  if (status >= 200 && status < 300) return `live (HTTP ${status})`;
  if (status >= 300 && status < 400) return `answers with a redirect (HTTP ${status})`;
  if (status === 404) return 'answers "not found" (HTTP 404): probably gone, or an API with no front page';
  if (status === 401 || status === 403) return `answers, access restricted (HTTP ${status})`;
  return `answers (HTTP ${status})`;
}

function titleOf(buf) {
  if (!buf) return '';
  const m = /<title[^>]*>([^<]{0,300})/i.exec(buf.subarray(0, 65536).toString('utf8'));
  return m ? m[1] : '';
}

/**
 * pages: from github.pagesInfo. files: Map path -> oid of the branch the site is built from.
 * readBlob(oid) returns a Buffer. network=false lists without contacting anything.
 */
async function pagesFindings({ repo, pages, files, readBlob, network, fetchImpl }) {
  if (!pages.enabled) return [];
  const base = /^https?:\/\/[^\s]+$/.test(pages.url) ? pages.url.replace(/\/?$/, '/') : '';
  const prefix = pages.buildType === 'legacy' && pages.path && pages.path !== '/' ? pages.path.replace(/^\/|\/$/g, '') + '/' : '';
  const internal = [];
  for (const [p, oid] of files || []) {
    if (!p.startsWith(prefix)) continue;
    const rel = p.slice(prefix.length);
    const isHtml = /\.html?$/i.test(rel);
    const isMd = pages.buildType === 'legacy' && /\.(md|markdown)$/i.test(rel);
    if (!isHtml && !isMd) continue;
    if (/(^|\/)(node_modules|vendor)\//.test(rel)) continue;
    let reason = '';
    const pathHit = INTERNAL_PATH_RE.exec(rel.replace(/\.[^.]+$/, ''));
    if (pathHit) reason = `path contains "${pathHit[2].toLowerCase()}"`;
    else if (isHtml) {
      const titleHit = INTERNAL_TITLE_RE.exec(titleOf(readBlob(oid)));
      if (titleHit) reason = `page title contains "${titleHit[1].toLowerCase()}"`;
    }
    if (reason) internal.push({ rel: isMd ? rel.replace(/\.(md|markdown)$/i, '.html') : rel, reason });
  }
  const status = network && base ? await probe(base, { follow: true, fetchImpl }) : null;
  const liveWords = status === null ? 'not contacted (--no-network)' : statusWords(status);
  const findings = [];
  findings.push({
    check: 'live-sites', severity: 'tidy',
    title: `This repository publishes a website with GitHub Pages; make sure you still mean it to be online.`,
    where: [`${safeText(base || '(address unknown)', 200)} : ${liveWords}`],
    fix: `Nothing to do if the site is intended. To take it offline, on GitHub: Settings > Pages > Unpublish site (https://github.com/${repo}/settings/pages).`,
  });
  if (internal.length) {
    const where = [];
    for (const page of internal.slice(0, 10)) {
      let line = `${safeText(page.rel, 120)} (${page.reason})`;
      if (network && base) {
        const url = base + page.rel.split('/').map(encodeURIComponent).join('/');
        line += `: ${statusWords(await probe(url, { follow: true, fetchImpl }))}`;
      }
      where.push(line);
    }
    if (internal.length > 10) where.push(`…and ${internal.length - 10} more`);
    if (pages.buildType === 'workflow') where.push('The site is built by a workflow, so this list is a guess from the HTML files in the repository.');
    findings.push({
      check: 'live-sites', severity: 'look',
      title: `${plural(internal.length, 'page')} on the live site ${internal.length === 1 ? 'looks' : 'look'} internal (staging, drafts, admin, test and so on); anyone with the address can open ${internal.length === 1 ? 'it' : 'them'}.`,
      where,
      fix: 'Remove or move the pages you did not mean to publish (git rm -- <file>, commit, push), then check that the address answers "not found".',
    });
  }
  return findings;
}

async function serviceFindings({ acc, network, fetchImpl }) {
  const findings = [];
  const hosts = [...acc.hosted.map.keys()].filter((h) => HOSTED_SUFFIX.test(h) && /^[a-z0-9.-]+$/.test(h)).sort();
  if (hosts.length) {
    const live = [];
    const quiet = [];
    for (const host of hosts.slice(0, 15)) {
      const placeText = acc.hosted.where(host, 2).join('; ');
      if (!network) { quiet.push(`https://${host} : not contacted (--no-network); used in ${placeText}`); continue; }
      const status = await probe(`https://${host}/`, { fetchImpl });
      const line = `https://${host} : ${statusWords(status)}; used in ${placeText}`;
      if (status !== 0 && status !== 404) live.push(line);
      else quiet.push(line);
    }
    if (hosts.length > 15) quiet.push(`…and ${hosts.length - 15} more addresses that were not contacted`);
    if (live.length) findings.push({
      check: 'live-sites', severity: 'look',
      title: `The code calls ${plural(live.length, 'hosted service')} that still ${live.length === 1 ? 'answers' : 'answer'}; a helper you forgot may still be running, and it may hold an API key that strangers can now spend.`,
      where: live,
      fix: 'Sign in to the hosting provider. If you no longer need the service, delete it there. If you do, make sure it does not accept requests from just anyone on behalf of your key.',
    });
    if (quiet.length) findings.push({
      check: 'live-sites', severity: 'tidy',
      title: `The code mentions ${plural(quiet.length, 'hosted service address', 'hosted service addresses')} that ${network ? 'did not answer or answered "not found"' : 'were not contacted'}; a still-running helper may hold an API key.`,
      where: quiet,
      fix: 'If the service is gone, remove the dead address from the code. If you are not sure, check the dashboard of the hosting provider.',
    });
  }
  if (acc.localhost.size) findings.push({
    check: 'live-sites', severity: 'tidy',
    title: `The code mentions ${plural(acc.localhost.size, 'address', 'addresses')} on "localhost"; that is normal for a development server, but if the published project depends on something running on your machine it will not work for anyone else.`,
    where: capList([...acc.localhost.map.keys()].sort().map((k) => `${safeText(k, 60)} in ${acc.localhost.where(k, 2).join('; ')}`), 5),
    fix: 'Make the address a setting (an environment variable with a documented default), or say in the README what has to be running locally.',
  });
  return findings;
}

module.exports = { probe, httpStatus, statusWords, pagesFindings, serviceFindings, INTERNAL_PATH_RE, HOSTED_SUFFIX };
