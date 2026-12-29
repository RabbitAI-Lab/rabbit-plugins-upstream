'use strict';

// Page identity. Two URLs are the same page only if they differ in nothing that selects a different page:
// scheme and host are case-insensitive (lowercased); path, query and their case are kept exactly; a path that is exactly
// "/" is the same as no path; "#/route" and "#!route" fragments (hash-routed apps) are kept because they pick the page;
// any other "#anchor" is dropped. Same rules as _norm_url in proof.py.
function normUrl(u) {
  let p;
  try { p = new URL(String(u).trim()); } catch (e) { return String(u).trim(); }
  const auth = p.username ? `${p.username}${p.password ? ':' + p.password : ''}@` : '';
  const hash = /^#[/!]/.test(p.hash) ? p.hash : '';
  return `${p.protocol.toLowerCase()}//${auth}${p.host.toLowerCase()}${p.pathname === '/' ? '' : p.pathname}${p.search}${hash}`;
}

// Keep the first of each distinct page, in order.
function uniquePages(urls) {
  const seen = new Set();
  return urls.filter((u) => { const k = normUrl(u); if (seen.has(k)) return false; seen.add(k); return true; });
}

module.exports = { normUrl, uniquePages };
