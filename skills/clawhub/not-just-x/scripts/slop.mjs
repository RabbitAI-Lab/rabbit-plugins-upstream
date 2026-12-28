#!/usr/bin/env node
// Points at the sentences that read as machine-made, says why, and gives a slop score from 0 to 100.
//   node slop.mjs draft.md                      report for a person
//   node slop.mjs draft.md --mode academic      general (default), content, product, career, academic, code, ux, docs, prompt, data, education, formal
//   node slop.mjs draft.md --json               the same as JSON
//   node slop.mjs before.md after.md            both scores side by side
//   cat draft.md | node slop.mjs -              reads standard input
// It never changes the text. A low score means that none of the known patterns were found, not that the text is good,
// and a high score is no proof that a machine wrote it. People write like this too.
import { existsSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { languages, sentences } from "./voice.mjs";
import shared from "../rules/shared.mjs";
import en from "../rules/en.mjs";
import id from "../rules/id.mjs";
import zh from "../rules/zh.mjs";

export const MODES = ["general", "content", "product", "career", "academic", "code", "ux", "docs", "prompt", "data", "education", "formal"];
export const RULES = [...shared, ...en, ...id, ...zh];
const WEIGHTS = join(import.meta.dirname, "../rules/weights.json");
const SLASH = new Set([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".java", ".c", ".h", ".cc", ".cpp", ".cs", ".go", ".rs", ".swift", ".kt", ".php", ".dart", ".scala", ".css", ".scss"]);
const HASH = new Set([".py", ".rb", ".sh", ".bash", ".yml", ".yaml", ".toml", ".r", ".pl", ".ps1", ".tf", ".ex", ".exs"]);
export const CODE_FILES = new Set([...SLASH, ...HASH]);
const spaces = (s) => s.replace(/[^\n]/g, " ");

// Everything that is not the author's prose becomes spaces, so that positions and line numbers stay right
export function clean(source, file = "") {
  let t = source.replace(/^\uFEFF/, " ").replace(/\r/g, " ");
  const ext = extname(file).toLowerCase();
  if (SLASH.has(ext) || HASH.has(ext)) {
    const strings = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'` + (SLASH.has(ext) ? "|`(?:\\\\.|[^`\\\\])*`" : "");
    const comments = SLASH.has(ext) ? String.raw`\/\*[\s\S]*?\*\/|\/\/[^\n]*` : String.raw`"""[\s\S]*?"""|'''[\s\S]*?'''|#[^\n]*`;
    let out = "", at = 0;
    for (const m of t.matchAll(new RegExp(`(${comments})|(?:${strings})`, "g"))) {
      out += spaces(t.slice(at, m.index)) + (m[1] ? m[1].replace(/^\s*(?:\/\*+|\*\/|\*|\/\/+|#+!?|"""|''')|\*\/$|"""$|'''$/gm, spaces) : spaces(m[0]));
      at = m.index + m[0].length;
    }
    return out + spaces(t.slice(at));
  }
  return t.replace(/^---\n[\s\S]*?\n---(?=\n)/, spaces).replace(/^(```|~~~)[\s\S]*?^\1/gm, spaces).replace(/<!--[\s\S]*?-->/g, spaces).replace(/`[^`\n]+`/g, (m) => "x".repeat(m.length)).replace(/(?<=\]\()[^)\s]+(?=[)\s])|https?:\/\/[^\s)>\]]+/g, (m) => "x".repeat(m.length)).replace(/^[ \t]*>.*$/gm, spaces);
}

const wordCount = (s) => (s.match(/\p{Script=Han}/gu)?.length ?? 0) + (s.replace(/\p{Script=Han}/gu, " ").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
function document(source, file, mode) {
  const text = clean(source, file), body = text.replace(/^#{1,6} .*$/gm, spaces);
  const list = []; let from = 0;
  for (const s of sentences(body)) { const i = body.indexOf(s, from); list.push({ text: s, index: i < 0 ? from : i, words: wordCount(s) }); from = (i < 0 ? from : i) + s.length; }
  return { source, file, text, body, mode, languages: languages(body), sentences: list, words: wordCount(body), paragraphs: body.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => /\p{L}/u.test(p)), headings: [...text.matchAll(/^#{1,6} (.*)$/gm)].map((m) => ({ text: m[1], index: m.index })) };
}

export function inspect(source, { file = "", mode = "general" } = {}) {
  const doc = document(source, file, mode), findings = [], features = {};
  const lineOf = (i) => source.slice(0, i).split("\n").length;
  // Quoted words are somebody else's, or an example. They are not to be edited, so they are not findings
  const quoted = mode === "code" ? [] : [...source.matchAll(/“[^”\n]{2,300}”|(?<![\p{L}\d])"[^"\n]{2,300}"(?![\p{L}\d])/gu)].map((m) => [m.index, m.index + m[0].length]).filter(([a, b]) => b - a < source.trim().length * 0.8);
  const own = (h) => h.index == null || !quoted.some(([a, b]) => h.index >= a && h.index + String(h.quote).length <= b);
  for (const rule of RULES) {
    if ((rule.lang && !doc.languages.includes(rule.lang)) || rule.notIn?.includes(mode) || (rule.onlyIn && !rule.onlyIn.includes(mode))) continue;
    let hits = rule.find ? [...(rule.headings ? doc.text : doc.body).matchAll(rule.find)].map((m) => ({ index: m.index + (m[0].length - m[0].trimStart().length), quote: m[0] })) : rule.measure(doc) ?? [];
    hits = hits.filter(own);
    if (!hits.length) continue;
    // A number that is normal in human text is neither reported nor counted, so that every point of the score can be explained
    if (rule.allow && hits.length <= rule.allow * Math.max(1, doc.words / 300)) continue;
    features[rule.id] = hits.length;
    const scored = weightOf(rule, doc.languages[0]) > 0.05;
    for (const h of hits) findings.push({ rule: rule.id, line: h.index == null ? null : lineOf(h.index), quote: String(h.quote).replace(/\s+/g, " ").trim().slice(0, 160), why: rule.why, fix: rule.fix, strength: rule.strength, scored });
  }
  return { language: doc.languages[0], mode, words: doc.words, score: mode === "code" ? null : score(features, doc), findings: findings.sort((a, b) => (a.line ?? 0) - (b.line ?? 0)), features };
}

// How often a pattern shows up per 250 words, flattened so that ten repeats do not count ten times as much as one
export const signal = (hits, words) => Math.log2(1 + (hits * 250) / Math.max(words, 120));
const table = existsSync(WEIGHTS) ? JSON.parse(readFileSync(WEIGHTS, "utf8")) : { rules: {}, bias: {}, unmeasured: { 1: 0.2, 2: 0.6, 3: 1.5 } };
const weightOf = (rule, language) => table.rules[rule.id]?.[language] ?? table.unmeasured[rule.strength];
// Code has no score: measured on 1,097 files from before 2022, comments by people and by models are too much alike.
// Weights come from tools/measure.mjs. A text without a single finding scores 0
export function score(features, doc, t = table) {
  const bias = t.bias[doc.languages[0]] ?? -1, base = 1 / (1 + Math.exp(-bias)); let z = bias;
  for (const [id, hits] of Object.entries(features)) z += (t.rules[id]?.[doc.languages[0]] ?? t.unmeasured[RULES.find((r) => r.id === id).strength]) * signal(hits, doc.words);
  return Math.round((100 * (1 / (1 + Math.exp(-z)) - base)) / (1 - base));
}

export const verdict = ({ score, findings }) => (findings.some((f) => f.strength === 3 && /leftover|chat-wrapper/.test(f.rule)) ? "fix first" : score >= 60 ? "strong" : score >= 25 ? "some" : "little");

// The findings as text, one entry per pattern with up to four quotes, so that the reader sees the habit and not a list of repeats
export function report(r, head = true) {
  const out = head ? [r.score == null ? `${r.findings.length} finding${r.findings.length === 1 ? "" : "s"} in ${r.words} words of comments and text. Code gets no score, see references/code.md` : `slop score ${r.score} of 100, ${verdict(r)} signs (${r.words} words, ${r.language}, ${r.mode} mode)`] : [];
  if (r.score != null && r.words < 80) out.push("Short text: the score is unreliable below about 80 words, so look at the findings instead.");
  const groups = new Map(); for (const f of r.findings) groups.set(f.rule, [...(groups.get(f.rule) ?? []), f]);
  const show = (list) => { for (const g of list) out.push(`  ${g[0].rule}${g.length > 1 ? ` (${g.length}x)` : ""}: ${g[0].why} ${g[0].fix}`, ...g.slice(0, 4).map((f) => `    ${f.line ? `line ${f.line}` : "whole text"}: "${f.quote}"`)); };
  const all = [...groups.values()], rest = r.score == null ? [] : all.filter((g) => !g[0].scored);
  show(all.filter((g) => !rest.includes(g)).sort((a, b) => b[0].strength - a[0].strength));
  if (rest.length) { out.push("  Clichés that people write as often as machines, so they are not in the score:"); show(rest); }
  return out.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), json = args.includes("--json"), at = args.indexOf("--mode"), mode = at < 0 ? undefined : args[at + 1];
  const files = args.filter((x, i) => !x.startsWith("--") && (at < 0 || i !== at + 1));
  if (!files.length || (mode && !MODES.includes(mode))) { console.error(`Usage: node slop.mjs <file|-> [second file] [--mode ${MODES.join("|")}] [--json]`); process.exit(1); }
  const results = files.map((f) => { const ext = extname(f).toLowerCase(); return { file: f, ...inspect(readFileSync(f === "-" ? 0 : f, "utf8"), { file: f, mode: mode ?? (SLASH.has(ext) || HASH.has(ext) ? "code" : "general") }) }; });
  if (json) console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
  else for (const r of results) console.log(`${results.length > 1 ? `${r.file}: ` : ""}${report(r)}`);
}
