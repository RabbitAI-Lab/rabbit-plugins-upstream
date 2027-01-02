#!/usr/bin/env node
// check-cypress.mjs — Bespoke workspace & architecture diagnostic inspector for `cypress` (Cypress)
// Stack: Cypress / cy.session, cy.intercept Network Aliases, data-cy Selectors & Retryability
// Repository Baseline Suite: componentashwrath/playwright-tdd-debugging-skills (edition 49494f1cd243)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "cypress";
const SKILL_TITLE = "Cypress";
const STACK_LABEL = "Cypress / cy.session, cy.intercept Network Aliases, data-cy Selectors & Retryability";
const SCRIPT_NAME = "check-cypress.mjs";
const REPO_BASELINE_SUITE = "componentashwrath/playwright-tdd-debugging-skills#cypress@49494f1cd243";
const REFERENCE_TARGET_FILE = "cypress/e2e/subscription-upgrade.cy.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["cypress.config.ts", "package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["cypress"];
const SEARCH_DIRS = ["cypress/e2e", "cypress"];
const TARGET_EXTENSIONS = [".cy.ts", ".cy.js", ".ts"];

const CONFIG_MARKER_RE = /"cypress"\s*:|defineConfig/m;
const CY_SESSION_WITH_VALIDATE_CALLBACK_RE = /\bcy\.session\s*\([\s\S]*?\bvalidate\s*\(\s*\)\s*\{\s*cy\.request\s*\(/;
const CY_INTERCEPT_ALIASES_AND_ALIAS_WAIT_RE = /\bcy\.intercept\s*\([\s\S]*?\.as\s*\(\s*\"upgradePlan\"\s*\)[\s\S]*?\bcy\.wait\s*\(\s*\"@upgradePlan\"\s*\)/;
const STABLE_DATA_CY_ATTRIBUTE_SELECTORS_RE = /cy\.get\s*\(\s*'\[data-cy=\"plan-card-scale\"\]'\s*\)\.should\s*\(\s*\"be\.visible\"\s*\)/;
const NO_NUMERIC_CY_WAIT_MILLISECONDS_HYGIENE_ANTI_RE = /\bcy\.wait\s*\(\s*\d+\s*\)/;

function parseArgs(argv) {
  const parsed = minimist(argv, { boolean: ['json', 'strict', 'schema'], string: ['cwd'] });
  const rawCwd = parsed.cwd || (Array.isArray(parsed._) && parsed._[0]) || process.cwd();
  return {
    json: Boolean(parsed.json),
    strict: Boolean(parsed.strict),
    schema: Boolean(parsed.schema),
    cwd: path.resolve(String(rawCwd)),
  };
}

function resolveWorkspaceRoot(inputDir) {
  const realCwd = fs.realpathSync(inputDir);
  if (!fs.statSync(realCwd).isDirectory()) {
    throw new Error(`Workspace path is not a directory: ${inputDir}`);
  }
  return realCwd;
}

function resolveSafePath(realCwd, candidatePath) {
  try {
    const realTarget = fs.realpathSync(candidatePath);
    const rel = path.relative(realCwd, realTarget);
    if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
      return null;
    }
    return realTarget;
  } catch {
    return null;
  }
}

function statFileSafe(realCwd, relPath) {
  const realTarget = resolveSafePath(realCwd, path.join(realCwd, relPath));
  if (!realTarget) return null;
  try {
    const stat = fs.statSync(realTarget);
    return stat.isFile() ? stat : null;
  } catch {
    return null;
  }
}

function hasNonEmptyFile(realCwd, relPath) {
  const stat = statFileSafe(realCwd, relPath);
  return stat !== null && stat.size > 0;
}

function hasDirSafe(realCwd, relPath) {
  const realTarget = resolveSafePath(realCwd, path.join(realCwd, relPath));
  if (!realTarget) return false;
  try {
    return fs.statSync(realTarget).isDirectory();
  } catch {
    return false;
  }
}

function readFileBounded(realCwd, targetPath) {
  const realTarget = resolveSafePath(realCwd, targetPath);
  if (!realTarget) {
    return { exists: false, text: '', truncated: false, error: null };
  }
  let fd = null;
  try {
    fd = fs.openSync(realTarget, 'r');
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      return { exists: false, text: '', truncated: false, error: null };
    }
    const bytesToRead = Math.min(stat.size, MAX_READ_BYTES);
    const buffer = Buffer.alloc(bytesToRead);
    let offset = 0;
    while (offset < bytesToRead) {
      const n = fs.readSync(fd, buffer, offset, bytesToRead - offset, offset);
      if (n <= 0) break;
      offset += n;
    }
    return {
      exists: true,
      text: buffer.subarray(0, offset).toString('utf-8').replace(/^\uFEFF/, ''),
      truncated: stat.size > MAX_READ_BYTES,
      error: null,
    };
  } catch (err) {
    return {
      exists: true,
      text: '',
      truncated: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore close errors
      }
    }
  }
}

function readRelText(realCwd, relPath) {
  return readFileBounded(realCwd, path.join(realCwd, relPath));
}

function collectFilesBounded(realCwd, startRelDir, matcher, maxDepth = 4, maxFiles = 200) {
  const results = [];
  const startReal = resolveSafePath(realCwd, path.join(realCwd, startRelDir));
  if (!startReal) return results;
  const visitedDirs = new Set();

  function walk(dirReal, depth) {
    if (depth > maxDepth || results.length >= maxFiles || visitedDirs.has(dirReal)) return;
    visitedDirs.add(dirReal);
    let entries;
    try {
      entries = fs.readdirSync(dirReal, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      const full = path.join(dirReal, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        const nextReal = resolveSafePath(realCwd, full);
        if (nextReal) walk(nextReal, depth + 1);
      } else if (entry.isFile() || entry.isSymbolicLink()) {
        const fileReal = resolveSafePath(realCwd, full);
        if (!fileReal) continue;
        try {
          if (!fs.statSync(fileReal).isFile()) continue;
        } catch {
          continue;
        }
        const rel = path.relative(realCwd, fileReal).split(path.sep).join('/');
        if (matcher(rel, entry.name)) {
          results.push({ rel, full: fileReal });
        }
      }
    }
  }

  walk(startReal, 0);
  return results;
}

function emitHuman(summaryLine, recommendations) {
  process.stdout.write(`${summaryLine}\n`);
  for (const rec of recommendations) {
    process.stdout.write(`  - ${rec}\n`);
  }
}

function stripJsonComments(raw) {
  let noComments = '';
  let inString = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inString) {
      noComments += ch;
      if (ch === '\\' && i + 1 < raw.length) {
        noComments += raw[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      noComments += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < raw.length && raw[i] !== '\n') i += 1;
      noComments += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) i += 1;
      i += 1;
      noComments += ' ';
      continue;
    }
    noComments += ch;
  }

  let out = '';
  inString = false;
  for (let i = 0; i < noComments.length; i += 1) {
    const ch = noComments[i];
    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < noComments.length) {
        out += noComments[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < noComments.length && /\s/.test(noComments[j])) j += 1;
      if (noComments[j] === '}' || noComments[j] === ']') {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function readJsoncSafe(realCwd, relPath) {
  const res = readRelText(realCwd, relPath);
  if (!res.exists || res.error) {
    return { exists: res.exists, data: null, error: res.error };
  }
  try {
    return { exists: true, data: JSON.parse(stripJsonComments(res.text)), error: null };
  } catch (err) {
    return { exists: true, data: null, error: err instanceof Error ? err.message : String(err) };
  }
}

function runCheck() {
  const opts = parseArgs(process.argv.slice(2));
  const realCwd = resolveWorkspaceRoot(opts.cwd);

  const configsFound = CONFIG_CANDIDATES.filter((rel) => hasNonEmptyFile(realCwd, rel));
  const combinedConfigText = configsFound.map((rel) => readRelText(realCwd, rel).text).join('\n');
  const detectedPackages = {};
  for (const rel of configsFound) {
    if (!rel.endsWith('.json') && !rel.endsWith('.jsonc')) continue;
    const parsed = readJsoncSafe(realCwd, rel);
    if (parsed.exists && !parsed.error && parsed.data && typeof parsed.data === 'object') {
      const deps = {
        ...(parsed.data.dependencies || {}),
        ...(parsed.data.devDependencies || {}),
        ...(parsed.data.peerDependencies || {}),
      };
      for (const pkgName of EXPECTED_PACKAGES) {
        if (typeof deps[pkgName] === 'string') {
          detectedPackages[pkgName] = deps[pkgName];
        }
      }
    }
  }
  const cypressConfigAndPkgReady =
    configsFound.length > 0 &&
    (Object.keys(detectedPackages).length > 0 || CONFIG_MARKER_RE.test(combinedConfigText));

  const searchDirsFound = SEARCH_DIRS.filter((dir) => hasDirSafe(realCwd, dir));
  const targetFilesMap = new Map();

  if (hasNonEmptyFile(realCwd, REFERENCE_TARGET_FILE)) {
    const refReal = resolveSafePath(realCwd, path.join(realCwd, REFERENCE_TARGET_FILE));
    if (refReal) {
      targetFilesMap.set(REFERENCE_TARGET_FILE, refReal);
    }
  }

  for (const dir of searchDirsFound) {
    const found = collectFilesBounded(
      realCwd,
      dir,
      (_rel, name) => {
        const lower = name.toLowerCase();
        return TARGET_EXTENSIONS.some((ext) => lower.endsWith(ext));
      },
      4,
      200,
    );
    for (const item of found) {
      targetFilesMap.set(item.rel, item.full);
    }
  }

  const targetFiles = Array.from(targetFilesMap.entries()).map(([rel, full]) => ({ rel, full }));
  const targetFilesFound = targetFiles.length > 0;

  const cySessionWithValidateCallbackFiles = [];
  const cyInterceptAliasesAndAliasWaitFiles = [];
  const stableDataCyAttributeSelectorsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CY_SESSION_WITH_VALIDATE_CALLBACK_RE.test(res.text)) {
      cySessionWithValidateCallbackFiles.push(file.rel);
    }
    if (CY_INTERCEPT_ALIASES_AND_ALIAS_WAIT_RE.test(res.text)) {
      cyInterceptAliasesAndAliasWaitFiles.push(file.rel);
    }
    if (STABLE_DATA_CY_ATTRIBUTE_SELECTORS_RE.test(res.text)) {
      stableDataCyAttributeSelectorsFiles.push(file.rel);
    }
    if (NO_NUMERIC_CY_WAIT_MILLISECONDS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const cySessionWithValidateCallback = cySessionWithValidateCallbackFiles.length > 0;
  const cyInterceptAliasesAndAliasWait = cyInterceptAliasesAndAliasWaitFiles.length > 0;
  const stableDataCyAttributeSelectors = stableDataCyAttributeSelectorsFiles.length > 0;
  const noNumericCyWaitMillisecondsHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!cypressConfigAndPkgReady) {
    recommendations.push("Declare cypress in package.json and configure cypress.config.ts.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Cypress implementation files (*.cy.ts, *.cy.js, *.ts) under cypress/e2e/, cypress/ (e.g. cypress/e2e/subscription-upgrade.cy.ts).");
  } else {
    if (!cySessionWithValidateCallback) {
      recommendations.push("Zero numeric cy.wait(<ms>) calls exist anywhere in cypress/e2e; all async flows synchronize on @alias network intercepts or DOM assertions.");
    }
    if (!cyInterceptAliasesAndAliasWait) {
      recommendations.push("Authentication flows use cy.session() with an explicit validate() guard and programmatic session seeding.");
    }
    if (!stableDataCyAttributeSelectors) {
      recommendations.push("All interactive test targets carry stable data-cy attributes decoupled from styling classes.");
    }
  }
  if (!noNumericCyWaitMillisecondsHygiene) {
    recommendations.push(`${"Never pass numeric milliseconds to cy.wait(ms); always wait on named @alias network intercepts or retryable DOM assertions."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !cypressConfigAndPkgReady ||
    !targetFilesFound ||
    !cySessionWithValidateCallback ||
    !cyInterceptAliasesAndAliasWait ||
    !stableDataCyAttributeSelectors ||
    !noNumericCyWaitMillisecondsHygiene;
  const strictPassed = !strictFail;

  if (opts.strict && strictFail) {
    process.exitCode = 1;
  }

  if (opts.schema) {
    const schemaReport = {
      skill: SKILL_SLUG,
      title: SKILL_TITLE,
      stack: STACK_LABEL,
      script: SCRIPT_NAME,
      baselineSuite: REPO_BASELINE_SUITE,
      referenceTargetFile: REFERENCE_TARGET_FILE,
      configsFound,
      detectedPackages,
      searchDirsFound,
      targetFileCount: targetFiles.length,
      sampleTargetFiles: targetFiles.slice(0, 20).map((f) => f.rel),
      gates: {
        cypressConfigAndPkgReady,
        targetFilesFound,
        cySessionWithValidateCallback,
        cyInterceptAliasesAndAliasWait,
        stableDataCyAttributeSelectors,
        noNumericCyWaitMillisecondsHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "cySessionWithValidateCallback", label: "cy.session('workspace-admin', setup, { validate() { ... } }) programmatic auth caching", matchedFiles: cySessionWithValidateCallbackFiles },
        { gate: "cyInterceptAliasesAndAliasWait", label: "cy.intercept(...).as('listPlans') / .as('upgradePlan') and deterministic cy.wait('@upgradePlan')", matchedFiles: cyInterceptAliasesAndAliasWaitFiles },
        { gate: "stableDataCyAttributeSelectors", label: "Resilient [data-cy=\"...\"] attribute selectors paired with .should('be.visible') assertions", matchedFiles: stableDataCyAttributeSelectorsFiles },
      ],
      antiPatternGuard: {
        gate: "noNumericCyWaitMillisecondsHygiene",
        label: "Zero numeric cy.wait(1000) sleep calls in Cypress specs",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    cypressConfigAndPkgReady,
    targetFilesFound,
    cySessionWithValidateCallback,
    cyInterceptAliasesAndAliasWait,
    stableDataCyAttributeSelectors,
    noNumericCyWaitMillisecondsHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] cypressConfigAndPkgReady=${cypressConfigAndPkgReady} targetFilesFound=${targetFilesFound} cySessionWithValidateCallback=${cySessionWithValidateCallback} cyInterceptAliasesAndAliasWait=${cyInterceptAliasesAndAliasWait} stableDataCyAttributeSelectors=${stableDataCyAttributeSelectors} noNumericCyWaitMillisecondsHygiene=${noNumericCyWaitMillisecondsHygiene} strictPassed=${strictPassed}`,
      recommendations,
    );
  }
}

try {
  runCheck();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`${SCRIPT_NAME} error: ${message}\n`);
  process.exitCode = 1;
}
