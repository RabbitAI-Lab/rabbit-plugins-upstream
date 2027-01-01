'use strict';

// What the egress proxy decides, and how it connects. Part of device_check.cjs (see egressproxy.cjs for the whole picture).
// Everything here is about ONE question: may the browser reach host:port, and at which address?

const dns = require('dns');
const net = require('net');
const { blockedHostName, blockedAddress } = require('./netguard.cjs');

function normHost(h) { return String(h).toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, ''); }

function lookupAll(host) {
  return new Promise((resolve, reject) => dns.lookup(host, { all: true }, (e, a) => (e ? reject(e) : resolve(a))));
}

// Is this page on a public host? Judged on the name, then on every address it resolves to. A name that does not resolve is
// "public" (the browser fails by itself). lookup(host) -> [{address, family}] is injectable for tests.
async function isPublicTarget(url, lookup) {
  let u;
  try { u = new URL(url); } catch (e) { return false; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  if (blockedHostName(u.hostname)) return false;
  if (net.isIP(normHost(u.hostname))) return true; // a literal address was judged above
  let addrs;
  try { addrs = await (lookup || lookupAll)(normHost(u.hostname)); } catch (e) { return true; }
  return !addrs.some((a) => blockedAddress(a.address));
}

// One decision for a host. A public third-party host (fonts, analytics, a CDN) is allowed like the page's own: what is refused is an
// internal address, whatever the name. Returns { addrs } to connect to, or { refused: reason } (a security refusal, recorded) or
// { unresolved: true } (the name does not exist: the browser just gets an error, nothing is recorded).
async function decide(host, policy) {
  host = normHost(host);
  const byName = blockedHostName(host);
  if (byName) return { refused: byName, kind: 'internal' };
  let addrs;
  if (net.isIP(host)) addrs = [{ address: host, family: net.isIP(host) }];
  else {
    try { addrs = await policy.lookup(host); } catch (e) { return { unresolved: true }; }
    if (!addrs || !addrs.length) return { unresolved: true };
  }
  const bad = addrs.map((a) => blockedAddress(a.address)).find(Boolean);
  if (bad) return { refused: `${host} resolves to an internal address (${bad})`, kind: 'internal' };
  return { addrs };
}

// Connect to the first reachable address of an already-judged list. dial(address, port) -> net options is a test hook only
// (it lets a "public" address be served by a local test server); production dials the checked address itself.
function dialChecked(addrs, port, dial) {
  return new Promise((resolve, reject) => {
    let i = 0; let last = null;
    const next = () => {
      if (i >= addrs.length) return reject(last || new Error('no address'));
      const a = addrs[i++];
      const o = dial ? dial(a.address, port) : { host: a.address, port };
      const s = net.connect({ host: o.host, port: o.port, family: net.isIP(o.host) });
      const failed = (e) => { last = e; s.destroy(); next(); };
      s.setTimeout(10000, () => s.destroy(new Error('connect timeout')));
      s.once('error', failed);
      s.once('connect', () => { s.removeListener('error', failed); s.on('error', () => s.destroy()); s.setTimeout(0); resolve(s); });
    };
    next();
  });
}

module.exports = { normHost, lookupAll, isPublicTarget, decide, dialChecked };
