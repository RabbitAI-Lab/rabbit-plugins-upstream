#!/usr/bin/env node
// check-stripe-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `stripe-kit` (Stripe Kit)
// Stack: TypeScript / Stripe SDK, Raw-Body Webhook Signature Verification & Idempotent Sync
// Repository Baseline Suite: CircumferenceSpark/stripe-supabase-saas-starter (edition b0c525257554)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "stripe-kit";
const SKILL_TITLE = "Stripe Kit";
const STACK_LABEL = "TypeScript / Stripe SDK, Raw-Body Webhook Signature Verification & Idempotent Sync";
const SCRIPT_NAME = "check-stripe-kit.mjs";
const REPO_BASELINE_SUITE = "CircumferenceSpark/stripe-supabase-saas-starter#stripe-kit@b0c525257554";
const REFERENCE_TARGET_FILE = "src/billing/stripeWebhookProcessor.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["stripe"];
const SEARCH_DIRS = ["src/billing", "src/payments", "src"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"stripe"\s*:/m;
const RAW_BUFFER_CONSTRUCT_EVENT_AND_TRY_CLAIM_EVENT_RE = /\bstripe\.webhooks\.constructEvent\s*\(\s*rawBody\s*,\s*signature\s*,\s*webhookSecret\s*\)[\s\S]*?\bledger\.tryClaimEvent\s*\(\s*event\.id\s*\)/;
const AUTHORITATIVE_SUBSCRIPTION_RETRIEVE_SYNC_RE = /\bstripe\.subscriptions\.retrieve\s*\(\s*subEventObj\.id\s*\)[\s\S]*?\bledger\.syncSubscriptionEntitlement\b/;
const DETERMINISTIC_CHECKOUT_IDEMPOTENCY_KEY_RE = /\bstripe\.checkout\.sessions\.create\b[\s\S]*?\bidempotencyKey\s*:\s*`checkout:\$\{tenantId\}:\$\{orderId\}`/;
const NO_PARSED_OBJECT_CONSTRUCT_EVENT_IN_STRIPE_KIT_HYGIENE_ANTI_RE = /constructEvent\s*\(\s*JSON\.stringify\s*\(/;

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
  const stripeKitPackageReady =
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

  const rawBufferConstructEventAndTryClaimEventFiles = [];
  const authoritativeSubscriptionRetrieveSyncFiles = [];
  const deterministicCheckoutIdempotencyKeyFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (RAW_BUFFER_CONSTRUCT_EVENT_AND_TRY_CLAIM_EVENT_RE.test(res.text)) {
      rawBufferConstructEventAndTryClaimEventFiles.push(file.rel);
    }
    if (AUTHORITATIVE_SUBSCRIPTION_RETRIEVE_SYNC_RE.test(res.text)) {
      authoritativeSubscriptionRetrieveSyncFiles.push(file.rel);
    }
    if (DETERMINISTIC_CHECKOUT_IDEMPOTENCY_KEY_RE.test(res.text)) {
      deterministicCheckoutIdempotencyKeyFiles.push(file.rel);
    }
    if (NO_PARSED_OBJECT_CONSTRUCT_EVENT_IN_STRIPE_KIT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const rawBufferConstructEventAndTryClaimEvent = rawBufferConstructEventAndTryClaimEventFiles.length > 0;
  const authoritativeSubscriptionRetrieveSync = authoritativeSubscriptionRetrieveSyncFiles.length > 0;
  const deterministicCheckoutIdempotencyKey = deterministicCheckoutIdempotencyKeyFiles.length > 0;
  const noParsedObjectConstructEventInStripeKitHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!stripeKitPackageReady) {
    recommendations.push("Declare stripe in package.json with strict TypeScript configuration.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Stripe Kit implementation files (*.ts, *.js, *.mjs) under src/billing/, src/payments/, src/ (e.g. src/billing/stripeWebhookProcessor.ts).");
  } else {
    if (!rawBufferConstructEventAndTryClaimEvent) {
      recommendations.push("Webhook endpoint passes raw unparsed Buffer bytes directly into stripe.webhooks.constructEvent with stripe-signature verification.");
    }
    if (!authoritativeSubscriptionRetrieveSync) {
      recommendations.push("Every Stripe event.id claims a unique durable ledger key before mutating entitlements and re-fetches authoritative subscription state.");
    }
    if (!deterministicCheckoutIdempotencyKey) {
      recommendations.push("All mutating outbound Stripe API calls pass deterministic idempotencyKey options and read secrets solely from server env.");
    }
  }
  if (!noParsedObjectConstructEventInStripeKitHygiene) {
    recommendations.push(`${"Pass raw unparsed Buffer bytes to stripe.webhooks.constructEvent and always attach deterministic idempotencyKey options on writes."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !stripeKitPackageReady ||
    !targetFilesFound ||
    !rawBufferConstructEventAndTryClaimEvent ||
    !authoritativeSubscriptionRetrieveSync ||
    !deterministicCheckoutIdempotencyKey ||
    !noParsedObjectConstructEventInStripeKitHygiene;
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
        stripeKitPackageReady,
        targetFilesFound,
        rawBufferConstructEventAndTryClaimEvent,
        authoritativeSubscriptionRetrieveSync,
        deterministicCheckoutIdempotencyKey,
        noParsedObjectConstructEventInStripeKitHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "rawBufferConstructEventAndTryClaimEvent", label: "stripe.webhooks.constructEvent(rawBody, signature, webhookSecret) over raw Buffer followed by ledger.tryClaimEvent(event.id)", matchedFiles: rawBufferConstructEventAndTryClaimEventFiles },
        { gate: "authoritativeSubscriptionRetrieveSync", label: "Authoritative stripe.subscriptions.retrieve(subEventObj.id) before ledger.syncSubscriptionEntitlement", matchedFiles: authoritativeSubscriptionRetrieveSyncFiles },
        { gate: "deterministicCheckoutIdempotencyKey", label: "stripe.checkout.sessions.create passing deterministic { idempotencyKey: checkout:${tenantId}:${orderId} }", matchedFiles: deterministicCheckoutIdempotencyKeyFiles },
      ],
      antiPatternGuard: {
        gate: "noParsedObjectConstructEventInStripeKitHygiene",
        label: "No constructEvent(req.body, ...) over pre-parsed JSON objects",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    stripeKitPackageReady,
    targetFilesFound,
    rawBufferConstructEventAndTryClaimEvent,
    authoritativeSubscriptionRetrieveSync,
    deterministicCheckoutIdempotencyKey,
    noParsedObjectConstructEventInStripeKitHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] stripeKitPackageReady=${stripeKitPackageReady} targetFilesFound=${targetFilesFound} rawBufferConstructEventAndTryClaimEvent=${rawBufferConstructEventAndTryClaimEvent} authoritativeSubscriptionRetrieveSync=${authoritativeSubscriptionRetrieveSync} deterministicCheckoutIdempotencyKey=${deterministicCheckoutIdempotencyKey} noParsedObjectConstructEventInStripeKitHygiene=${noParsedObjectConstructEventInStripeKitHygiene} strictPassed=${strictPassed}`,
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
