'use strict';

// Link-check network safety. Part of device_check.cjs.
//
// The link checker asks one question per link: "does it answer, and with what status?". It must never become a way to
// poke at services on the machine or the network it runs on (SSRF), so:
//   * EVERY hop (the origin you named, another site, a redirect target) goes through the same judgement as the egress proxy
//     (egressjudge.cjs): judge the host name, resolve it ONCE, judge every address it answered, then connect to one of those
//     checked addresses. There is no second lookup, so a public-looking name that points inside is refused, and a DNS answer
//     that changes after the check has nothing to change. The only exemption is the page you named when YOU named it on a
//     local address or a local-style name (localhost, 127.0.0.1, 192.168.x, .local): you asked to test that;
//   * a redirect leaves the origin only when --external-links was given;
//   * response bodies are never read: we look at the status line and headers, then drop the connection.

const net = require('net');
const http = require('http');
const https = require('https');
const tls = require('tls');

const BLOCKED_NAMES = /(^|\.)(localhost|local|internal|localdomain|home\.arpa|lan|intranet|corp|private)$/;

const BLOCKS = new net.BlockList();
for (const [a, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4], ['255.255.255.255', 32],
]) BLOCKS.addSubnet(a, bits, 'ipv4');
for (const [a, bits] of [
  ['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8], ['100::', 64], ['2001:db8::', 32],
  ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['2002::', 16], ['2001::', 32],
]) BLOCKS.addSubnet(a, bits, 'ipv6');

function stripBrackets(h) { return String(h).toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, ''); }

// Why an IP address must not be requested, or null. Handles IPv4-mapped and other embedded forms by blocking the whole range.
function blockedAddress(ip) {
  let a = stripBrackets(ip);
  let fam = net.isIP(a);
  if (!fam) return `not an IP address: ${a}`;
  if (fam === 6) { try { a = stripBrackets(new URL(`http://[${a}]/`).hostname); } catch (e) { return `not an IP address: ${a}`; } } // canonical form
  if (fam === 4) return BLOCKS.check(a, 'ipv4') ? `${a} is a private, loopback, link-local, metadata or reserved address` : null;
  // ::ffff:a.b.c.d (IPv4-mapped) is judged as the IPv4 address it wraps (a public one is allowed).
  const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(a) || null;
  if (m) return BLOCKS.check(m[1], 'ipv4') ? `${a} wraps a private or reserved IPv4 address` : null;
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(a);
  if (hex) {
    const n = (parseInt(hex[1], 16) << 16 | parseInt(hex[2], 16)) >>> 0;
    const v4 = [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
    return BLOCKS.check(v4, 'ipv4') ? `${a} wraps a private or reserved IPv4 address` : null;
  }
  return BLOCKS.check(a, 'ipv6') ? `${a} is a private, loopback, link-local or reserved address` : null;
}

// Why a host NAME (or literal IP) must not be requested, judged without DNS, or null.
function blockedHostName(hostname) {
  const h = stripBrackets(hostname);
  if (!h) return 'empty host';
  if (net.isIP(h)) return blockedAddress(h);
  if (BLOCKED_NAMES.test(h)) return `${h} is a local or internal host name`;
  return null;
}

function sameOrigin(a, b) {
  try { return new URL(a).origin === new URL(b).origin; } catch (e) { return false; }
}

// One request: status line and headers only. The body is never read; the connection is dropped on the response.
// guard=true: the host is judged and resolved ONCE by egressjudge.decide (the egress proxy's own function), and the request is
// written on a socket connected to one of the addresses that were judged (https is then TLS over that socket, checked against
// the host name). guard=false (only for a page the user named on a local address): a plain request.
// lookup(host) -> [{address, family}] and dial(address, port) -> {host, port} are test hooks only; no option sets them.
async function probeOnce(target, { guard, headers, timeout, lookup, dial }) {
  let u;
  try { u = new URL(target); } catch (e) { throw new Error('not a URL'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    const e = new Error(`refused: ${u.protocol} is not http(s)`); e.code = 'PROVEIT_REFUSED'; throw e;
  }
  const secure = u.protocol === 'https:';
  const lib = secure ? https : http;
  let sock = null;
  let agentOpts = { agent: false };
  if (guard) {
    const { decide, dialChecked, lookupAll } = require('./egressjudge.cjs'); // lazy: egressjudge itself requires this file
    const d = await decide(u.hostname, { lookup: lookup || lookupAll });
    if (d.refused) { const e = new Error(`refused: ${d.refused}`); e.code = 'PROVEIT_REFUSED'; throw e; }
    if (d.unresolved) { const e = new Error(`cannot resolve ${u.hostname}`); e.code = 'ENOTFOUND'; throw e; }
    const raw = await dialChecked(d.addrs, Number(u.port) || (secure ? 443 : 80), dial);
    sock = secure ? tls.connect({ socket: raw, servername: net.isIP(u.hostname.replace(/^\[|\]$/g, '')) ? undefined : u.hostname }) : raw;
    sock.on('error', () => {});
    const agent = new lib.Agent({ keepAlive: false });
    agent.createConnection = () => sock; // the only socket this request may use is the one connected to the judged address
    agentOpts = { agent };
  }
  return new Promise((resolve, reject) => {
    const req = lib.request(u, {
      method: 'GET', timeout,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; prove-it-link-check)', accept: '*/*', ...(headers || {}) },
      ...agentOpts,
    }, (res) => {
      const out = { status: res.statusCode, location: res.headers.location || null };
      res.destroy(); // never read the body
      if (sock) sock.destroy();
      resolve(out);
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    req.on('error', (e) => { if (sock) sock.destroy(); reject(e); });
    req.end();
  });
}

// Check one link, following redirects by hand (max 5). Returns { status, error, refused } where refused is a reason string when
// the link was NOT fully checked on purpose (it is unverified, not broken).
//   origin: the origin of the page the user named. extraHeadersFor(url): headers allowed for that URL (origin only).
//   Every hop is judged and connected through egressjudge, named origin included, unless the user named the page on a local
//   address or a local-style name (judged on the NAME only: a public-looking name that resolves inside is refused).
//   opts._lookup / opts._dial: test hooks (stand-ins for DNS and for the last step of the connection).
async function checkLink(link, origin, opts, extraHeadersFor, probe = probeOnce) {
  let target = link; let status = null;
  let originHost = ''; try { originHost = new URL(origin).hostname; } catch (e) { /* judged below as not local */ }
  const userNamedLocal = !!originHost && !!blockedHostName(originHost);
  for (let hop = 0; ; hop++) {
    const named = sameOrigin(target, origin);
    if (!named && hop > 0 && !opts.externalLinks) {
      return { status, error: null, refused: `redirects to another origin (${new URL(target).origin}); not followed without --external-links` };
    }
    let r;
    try {
      r = await probe(target, { guard: !(named && userNamedLocal), headers: named ? extraHeadersFor(target) : null, timeout: 15000, lookup: opts._lookup, dial: opts._dial });
    } catch (e) {
      if (e && e.code === 'PROVEIT_REFUSED') return { status, error: null, refused: String(e.message).replace(/^refused: /, '') };
      return { status, error: String((e && e.message) || e).split('\n')[0] || 'request failed', refused: null };
    }
    status = r.status;
    if (status >= 300 && status < 400 && [301, 302, 303, 307, 308].includes(status)) {
      if (!r.location) return { status, error: `HTTP ${status} without a Location header`, refused: null };
      if (hop >= 5) return { status, error: 'too many redirects (more than 5)', refused: null };
      try { target = new URL(r.location, target).href; } catch (e) { return { status, error: 'redirect to an invalid URL', refused: null }; }
      continue;
    }
    return { status, error: null, refused: null };
  }
}

module.exports = { blockedAddress, blockedHostName, probeOnce, checkLink, sameOrigin };
