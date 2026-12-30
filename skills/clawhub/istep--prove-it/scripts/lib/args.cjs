'use strict';

const path = require('path');
const { DEVICE_DEFS, DEVICE_IDS } = require('./devices.cjs');
const { isSecretHeader, secretHeaderMessage, headerFromEnv } = require('./headers.cjs');

function parseArgs(argv) {
  const o = { url: null, headers: {}, out: path.join('proof', 'device-check'), devices: DEVICE_IDS.slice(), expect: [], links: false, externalLinks: false, maxLinks: 25, wait: 3000, scroll: true, timeout: 30000, strict: false, sheet: true, json: false };
  const need = (i, flag) => { if (i + 1 >= argv.length) throw new Error(`${flag} needs a value`); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { o.help = true; }
    else if (a === '--version') { o.version = true; }
    else if (a === '--header') { const v = need(i++, a); const k = v.indexOf(':'); if (k < 1) throw new Error('--header must look like name:value'); const hn = v.slice(0, k).trim(); if (isSecretHeader(hn)) throw new Error(secretHeaderMessage('--header', hn)); o.headers[hn] = v.slice(k + 1).trim(); }
    else if (a === '--header-env') { const [k, v] = headerFromEnv(need(i++, a)); o.headers[k] = v; }
    else if (a === '--out') { o.out = need(i++, a); }
    else if (a === '--devices') { o.devices = need(i++, a).split(',').map((s) => s.trim()).filter(Boolean); }
    else if (a === '--expect-text') { o.expect.push(need(i++, a)); }
    else if (a === '--links') { o.links = true; }
    else if (a === '--external-links') { o.links = true; o.externalLinks = true; }
    else if (a === '--max-links') { o.maxLinks = parseInt(need(i++, a), 10); }
    else if (a === '--wait') { o.wait = parseInt(need(i++, a), 10); }
    else if (a === '--timeout') { o.timeout = parseInt(need(i++, a), 10); }
    else if (a === '--strict') { o.strict = true; }
    else if (a === '--run-id') { o.runId = need(i++, a); }
    else if (a === '--git-sha') { o.gitSha = need(i++, a); }
    else if (a === '--git-dirty') { o.gitDirty = true; }
    else if (a === '--git-tree') { o.gitTree = need(i++, a); }
    else if (a === '--sheet-from') { o.sheetFrom = need(i++, a); }
    else if (a === '--no-scroll') { o.scroll = false; }
    else if (a === '--no-sheet') { o.sheet = false; }
    else if (a === '--json') { o.json = true; }
    else if (a.startsWith('--')) { throw new Error(`unknown option ${a}`); }
    else if (!o.url) { o.url = a; }
    else { throw new Error(`unexpected argument ${a}`); }
  }
  for (const d of o.devices) if (!DEVICE_DEFS[d]) throw new Error(`unknown device "${d}". Choices: ${DEVICE_IDS.join(', ')}`);
  for (const [n, v] of [['--max-links', o.maxLinks], ['--wait', o.wait], ['--timeout', o.timeout]]) if (!Number.isFinite(v) || v < 0) throw new Error(`${n} must be a non-negative number`);
  return o;
}

module.exports = { parseArgs };
