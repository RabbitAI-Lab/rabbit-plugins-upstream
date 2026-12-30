'use strict';

// Egress proxy: the ONE chokepoint for everything the browser sends when the user named a PUBLIC page. Part of device_check.cjs.
//
// Judging single requests inside the browser (redirects, WebSockets, DNS answers that change) kept leaving a hole. So the
// browser is started with --proxy-server pointing at this small in-process proxy (node built-ins only) and
// --proxy-bypass-list=<-loopback>, which makes even loopback go through it. Every connection the page can make (images, scripts,
// frames, XHR/fetch, redirect hops, WebSockets, plain http and https) arrives here as a plain request or a CONNECT, and for each
// one the proxy:
//   1. judges the host NAME (loopback, private, link-local, metadata, .local/.internal, ...). A public third-party host (fonts,
//      analytics, a CDN) is allowed like the page's own site, after step 2: only internal addresses are ever refused;
//   2. resolves the name ONCE and judges EVERY address it answered (private, loopback, link-local, metadata 169.254/16, CGNAT
//      100.64/10, multicast, unspecified, IPv4-mapped IPv6, ...), via netguard.cjs;
//   3. connects to exactly one of those checked addresses (no second lookup, so DNS rebinding has nothing to change).
// A refusal is a 403 to the browser, never a connection, and it is recorded: the device then fails ("refused").
// If the proxy cannot start, the check does not run (fail closed). The proxy listens on 127.0.0.1 only and forwards only to
// addresses it judged public, so even another local program using it cannot reach an internal service through it.
//
// A page the user named on localhost or a private network is not proxied (see isPublicTarget): they asked to test it.

const http = require('http');
const { lookupAll, isPublicTarget, decide, dialChecked } = require('./egressjudge.cjs');

const IDLE_MS = 120000;

function splitAuthority(a) {
  const u = new URL('http://' + a);
  return { host: u.hostname, port: Number(u.port) || 80 };
}

// Start the proxy. opts: { target (URL the user named), lookup, dial }. Resolves to
// { port, url, launchArgs, refusals, take(), close() }. Rejects when it cannot listen (the caller must fail the check).
async function startEgressProxy(opts) {
  const o = opts || {};
  new URL(o.target); // the page the user named must be a URL (throws otherwise: fail closed)
  const policy = { lookup: o.lookup || lookupAll };
  const refusals = [];
  const sockets = new Set();
  const track = (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); s.setTimeout(IDLE_MS, () => s.destroy()); s.on('error', () => s.destroy()); return s; };
  const refuse = (url, reason, kind) => { refusals.push({ url: String(url).slice(0, 200), reason, kind: kind || 'internal' }); };
  const deny = (res, reason) => {
    const body = `refused by prove-it: ${reason}\n`;
    if (typeof res.writeHead === 'function') { res.writeHead(403, { 'content-type': 'text/plain', 'content-length': Buffer.byteLength(body), connection: 'close' }); res.end(body); } else {
      res.end(`HTTP/1.1 403 Forbidden\r\ncontent-type: text/plain\r\ncontent-length: ${Buffer.byteLength(body)}\r\nconnection: close\r\n\r\n${body}`);
    }
  };
  const bad = (res, msg) => {
    if (typeof res.writeHead === 'function') { if (!res.headersSent) res.writeHead(502, { connection: 'close' }); res.end(msg); } else res.end(`HTTP/1.1 502 Bad Gateway\r\nconnection: close\r\n\r\n`);
  };

  const server = http.createServer(async (req, res) => {
    let u;
    try { u = new URL(req.url); } catch (e) { res.writeHead(400, { connection: 'close' }); return res.end('this is a proxy: send an absolute URL'); }
    if (u.protocol !== 'http:') { refuse(req.url, `${u.protocol} is not http`, 'internal'); return deny(res, `${u.protocol} is not http`); }
    const port = Number(u.port) || 80;
    let d;
    try { d = await decide(u.hostname, policy); } catch (e) { return bad(res, 'proxy error'); }
    if (d.refused) { refuse(req.url, d.refused, d.kind); return deny(res, d.refused); }
    if (d.unresolved) return bad(res, `cannot resolve ${u.hostname}`);
    let sock;
    try { sock = track(await dialChecked(d.addrs, port, o.dial)); } catch (e) { return bad(res, 'cannot connect'); }
    const headers = { ...req.headers, connection: 'close' };
    delete headers['proxy-connection']; delete headers['proxy-authorization'];
    // The request is written on the socket that was already connected to the checked address; the agent hands out only that socket.
    const agent = new http.Agent({ keepAlive: false }); agent.createConnection = () => sock;
    const up = http.request({ host: d.addrs[0].address, port, method: req.method, path: u.pathname + u.search, headers, agent }, (r) => {
      res.writeHead(r.statusCode, r.statusMessage, r.headers);
      r.pipe(res);
    });
    up.on('error', (e) => { if (process.env.PROVEIT_DEBUG) console.error(e); bad(res, 'upstream error'); });
    res.on('close', () => up.destroy());
    req.pipe(up);
  });

  // https:// and ws:// / wss:// all arrive as CONNECT host:port: the tunnel is opened only to an address judged above.
  server.on('connect', async (req, client, head) => {
    track(client);
    let hp;
    try { hp = splitAuthority(req.url); } catch (e) { client.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
    let d;
    try { d = await decide(hp.host, policy); } catch (e) { return bad(client); }
    if (d.refused) { refuse(`${hp.host}:${hp.port}`, d.refused, d.kind); return deny(client, d.refused); }
    if (d.unresolved) return bad(client);
    let sock;
    try { sock = track(await dialChecked(d.addrs, hp.port, o.dial)); } catch (e) { return bad(client); }
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if (head && head.length) sock.write(head);
    sock.pipe(client); client.pipe(sock);
    sock.on('close', () => client.destroy()); client.on('close', () => sock.destroy());
  });

  // A WebSocket sent to the proxy as an absolute-URI Upgrade request (instead of CONNECT): same judgement, then a raw tunnel.
  server.on('upgrade', async (req, client, head) => {
    track(client);
    let u;
    try { u = new URL(req.url); } catch (e) { return bad(client); }
    const port = Number(u.port) || 80;
    let d;
    try { d = await decide(u.hostname, policy); } catch (e) { return bad(client); }
    if (d.refused) { refuse(req.url, d.refused, d.kind); return deny(client, d.refused); }
    if (d.unresolved) return bad(client);
    let sock;
    try { sock = track(await dialChecked(d.addrs, port, o.dial)); } catch (e) { return bad(client); }
    const lines = [`${req.method} ${u.pathname}${u.search} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) if (!/^proxy-/i.test(req.rawHeaders[i])) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    sock.write(lines.join('\r\n') + '\r\n\r\n'); if (head && head.length) sock.write(head);
    sock.pipe(client); client.pipe(sock);
    sock.on('close', () => client.destroy()); client.on('close', () => sock.destroy());
  });
  server.on('clientError', (e, s) => { try { s.destroy(); } catch (x) { /* gone */ } });
  server.on('connection', (s) => track(s));

  return new Promise((resolve, reject) => {
    server.once('error', (e) => reject(new Error(`could not start the egress proxy: ${e.message}`)));
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const url = `http://127.0.0.1:${port}`;
      resolve({
        port, url, refusals,
        // Everything for the browser: all traffic, loopback included, to this proxy; no UDP outside it (WebRTC).
        launchArgs: [`--proxy-server=${url}`, '--proxy-bypass-list=<-loopback>', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--webrtc-ip-handling-policy=disable_non_proxied_udp'],
        // The refusals recorded since the last call (a device takes its own: devices run one after the other).
        take() { return refusals.splice(0, refusals.length); },
        close() { return new Promise((r) => { for (const s of sockets) s.destroy(); server.close(() => r()); }); },
      });
    });
  });
}

module.exports = { startEgressProxy, isPublicTarget, decide };
