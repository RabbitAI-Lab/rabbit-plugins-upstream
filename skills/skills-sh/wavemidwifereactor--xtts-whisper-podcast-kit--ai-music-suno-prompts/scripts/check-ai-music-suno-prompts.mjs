#!/usr/bin/env node
// check-ai-music-suno-prompts.mjs — Bespoke workspace & architecture diagnostic inspector for `ai-music-suno-prompts` (AI Music Suno Prompts)
// Stack: TypeScript / Suno Metatag Arrangement Compiler, 200-Char Style Budget & Meter Linter
// Repository Baseline Suite: WaveMidwifeReactor/xtts-whisper-podcast-kit (edition e26a19c7511b)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "ai-music-suno-prompts";
const SKILL_TITLE = "AI Music Suno Prompts";
const STACK_LABEL = "TypeScript / Suno Metatag Arrangement Compiler, 200-Char Style Budget & Meter Linter";
const SCRIPT_NAME = "check-ai-music-suno-prompts.mjs";
const REPO_BASELINE_SUITE = "WaveMidwifeReactor/xtts-whisper-podcast-kit#ai-music-suno-prompts@e26a19c7511b";
const REFERENCE_TARGET_FILE = "src/music/sunoPromptCompiler.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["typescript"];
const SEARCH_DIRS = ["src/music", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"typescript"\s*:|"type"\s*:\s*"module"/m;
const MAX_STYLE_CHARS200_AND_BPM_RANGE_RE = /\bMAX_STYLE_CHARS\s*=\s*200\b[\s\S]*?\bspec\.bpm\s*<\s*55\s*\|\|\s*spec\.bpm\s*>\s*200\b[\s\S]*?\bstyle\.length\s*>\s*MAX_STYLE_CHARS\b/;
const SYLLABLE_PER_BAR_METER_LINTER_RE = /\bfunction\s+estimateSyllables\b[\s\S]*?\bsyllablesPerBar\s*>\s*maxSyllables\b/;
const CANONICAL_SECTION_METATAGS_AND_END_MARKER_RE = /\bexport\s+type\s+SectionKind\b[\s\S]*?\[End\]/;
const NO_ARTIST_COPYRIGHT_NAME_IN_STYLE_PROMPT_HYGIENE_ANTI_RE = /\bMAX_STYLE_CHARS\s*=\s*[5-9]\d{2,}\b|in the style of\s+[A-Z]/;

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
  const sunoCompilerTsConfigReady =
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

  const maxStyleChars200AndBpmRangeFiles = [];
  const syllablePerBarMeterLinterFiles = [];
  const canonicalSectionMetatagsAndEndMarkerFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (MAX_STYLE_CHARS200_AND_BPM_RANGE_RE.test(res.text)) {
      maxStyleChars200AndBpmRangeFiles.push(file.rel);
    }
    if (SYLLABLE_PER_BAR_METER_LINTER_RE.test(res.text)) {
      syllablePerBarMeterLinterFiles.push(file.rel);
    }
    if (CANONICAL_SECTION_METATAGS_AND_END_MARKER_RE.test(res.text)) {
      canonicalSectionMetatagsAndEndMarkerFiles.push(file.rel);
    }
    if (NO_ARTIST_COPYRIGHT_NAME_IN_STYLE_PROMPT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const maxStyleChars200AndBpmRange = maxStyleChars200AndBpmRangeFiles.length > 0;
  const syllablePerBarMeterLinter = syllablePerBarMeterLinterFiles.length > 0;
  const canonicalSectionMetatagsAndEndMarker = canonicalSectionMetatagsAndEndMarkerFiles.length > 0;
  const noArtistCopyrightNameInStylePromptHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!sunoCompilerTsConfigReady) {
    recommendations.push("Configure package.json and strict tsconfig.json for the Suno prompt compiler.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add AI Music Suno Prompts implementation files (*.ts, *.js, *.mjs) under src/music/, src/, app/ (e.g. src/music/sunoPromptCompiler.ts).");
  } else {
    if (!maxStyleChars200AndBpmRange) {
      recommendations.push("Compiled style string stays strictly within MAX_STYLE_CHARS (200 chars) with zero raw bracket characters or artist names.");
    }
    if (!syllablePerBarMeterLinter) {
      recommendations.push("Every song section emits canonical bracketed metatags ([Intro], [Verse 1], [Chorus], [Outro], [End]) separated by blank lines.");
    }
    if (!canonicalSectionMetatagsAndEndMarker) {
      recommendations.push("Meter linter flags lines exceeding the BPM-calibrated syllablesPerBar threshold before generation.");
    }
  }
  if (!noArtistCopyrightNameInStylePromptHygiene) {
    recommendations.push(`${"Keep MAX_STYLE_CHARS <= 200 and use acoustic/genre descriptors rather than artist names."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !sunoCompilerTsConfigReady ||
    !targetFilesFound ||
    !maxStyleChars200AndBpmRange ||
    !syllablePerBarMeterLinter ||
    !canonicalSectionMetatagsAndEndMarker ||
    !noArtistCopyrightNameInStylePromptHygiene;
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
        sunoCompilerTsConfigReady,
        targetFilesFound,
        maxStyleChars200AndBpmRange,
        syllablePerBarMeterLinter,
        canonicalSectionMetatagsAndEndMarker,
        noArtistCopyrightNameInStylePromptHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "maxStyleChars200AndBpmRange", label: "MAX_STYLE_CHARS = 200 style budget enforcement, BPM 55..200 range check, and bracket stripping", matchedFiles: maxStyleChars200AndBpmRangeFiles },
        { gate: "syllablePerBarMeterLinter", label: "estimateSyllables vowel-cluster counter and BPM-calibrated maxSyllables warning linter", matchedFiles: syllablePerBarMeterLinterFiles },
        { gate: "canonicalSectionMetatagsAndEndMarker", label: "Canonical bracketed section headers ([Intro], [Verse 1], [Chorus], [Outro]) closing with [End]", matchedFiles: canonicalSectionMetatagsAndEndMarkerFiles },
      ],
      antiPatternGuard: {
        gate: "noArtistCopyrightNameInStylePromptHygiene",
        label: "No 'in the style of <artist>' copyright prompt patterns or >500 char style caps",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    sunoCompilerTsConfigReady,
    targetFilesFound,
    maxStyleChars200AndBpmRange,
    syllablePerBarMeterLinter,
    canonicalSectionMetatagsAndEndMarker,
    noArtistCopyrightNameInStylePromptHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] sunoCompilerTsConfigReady=${sunoCompilerTsConfigReady} targetFilesFound=${targetFilesFound} maxStyleChars200AndBpmRange=${maxStyleChars200AndBpmRange} syllablePerBarMeterLinter=${syllablePerBarMeterLinter} canonicalSectionMetatagsAndEndMarker=${canonicalSectionMetatagsAndEndMarker} noArtistCopyrightNameInStylePromptHygiene=${noArtistCopyrightNameInStylePromptHygiene} strictPassed=${strictPassed}`,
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
