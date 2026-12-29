#!/usr/bin/env node
// Slop score, remaining patterns and changed facts, before and after an edit.
//   node check.mjs --start draft.md --mode content         before you edit: findings, and a copy of the original is kept
//   node check.mjs draft.md --mode content                 after you edit: compares the file with that copy
//   node check.mjs original.md edited.md --mode content    the same for two files
// Without a kept copy, one file gives its score and findings. Copies are in the system's temporary folder and go after a day.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { compare } from "./facts.mjs";
import { CODE_FILES, MODES, inspect, report } from "./slop.mjs";

const args = process.argv.slice(2), json = args.includes("--json"), at = args.indexOf("--mode"), files = args.filter((x, i) => !x.startsWith("--") && (at < 0 || i !== at + 1));
const mode = at < 0 ? (CODE_FILES.has(extname(files[0] ?? "").toLowerCase()) ? "code" : "general") : args[at + 1];
if (!files.length || files.length > 2 || !MODES.includes(mode)) { console.error(`Usage: node check.mjs [--start] draft.md | original.md edited.md [--mode ${MODES.join("|")}] [--json]`); process.exit(1); }

const store = join(tmpdir(), "not-just-x"), kept = join(store, `${createHash("sha256").update(resolve(files[0])).digest("hex").slice(0, 24)}.txt`), read = (f) => readFileSync(f, "utf8");
if (existsSync(store)) for (const f of readdirSync(store)) if (Date.now() - statSync(join(store, f)).mtimeMs > 864e5) rmSync(join(store, f), { force: true });
if (args.includes("--start")) { mkdirSync(store, { recursive: true, mode: 0o700 }); writeFileSync(kept, read(files[0]), { mode: 0o600 }); }

const texts = files.length === 2 ? files.map(read) : !args.includes("--start") && existsSync(kept) && read(kept) !== read(files[0]) ? [read(kept), read(files[0])] : [read(files[0])];
const results = texts.map((t) => inspect(t, { file: files.at(-1), mode })), last = results.at(-1), gaps = [...texts.at(-1).matchAll(/\[(?:fill in|isi):[^\]\n]+\]/gi)].map((m) => m[0]);
const brief = (r) => ({ language: r.language, mode: r.mode, words: r.words, score: r.score, findings: r.findings, features: r.features });
if (texts.length === 1) {
  if (json) console.log(JSON.stringify({ file: files[0], ...brief(last), gaps }, null, 2));
  else console.log(report(last));
} else {
  const had = results[0].features, fresh = [...new Set(last.findings.map((f) => f.rule))].filter((r) => (last.features[r] ?? 0) > (had[r] ?? 0));
  const sentences = (t) => t.split(/(?<=[.!?…]["”')*]*)\s+|\n+/).map((s) => s.replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase()).filter((s) => s.split(" ").length >= 4);
  const old = sentences(texts[0]), now = new Set(sentences(texts[1])), same = old.filter((s) => now.has(s)).length;
  const facts = compare(texts[0], texts[1]);
  if (json) console.log(JSON.stringify({ files, mode, before: brief(results[0]), after: brief(last), unchangedSentences: { same, of: old.length }, newPatterns: fresh, facts, gaps }, null, 2));
  else {
    console.log(`${last.score == null ? `findings ${results[0].findings.length} -> ${last.findings.length}` : `slop score ${results[0].score} -> ${last.score}`}, words ${results[0].words} -> ${last.words}`);
    if (old.length >= 4 && mode !== "code") console.log(`${same} of ${old.length} sentences are unchanged. A repair leaves most of them alone, a retelling leaves few`);
    if (fresh.length) console.log(`New in your version, or more often than before: ${fresh.join(", ")}`);
    console.log(last.findings.length ? `\nStill there:\n${report(last, false)}` : "\nNo known pattern left.");
    console.log(facts.items.length ? "\nFacts, each one needs a reason:" : "\nFacts: nothing changed.");
    for (const x of facts.items) console.log(`  [${x.level}] ${x.message}: ${[x.from, x.to].filter((v) => v !== undefined).map((v) => JSON.stringify(v.length > 90 ? `${v.slice(0, 87)}...` : v)).join(" -> ")}`);
  }
}
if (!json && gaps.length) console.log(`\nGaps the user has to fill: ${gaps.join(", ")}`);
if (!json && args.includes("--start")) console.log("\nThe original is kept. After your edit, run the same command without --start.");
