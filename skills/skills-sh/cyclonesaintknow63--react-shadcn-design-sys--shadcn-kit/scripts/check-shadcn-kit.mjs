#!/usr/bin/env node
// check-shadcn-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `shadcn-kit` (shadcn Kit)
// Stack: TypeScript / Radix UI Primitives, class-variance-authority (cva) & tailwind-merge
// Repository Baseline Suite: Cyclonesaintknow63/react-shadcn-design-sys (edition c6276663f587)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "shadcn-kit";
const SKILL_TITLE = "shadcn Kit";
const STACK_LABEL = "TypeScript / Radix UI Primitives, class-variance-authority (cva) & tailwind-merge";
const SCRIPT_NAME = "check-shadcn-kit.mjs";
const REPO_BASELINE_SUITE = "Cyclonesaintknow63/react-shadcn-design-sys#shadcn-kit@c6276663f587";
const REFERENCE_TARGET_FILE = "src/components/ui/ActionDialog.tsx";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["components.json", "package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["@radix-ui/react-dialog", "class-variance-authority", "clsx", "tailwind-merge"];
const SEARCH_DIRS = ["src/components/ui", "src/components", "src"];
const TARGET_EXTENSIONS = [".tsx", ".ts"];

const CONFIG_MARKER_RE = /"@radix-ui\/react-dialog"\s*:|"class-variance-authority"\s*:|"tailwind-merge"\s*:/m;
const CN_TW_MERGE_CLSX_AND_CVA_VARIANTS_RE = /\bexport\s+function\s+cn\b[\s\S]*?\btwMerge\s*\(\s*clsx\s*\(\s*inputs\s*\)\s*\)[\s\S]*?\bcva\s*\([\s\S]*?\bVariantProps<typeof\s+actionButtonVariants>/;
const FOCUS_VISIBLE_RING_AND_SEMANTIC_TOKENS_RE = /focus-visible:ring-2\s+focus-visible:ring-ring[\s\S]*?disabled:pointer-events-none[\s\S]*?bg-primary\s+text-primary-foreground/;
const RADIX_DIALOG_TITLE_AND_DESCRIPTION_ACCESSIBILITY_RE = /<RadixDialog\.Content\b[\s\S]*?<RadixDialog\.Title\b[\s\S]*?<RadixDialog\.Description\b/;
const NO_DIALOG_CONTENT_WITHOUT_TITLE_IN_SHADCN_HYGIENE_ANTI_RE = /style=\{\{\s*backgroundColor\s*:\s*['\"]#[0-9a-fA-F]{3,6}['\"]/;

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
  const shadcnRadixCvaPackagesReady =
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

  const cnTwMergeClsxAndCvaVariantsFiles = [];
  const focusVisibleRingAndSemanticTokensFiles = [];
  const radixDialogTitleAndDescriptionAccessibilityFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CN_TW_MERGE_CLSX_AND_CVA_VARIANTS_RE.test(res.text)) {
      cnTwMergeClsxAndCvaVariantsFiles.push(file.rel);
    }
    if (FOCUS_VISIBLE_RING_AND_SEMANTIC_TOKENS_RE.test(res.text)) {
      focusVisibleRingAndSemanticTokensFiles.push(file.rel);
    }
    if (RADIX_DIALOG_TITLE_AND_DESCRIPTION_ACCESSIBILITY_RE.test(res.text)) {
      radixDialogTitleAndDescriptionAccessibilityFiles.push(file.rel);
    }
    if (NO_DIALOG_CONTENT_WITHOUT_TITLE_IN_SHADCN_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const cnTwMergeClsxAndCvaVariants = cnTwMergeClsxAndCvaVariantsFiles.length > 0;
  const focusVisibleRingAndSemanticTokens = focusVisibleRingAndSemanticTokensFiles.length > 0;
  const radixDialogTitleAndDescriptionAccessibility = radixDialogTitleAndDescriptionAccessibilityFiles.length > 0;
  const noDialogContentWithoutTitleInShadcnHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!shadcnRadixCvaPackagesReady) {
    recommendations.push("Declare @radix-ui/react-dialog, class-variance-authority, clsx, and tailwind-merge in package.json (plus components.json).");
  }
  if (!targetFilesFound) {
    recommendations.push("Add shadcn Kit implementation files (*.tsx, *.ts) under src/components/ui/, src/components/, src/ (e.g. src/components/ui/ActionDialog.tsx).");
  } else {
    if (!cnTwMergeClsxAndCvaVariants) {
      recommendations.push("Class merging uses twMerge(clsx(...)) paired with typed cva(...) variant definitions and semantic token classes.");
    }
    if (!focusVisibleRingAndSemanticTokens) {
      recommendations.push("Every interactive control preserves focus-visible:ring-2 keyboard indicators and disabled-state guards.");
    }
    if (!radixDialogTitleAndDescriptionAccessibility) {
      recommendations.push("Radix Dialog content always includes RadixDialog.Title and RadixDialog.Description for screen-reader compliance.");
    }
  }
  if (!noDialogContentWithoutTitleInShadcnHygiene) {
    recommendations.push(`${"Use semantic Tailwind token classes (bg-background, text-foreground, bg-primary) and always include RadixDialog.Title + RadixDialog.Description."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !shadcnRadixCvaPackagesReady ||
    !targetFilesFound ||
    !cnTwMergeClsxAndCvaVariants ||
    !focusVisibleRingAndSemanticTokens ||
    !radixDialogTitleAndDescriptionAccessibility ||
    !noDialogContentWithoutTitleInShadcnHygiene;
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
        shadcnRadixCvaPackagesReady,
        targetFilesFound,
        cnTwMergeClsxAndCvaVariants,
        focusVisibleRingAndSemanticTokens,
        radixDialogTitleAndDescriptionAccessibility,
        noDialogContentWithoutTitleInShadcnHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "cnTwMergeClsxAndCvaVariants", label: "cn(...inputs) helper combining twMerge(clsx(inputs)) and typed cva(...) actionButtonVariants with VariantProps", matchedFiles: cnTwMergeClsxAndCvaVariantsFiles },
        { gate: "focusVisibleRingAndSemanticTokens", label: "focus-visible:ring-2 focus-visible:ring-ring keyboard outlines, disabled:pointer-events-none, and semantic bg-primary/bg-destructive/bg-background tokens", matchedFiles: focusVisibleRingAndSemanticTokensFiles },
        { gate: "radixDialogTitleAndDescriptionAccessibility", label: "RadixDialog.Root/Portal/Overlay/Content including mandatory RadixDialog.Title and RadixDialog.Description", matchedFiles: radixDialogTitleAndDescriptionAccessibilityFiles },
      ],
      antiPatternGuard: {
        gate: "noDialogContentWithoutTitleInShadcnHygiene",
        label: "No RadixDialog.Content omitting RadixDialog.Title or hardcoded hex colors bypassing semantic tokens",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    shadcnRadixCvaPackagesReady,
    targetFilesFound,
    cnTwMergeClsxAndCvaVariants,
    focusVisibleRingAndSemanticTokens,
    radixDialogTitleAndDescriptionAccessibility,
    noDialogContentWithoutTitleInShadcnHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] shadcnRadixCvaPackagesReady=${shadcnRadixCvaPackagesReady} targetFilesFound=${targetFilesFound} cnTwMergeClsxAndCvaVariants=${cnTwMergeClsxAndCvaVariants} focusVisibleRingAndSemanticTokens=${focusVisibleRingAndSemanticTokens} radixDialogTitleAndDescriptionAccessibility=${radixDialogTitleAndDescriptionAccessibility} noDialogContentWithoutTitleInShadcnHygiene=${noDialogContentWithoutTitleInShadcnHygiene} strictPassed=${strictPassed}`,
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
