'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const util = require('../scripts/lib/util');
const content = require('../scripts/lib/content');
const sites = require('../scripts/lib/sites');
const build = require('../scripts/lib/build');

const at = (local, domain) => `${local}@${domain}`;

test('email masking', () => {
  assert.equal(util.maskEmail(at('joanna', 'example.org')), 'jo***@example.org');
  assert.equal(util.maskEmail(at('jo', 'example.org')), 'j***@example.org');
  assert.equal(util.maskEmailsIn(`write to ${at('joanna.b', 'mail.example.org')} today`), 'write to jo***@mail.example.org today');
  const noreply = at('123+someone', 'users.noreply.github.com');
  assert.equal(util.maskEmailsIn(`use ${noreply}`), `use ${noreply}`);
});

test('secret hints never show more than 4 characters, or more than a quarter of the value', () => {
  assert.equal(util.secretHint('ABCDEFGHIJKLMNOPQRSTUVWXYZ'), 'starts "ABCD…"');
  assert.equal(util.secretHint('hunter22'), 'starts "hu…"');
  assert.equal(util.secretHint('abc'), 'value hidden');
});

test('placeholders are recognised', () => {
  for (const s of ['REDACTED', 'xxxxxxxxxxxxxxxx', 'your-key-here', 'sk-example-1234', '<API_KEY>', '${TOKEN}', 'changeme', '0000000000000000']) {
    assert.equal(util.looksLikePlaceholder(s), true, s);
  }
  assert.equal(util.looksLikePlaceholder(['wJ9rT2kLm', 'N8pQx4VbY7cZ'].join('')), false);
});

test('untrusted text is made safe to print', () => {
  assert.equal(util.safeText('a\nb\u001b[31mc\u202e'), 'a\\nb\\u001b[31mc\\u202e');
  assert.equal(util.safeText('x'.repeat(500)).length, 160);
});

test('risky file names', () => {
  const c = content.classifyPath;
  assert.equal(c('.env'), 'env');
  assert.equal(c('app/.env.production'), 'env');
  assert.equal(c('.env.example'), null);
  assert.equal(c('keys/id_rsa'), 'keystore');
  assert.equal(c('keys/id_ed25519.pub'), null);
  assert.equal(c('cert.p12'), 'keystore');
  assert.equal(c('tls/server.pem'), 'pem');
  assert.equal(c('db/app.sqlite'), 'database');
  assert.equal(c('x/data.db'), 'database');
  assert.equal(c('credentials-prod.json'), 'credentials');
  assert.equal(c('GeoLite2-City.mmdb'), 'mmdb');
  assert.equal(c('wrangler.jsonc'), 'wrangler');
  assert.equal(c('a/.DS_Store'), 'junk');
  assert.equal(c('web/node_modules/x/index.js'), 'node_modules');
  assert.equal(c('src/index.js'), null);
});

test('internal-looking documents', () => {
  for (const p of ['plan.md', 'docs/brainstorm.md', 'BUILD-PROMPT.md', 'SESSION-STATE.md', 'QA-REPORT-3.md', 'notes/a.txt', 'drafts/post.md', 'launch-plan.md']) {
    assert.equal(content.isInternalDoc(p), true, p);
  }
  for (const p of ['README.md', 'src/planner.js', 'docs/usage.md', 'node_modules/x/notes/a.md']) {
    assert.equal(content.isInternalDoc(p), false, p);
  }
});

test('content scanner ignores placeholders and generic names', () => {
  const s = content.createContentScanner({});
  const text = [
    'path /Users/yourname/x and /home/runner/work and /Users/Shared/a',
    `mail ${at('someone', 'example.com')} and ${at('git', 'github.com')}:owner/repo.git and icon@2x.png`,
    'ip 192.168.1.1 and 10.0.0.1 and version 10.12.14.16-beta',
    'mac 00:00:00:00:00:00 time 12:30:45:10:20:30',
    'phone 555-123-4567 and 123-456-7890',
    'https://example.vercel.app.evil.test/ is not a vercel address',
  ].join('\n');
  s.scan(Buffer.from(text), { path: 'src/a.txt', inHead: true, date: '' });
  assert.equal(s.acc.homes.size, 0);
  assert.equal(s.acc.emails.size, 0);
  assert.equal(s.acc.ips.size, 0);
  assert.equal(s.acc.macs.size, 0);
  assert.equal(s.acc.phones.size, 0);
  assert.equal(s.acc.hosted.size, 0);
});

test('live-site probe uses HEAD then GET, never anything else, and survives failures', async () => {
  const calls = [];
  const fake = (status) => async (url, init) => { calls.push(init.method); return { status: typeof status === 'function' ? status(init.method) : status, body: null }; };
  assert.equal(await sites.probe('https://x.fly.dev/', { fetchImpl: fake(200) }), 200);
  assert.equal(await sites.probe('https://x.fly.dev/', { fetchImpl: fake((m) => (m === 'HEAD' ? 405 : 204)) }), 204);
  assert.equal(await sites.probe('https://x.fly.dev/', { fetchImpl: async () => { throw new Error('down'); } }), 0);
  assert.deepEqual([...new Set(calls)].sort(), ['GET', 'HEAD']);
  assert.match(sites.statusWords(0), /no answer/);
});

test('hosted services: answering ones are worth a look, dead ones are a tidy-up', async () => {
  const s = content.createContentScanner({});
  s.scan(Buffer.from('a https://alive-app.fly.dev/x b https://gone-app.herokuapp.com/y'), { path: 'src/a.js', inHead: true, date: '' });
  const asked = [];
  const fetchImpl = async (url, init) => { asked.push([init.method, url, init.redirect]); return { status: url.includes('alive') ? 200 : 404, body: null }; };
  const findings = await sites.serviceFindings({ acc: s.acc, network: true, fetchImpl });
  assert.equal(findings.length, 2);
  assert.equal(findings[0].severity, 'look');
  assert.match(findings[0].where[0], /https:\/\/alive-app\.fly\.dev : live \(HTTP 200\)/);
  assert.equal(findings[1].severity, 'tidy');
  for (const [method, url, redirect] of asked) {
    assert.ok(method === 'HEAD' || method === 'GET');
    assert.match(url, /^https:\/\/(alive-app\.fly\.dev|gone-app\.herokuapp\.com)\/$/, 'only the front page of the host is requested');
    assert.equal(redirect, 'manual');
  }
});

test('Python dependency files are read, not run', () => {
  const head = new Map([['requirements.txt', 'a'], ['pyproject.toml', 'b']]);
  const blobs = {
    a: 'requests==2.32.3\nflask>=2\n???broken\n-e .\n',
    b: '[project]\nname = "x"\ndependencies = [\n  "httpx>=0.27",\n  "rich==13.7.1",\n]\n',
  };
  const findings = build.pythonFindings(head, (oid) => Buffer.from(blobs[oid]));
  assert.equal(findings.length, 2);
  assert.match(findings[0].title, /1 line in the Python dependency files could not be understood/);
  assert.deepEqual(findings[1].where, ['flask (requirements.txt:2)', 'httpx (pyproject.toml)']);
});

test('home paths: a path that starts with /home or /Users counts, the tail of a route or URL does not', () => {
  const count = (text) => {
    const s = content.createContentScanner({});
    s.scan(Buffer.from(text), { path: 'src/a.txt', inHead: true, date: '' });
    return s.acc.homes.size;
  };
  for (const yes of ['open /Users/quillon/x', '"/home/brannoc/.ssh"', 'file:///home/corvane/a', 'PATH=/Users/delmora/bin', '(/home/fenwyck)']) {
    assert.equal(count(yes), 1, yes);
  }
  for (const no of ['@app.route("/api/traffic/home/latest")', 'https://example.com/home/page', '/var/home/x', 'docs/Users/guide.md', '../home/index']) {
    assert.equal(count(no), 0, no);
  }
});
