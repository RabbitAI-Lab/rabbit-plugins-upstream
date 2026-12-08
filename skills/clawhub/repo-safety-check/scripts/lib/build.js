'use strict';
// "Does it work for someone else?" Without --deep nothing is installed or run: the project files are only read.
// With --deep, dependencies are installed with install scripts switched off, and (unless --no-build) the
// project's own build and test commands are run inside the temporary copy.

const fs = require('node:fs');
const path = require('node:path');
const { runGroup, safeText, plural, capList } = require('./util');
const { exportHead } = require('./git');

function readJson(buf) {
  try { return JSON.parse(buf.toString('utf8')); } catch { return undefined; }
}

function npmEnv(scratch) {
  const home = path.join(scratch, 'home');
  const tmp = path.join(scratch, 'tmp');
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(tmp, { recursive: true });
  // A small, clean environment: the repository's scripts do not get your tokens or your npm login.
  return {
    PATH: process.env.PATH || '',
    HOME: home,
    USERPROFILE: home,
    TMPDIR: tmp,
    TEMP: tmp,
    TMP: tmp,
    LANG: 'C',
    CI: 'true',
    npm_config_cache: path.join(scratch, 'npm-cache'),
    npm_config_update_notifier: 'false',
    npm_config_fund: 'false',
    npm_config_audit: 'false',
    npm_config_progress: 'false',
    npm_config_yes: 'true',
    ...(process.env.HTTPS_PROXY ? { HTTPS_PROXY: process.env.HTTPS_PROXY } : {}),
    ...(process.env.https_proxy ? { https_proxy: process.env.https_proxy } : {}),
  };
}

function pythonFindings(head, readBlob) {
  const findings = [];
  const unpinned = [];
  const problems = [];
  for (const [p, oid] of head) {
    if (!/^(requirements[^/]*\.txt|requirements\/[^/]+\.txt)$/i.test(p)) continue;
    const buf = readBlob(oid);
    if (!buf) continue;
    const lines = buf.toString('utf8').replace(/\\\r?\n/g, ' ').split(/\r?\n/);
    lines.forEach((raw, i) => {
      const line = raw.replace(/(^|\s)#.*$/, '').trim();
      if (!line || line.startsWith('-')) return;
      const m = /^([A-Za-z0-9][A-Za-z0-9._-]*)(\[[^\]]*\])?\s*(.*)$/.exec(line);
      if (!m) { problems.push(`${safeText(p, 80)}:${i + 1}`); return; }
      const rest = m[3];
      if (/^(===?\s*[\w.!+*-]+|@\s*\S+)/.test(rest)) return; // pinned, or a direct address
      unpinned.push(`${m[1].slice(0, 40)} (${safeText(p, 80)}:${i + 1})`);
    });
  }
  const pyproject = head.get('pyproject.toml');
  if (pyproject) {
    const buf = readBlob(pyproject);
    const text = buf ? buf.toString('utf8') : '';
    const badHeader = text.split(/\r?\n/).findIndex((l) => /^\s*\[/.test(l) && !/^\s*\[\[?[A-Za-z0-9_."' -]+\]\]?\s*(#.*)?$/.test(l));
    const open = (text.match(/"""/g) || []).length % 2 === 1;
    if (badHeader >= 0 || open) problems.push(`pyproject.toml${badHeader >= 0 ? ':' + (badHeader + 1) : ''}`);
    const deps = /^\s*dependencies\s*=\s*\[([\s\S]*?)\]/m.exec(text);
    if (deps) {
      for (const m of deps[1].matchAll(/["']([A-Za-z0-9][A-Za-z0-9._-]*)(\[[^\]]*\])?\s*([^"']*)["']/g)) {
        if (!/^(===?|@)/.test(m[3].trim())) unpinned.push(`${m[1].slice(0, 40)} (pyproject.toml)`);
      }
    }
  }
  if (problems.length) findings.push({
    check: 'works', severity: 'look',
    title: `${plural(problems.length, 'line')} in the Python dependency files could not be understood; "pip install" may fail for other people.`,
    where: capList(problems, 6),
    fix: 'Open the file at that line and fix the entry (one package per line, for example: requests==2.32.3).',
  });
  if (unpinned.length) findings.push({
    check: 'works', severity: 'tidy',
    title: `${plural(unpinned.length, 'Python package')} ${unpinned.length === 1 ? 'has' : 'have'} no exact version; that is normal for a library, but for an app it means other people may get different, possibly broken, versions.`,
    where: capList(unpinned, 8),
    fix: 'For an app: pip freeze > requirements.txt (or use a lock file from uv or poetry). For a library: nothing to do.',
  });
  return findings;
}

function nodeStaticFindings(head, readBlob) {
  const findings = [];
  const oid = head.get('package.json');
  if (!oid) return { findings, pkg: null };
  const pkg = readJson(readBlob(oid) || Buffer.from(''));
  if (pkg === undefined || pkg === null || typeof pkg !== 'object') {
    findings.push({
      check: 'works', severity: 'look',
      title: 'package.json is not valid JSON, so nobody can install this project.',
      where: ['package.json'],
      fix: 'Fix the syntax (a stray comma is the usual cause); check with: node -e "require(\'./package.json\')"',
    });
    return { findings, pkg: null };
  }
  const hasDeps = ['dependencies', 'devDependencies'].some((k) => pkg[k] && typeof pkg[k] === 'object' && Object.keys(pkg[k]).length);
  const hasLock = ['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb'].some((f) => head.has(f));
  if (hasDeps && !hasLock) findings.push({
    check: 'works', severity: 'tidy',
    title: 'There is no lock file, so other people may get different package versions than you have and the project may not work for them.',
    where: ['package.json'],
    fix: 'npm install && git add package-lock.json && git commit -m "Add lock file"',
  });
  return { findings, pkg };
}

async function nodeDeepFindings({ gitDir, scratch, head, pkg, runBuild, warn }) {
  const findings = [];
  const notes = [];
  const work = path.join(scratch, 'work');
  const out = exportHead(gitDir, work);
  if (!out.ok) { notes.push('Could not write out the files for the install check.'); return { findings, notes }; }
  const env = npmEnv(scratch);
  const base = ['--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error'];
  const hasNpmLock = head.has('package-lock.json') || head.has('npm-shrinkwrap.json');
  let installed = false;
  if (hasNpmLock) {
    const ci = await runGroup('npm', ['ci', ...base], { cwd: work, env, timeout: 420000 });
    if (ci.missing) { notes.push('npm is not installed, so the install check was skipped.'); return { findings, notes }; }
    installed = ci.ok;
    if (!ci.ok) {
      const inst = await runGroup('npm', ['install', ...base], { cwd: work, env, timeout: 420000 });
      installed = inst.ok;
      if (inst.ok) findings.push({
        check: 'works', severity: 'look',
        title: 'The lock file is out of date: a clean install ("npm ci") fails, though "npm install" works; other people and CI will hit this.',
        where: ['package-lock.json'],
        fix: 'npm install && git add package-lock.json && git commit -m "Update lock file"',
      });
    }
  } else {
    const inst = await runGroup('npm', ['install', ...base], { cwd: work, env, timeout: 420000 });
    if (inst.missing) { notes.push('npm is not installed, so the install check was skipped.'); return { findings, notes }; }
    installed = inst.ok;
  }
  if (!installed) {
    findings.push({
      check: 'works', severity: 'look',
      title: 'The dependencies do not install from a fresh copy, so the project does not work for anyone who downloads it.',
      where: ['package.json'],
      fix: 'In a fresh clone run "npm install" and fix what it reports (a private package, a missing version, or a wrong Node version are the usual causes).',
    });
    return { findings, notes };
  }
  notes.push('Dependencies install from a fresh copy (install scripts were not run).');

  const audit = await runGroup('npm', ['audit', '--json', '--ignore-scripts'], { cwd: work, env: { ...env, npm_config_audit: 'true' }, timeout: 120000, capture: true });
  let vul = null;
  try { vul = JSON.parse(audit.stdout).metadata.vulnerabilities; } catch { vul = null; }
  if (!vul || typeof vul !== 'object') notes.push('npm audit could not be run (it needs the npm registry).');
  else {
    const n = (k) => Number(vul[k]) || 0;
    const total = n('total') || n('low') + n('moderate') + n('high') + n('critical');
    if (total) findings.push({
      check: 'works', severity: n('critical') + n('high') ? 'look' : 'tidy',
      title: `npm audit reports ${plural(total, 'package')} with known security problems (${n('critical')} critical, ${n('high')} high, ${n('moderate')} moderate, ${n('low')} low).`,
      where: ['package-lock.json'],
      fix: 'npm audit fix   (then run your tests, commit and push)',
    });
    else notes.push('npm audit: no known security problems.');
  }

  if (!runBuild) return { findings, notes };
  const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  const wanted = [];
  if (typeof scripts.build === 'string') wanted.push(['build', ['run', 'build']]);
  if (typeof scripts.test === 'string' && !/no test specified/i.test(scripts.test)) wanted.push(['test', ['test']]);
  if (wanted.length) warn('Warning: --deep runs this repository\'s own build and test commands (its code) inside the temporary copy. Use --no-build to skip that.');
  for (const [label, args] of wanted) {
    const r = await runGroup('npm', args, { cwd: work, env, timeout: 420000 });
    if (r.ok) notes.push(`"npm ${args.join(' ')}" passes on a fresh copy.`);
    else findings.push({
      check: 'works', severity: 'look',
      title: `"npm ${args.join(' ')}" ${r.timedOut ? 'did not finish in 7 minutes' : 'fails'} on a fresh copy, so the ${label} is broken for other people (or needs something only your machine has).`,
      where: [`package.json, script "${label}"`],
      fix: `In a fresh clone: npm ci && npm ${args.join(' ')}   and fix what it reports. If it needs a key or a local file, say so in the README.`,
    });
  }
  if (!wanted.length) notes.push('No build or test script to run.');
  return { findings, notes };
}

async function worksFindings({ gitDir, scratch, head, readBlob, deep, noBuild, warn }) {
  const findings = [];
  const notes = [];
  const node = nodeStaticFindings(head, readBlob);
  findings.push(...node.findings);
  findings.push(...pythonFindings(head, readBlob));
  if (deep && node.pkg) {
    const r = await nodeDeepFindings({ gitDir, scratch, head, pkg: node.pkg, runBuild: !noBuild, warn });
    findings.push(...r.findings);
    notes.push(...r.notes);
  }
  return { findings, notes };
}

module.exports = { worksFindings, pythonFindings, nodeStaticFindings };
