'use strict';
// Small helpers: running programs without a shell, and masking anything sensitive before it is shown.

const { spawnSync, spawn } = require('node:child_process');
const crypto = require('node:crypto');

/** Run a program with an argument array (never through a shell). */
function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    cwd: opts.cwd,
    env: opts.env || process.env,
    input: typeof opts.input === 'string' ? Buffer.from(opts.input, 'utf8') : opts.input,
    encoding: opts.binary ? 'buffer' : 'utf8',
    maxBuffer: opts.maxBuffer || 512 * 1024 * 1024,
    timeout: opts.timeout || 120000,
    killSignal: 'SIGKILL',
    stdio: ['pipe', 'pipe', 'pipe'],
    shell: false,
    windowsHide: true,
  });
  return {
    ok: r.status === 0 && !r.error,
    code: r.status,
    stdout: r.stdout == null ? (opts.binary ? Buffer.alloc(0) : '') : r.stdout,
    stderr: r.stderr == null ? '' : r.stderr.toString(),
    error: r.error || null,
    missing: Boolean(r.error && r.error.code === 'ENOENT'),
    timedOut: Boolean(r.error && r.error.code === 'ETIMEDOUT'),
  };
}

const liveChildren = new Set();

/**
 * Run a program in its own process group with a time limit, so that everything it started can be
 * stopped afterwards. Output is captured only when asked for and is never echoed.
 */
function runGroup(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cmd, args, {
        cwd: opts.cwd,
        env: opts.env || process.env,
        stdio: ['ignore', opts.capture ? 'pipe' : 'ignore', 'ignore'],
        detached: process.platform !== 'win32',
        shell: false,
        windowsHide: true,
      });
    } catch (error) {
      resolve({ ok: false, code: null, stdout: '', missing: error.code === 'ENOENT', timedOut: false });
      return;
    }
    liveChildren.add(child);
    const chunks = [];
    let size = 0;
    if (opts.capture) {
      child.stdout.on('data', (d) => {
        size += d.length;
        if (size <= 32 * 1024 * 1024) chunks.push(d);
      });
    }
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      killGroup(child);
    }, opts.timeout || 300000);
    let done = false;
    const finish = (code, missing) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      killGroup(child); // stop anything the command left running
      liveChildren.delete(child);
      resolve({ ok: code === 0 && !timedOut, code, stdout: Buffer.concat(chunks).toString('utf8'), missing, timedOut });
    };
    child.on('error', (error) => finish(null, error.code === 'ENOENT'));
    child.on('close', (code) => finish(code, false));
  });
}

function killGroup(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') child.kill('SIGKILL');
    else process.kill(-child.pid, 'SIGKILL');
  } catch {
    /* already gone */
  }
}

function killAllChildren() {
  for (const child of liveChildren) killGroup(child);
  liveChildren.clear();
}

/** Make untrusted text (file names and so on) safe to print: no control or direction characters, bounded. */
function safeText(value, max = 160) {
  let s = String(value == null ? '' : value);
  s = s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200e\u200f\u202a-\u202e\u2066-\u2069\ufffd]/g, (c) => {
    if (c === '\n') return '\\n';
    if (c === '\r') return '\\r';
    if (c === '\t') return '\\t';
    return '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0');
  });
  if (s.length > max) s = s.slice(0, max - 1) + '…';
  return s;
}

const EMAIL_RE = /[A-Za-z0-9][A-Za-z0-9._%+-]{0,63}@(?:[A-Za-z0-9-]{1,63}\.)+[A-Za-z]{2,24}/g;

function isNoReply(email) {
  return /@(users\.)?noreply\.github\.com$/i.test(email) || /^noreply@github\.com$/i.test(email);
}

/** jo***@example.com */
function maskEmail(email) {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  const local = email.slice(0, at);
  const keep = local.length <= 2 ? 1 : 2;
  return local.slice(0, keep) + '***' + email.slice(at);
}

/** Last line of defence: mask any full email address left in a string that is about to be shown. */
function maskEmailsIn(text) {
  return String(text).replace(EMAIL_RE, (m) => (isNoReply(m) || /^(you|id\+login)@/i.test(m) ? m : maskEmail(m)));
}

/** First few characters of a secret, never more than 4 and never more than a quarter of it. */
function secretHint(secret) {
  const s = String(secret || '');
  const keep = Math.min(4, Math.floor(s.length / 4));
  const head = safeText(s.slice(0, keep)).replace(/[^\x21-\x7e]/g, '');
  return head ? `starts "${head}…"` : 'value hidden';
}

function looksLikePlaceholder(secret) {
  const s = String(secret || '');
  if (/redacted|placeholder|example|sample|dummy|changeme|change[-_]me|replace[-_ ]?(me|this)|your[-_ ]?[a-z-_ ]*(key|token|secret|password)|[-_ ]here\b|insert|todo|fake|not[-_]?a[-_]?real|test[-_]?key/i.test(s)) return true;
  if (/x{4,}|\*{3,}|\.{4,}|<[^>]+>|\$\{[^}]*\}|\{\{[^}]*\}\}|%[A-Z_]+%/i.test(s)) return true;
  if (/^(.)\1+$/.test(s)) return true;
  if (/0{8,}|1234567|abcdefg/i.test(s)) return true;
  return false;
}

function fingerprint(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex').slice(0, 16);
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many || one + 's'}`;
}

/** Keep the first few entries of a list and say how many were left out. */
function capList(items, max = 6) {
  if (items.length <= max) return items;
  return items.slice(0, max).concat(`…and ${items.length - max} more`);
}

module.exports = {
  run, runGroup, killAllChildren, safeText, EMAIL_RE, isNoReply, maskEmail, maskEmailsIn, secretHint,
  looksLikePlaceholder, fingerprint, plural, capList,
};
