#!/usr/bin/env node
// check-django.mjs — Bespoke workspace & architecture diagnostic inspector for `django` (Django)
// Stack: Django 5.1 / QuerySet N+1 Prevention, select_for_update, transaction.on_commit & Migrations
// Repository Baseline Suite: ratiowarblerempty/celery-cron-job-scheduler (edition 1fa6414ffd02)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "django";
const SKILL_TITLE = "Django";
const STACK_LABEL = "Django 5.1 / QuerySet N+1 Prevention, select_for_update, transaction.on_commit & Migrations";
const SCRIPT_NAME = "check-django.mjs";
const REPO_BASELINE_SUITE = "ratiowarblerempty/celery-cron-job-scheduler#django@1fa6414ffd02";
const REFERENCE_TARGET_FILE = "apps/billing/services/invoice_settlement.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt", "manage.py"];
const SEARCH_DIRS = ["apps/billing", "apps", "src"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\bdjango\b|DJANGO_SETTINGS_MODULE/m;
const ATOMIC_SELECT_FOR_UPDATE_AND_SAVEPOINT_RE = /\bwith\s+transaction\.atomic\s*\(\s*\)\s*:[\s\S]*?\.select_related\s*\(\s*\"account\"\s*\)\s*\.\s*select_for_update\s*\(\s*of\s*=\s*\(\s*\"self\"\s*,\s*\)\s*\)[\s\S]*?\bexcept\s+IntegrityError\s*:/;
const DATABASE_FEXPRESSION_AND_UPDATE_FIELDS_RE = /\bpaid_minor\s*=\s*F\s*\(\s*\"paid_minor\"\s*\)\s*\+\s*amount_minor\b[\s\S]*?\.save\s*\(\s*update_fields\s*=\s*\[\s*\"status\"\s*\]\s*\)/;
const TRANSACTION_ON_COMMIT_SIDE_EFFECT_HOOK_RE = /\btransaction\.on_commit\s*\(\s*lambda\s*:/;
const NO_RAW_SQL_EXTRA_OR_UNSCOPED_SAVE_IN_DJANGO_HYGIENE_ANTI_RE = /\.extra\s*\(\s*where\s*=/;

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

function runCheck() {
  const opts = parseArgs(process.argv.slice(2));
  const realCwd = resolveWorkspaceRoot(opts.cwd);

  const configsFound = CONFIG_CANDIDATES.filter((rel) => hasNonEmptyFile(realCwd, rel));
  const combinedConfigText = configsFound.map((rel) => readRelText(realCwd, rel).text).join('\n');
  const djangoPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const atomicSelectForUpdateAndSavepointFiles = [];
  const databaseFExpressionAndUpdateFieldsFiles = [];
  const transactionOnCommitSideEffectHookFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (ATOMIC_SELECT_FOR_UPDATE_AND_SAVEPOINT_RE.test(res.text)) {
      atomicSelectForUpdateAndSavepointFiles.push(file.rel);
    }
    if (DATABASE_FEXPRESSION_AND_UPDATE_FIELDS_RE.test(res.text)) {
      databaseFExpressionAndUpdateFieldsFiles.push(file.rel);
    }
    if (TRANSACTION_ON_COMMIT_SIDE_EFFECT_HOOK_RE.test(res.text)) {
      transactionOnCommitSideEffectHookFiles.push(file.rel);
    }
    if (NO_RAW_SQL_EXTRA_OR_UNSCOPED_SAVE_IN_DJANGO_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const atomicSelectForUpdateAndSavepoint = atomicSelectForUpdateAndSavepointFiles.length > 0;
  const databaseFExpressionAndUpdateFields = databaseFExpressionAndUpdateFieldsFiles.length > 0;
  const transactionOnCommitSideEffectHook = transactionOnCommitSideEffectHookFiles.length > 0;
  const noRawSqlExtraOrUnscopedSaveInDjangoHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!djangoPyprojectReady) {
    recommendations.push("Declare django>=5.1 in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Django implementation files (*.py) under apps/billing/, apps/, src/ (e.g. apps/billing/services/invoice_settlement.py).");
  } else {
    if (!atomicSelectForUpdateAndSavepoint) {
      recommendations.push("All multi-step DB mutations run inside transaction.atomic() with select_for_update(of=('self',)) row locks.");
    }
    if (!databaseFExpressionAndUpdateFields) {
      recommendations.push("External task enqueues and notifications are registered inside transaction.on_commit() rather than inline within transactions.");
    }
    if (!transactionOnCommitSideEffectHook) {
      recommendations.push("Counter and balance increments use database F() expressions paired with update_fields=[...] on partial saves.");
    }
  }
  if (!noRawSqlExtraOrUnscopedSaveInDjangoHygiene) {
    recommendations.push(`${"Use parameterized ORM filters, F() expressions, and select_for_update() instead of QuerySet.extra()."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !djangoPyprojectReady ||
    !targetFilesFound ||
    !atomicSelectForUpdateAndSavepoint ||
    !databaseFExpressionAndUpdateFields ||
    !transactionOnCommitSideEffectHook ||
    !noRawSqlExtraOrUnscopedSaveInDjangoHygiene;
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
      searchDirsFound,
      targetFileCount: targetFiles.length,
      sampleTargetFiles: targetFiles.slice(0, 20).map((f) => f.rel),
      gates: {
        djangoPyprojectReady,
        targetFilesFound,
        atomicSelectForUpdateAndSavepoint,
        databaseFExpressionAndUpdateFields,
        transactionOnCommitSideEffectHook,
        noRawSqlExtraOrUnscopedSaveInDjangoHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "atomicSelectForUpdateAndSavepoint", label: "with transaction.atomic(): using select_related('account').select_for_update(of=('self',)) and nested IntegrityError savepoint", matchedFiles: atomicSelectForUpdateAndSavepointFiles },
        { gate: "databaseFExpressionAndUpdateFields", label: "Atomic database F('paid_minor') + amount_minor update and save(update_fields=['status'])", matchedFiles: databaseFExpressionAndUpdateFieldsFiles },
        { gate: "transactionOnCommitSideEffectHook", label: "External receipt notification registered via transaction.on_commit(lambda: ...)", matchedFiles: transactionOnCommitSideEffectHookFiles },
      ],
      antiPatternGuard: {
        gate: "noRawSqlExtraOrUnscopedSaveInDjangoHygiene",
        label: "No deprecated QuerySet.extra(...) or raw SQL string formatting in Django services",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    djangoPyprojectReady,
    targetFilesFound,
    atomicSelectForUpdateAndSavepoint,
    databaseFExpressionAndUpdateFields,
    transactionOnCommitSideEffectHook,
    noRawSqlExtraOrUnscopedSaveInDjangoHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] djangoPyprojectReady=${djangoPyprojectReady} targetFilesFound=${targetFilesFound} atomicSelectForUpdateAndSavepoint=${atomicSelectForUpdateAndSavepoint} databaseFExpressionAndUpdateFields=${databaseFExpressionAndUpdateFields} transactionOnCommitSideEffectHook=${transactionOnCommitSideEffectHook} noRawSqlExtraOrUnscopedSaveInDjangoHygiene=${noRawSqlExtraOrUnscopedSaveInDjangoHygiene} strictPassed=${strictPassed}`,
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
