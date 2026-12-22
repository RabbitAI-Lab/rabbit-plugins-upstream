import { readInput } from './input.mjs';
import { semanticErrors } from './semantics.mjs';
import { measure, route, intersects } from './router.mjs';

// Collapse same-rank constraints, then layer the acyclic portion first.
// On feedback cycles, start with the first remaining vertex.
function ranks(ir, reverse) {
  const groups = new Map(ir.nodes.map((n) => [n.id, new Set([n.id])]));
  for (const ids of ir.constraints?.sameRank ?? []) {
    const merged = new Set(ids.flatMap((id) => [...groups.get(id)]));
    for (const id of merged) groups.set(id, merged);
  }
  const pending = new Set(groups.values()),
    rows = [];
  while (pending.size) {
    const ready = [...pending].filter(
      (g) => !ir.edges.some((e) => g.has(e.to) && !g.has(e.from) && pending.has(groups.get(e.from))),
    );
    if (!ready.length) ready.push(pending.values().next().value);
    ready.forEach((g) => pending.delete(g));
    const row = ready.flatMap((g) => [...g]);
    rows.push(reverse ? row.reverse() : row);
  }
  return rows;
}
// Reserve separate bands for region members when global layering would
// enclose unrelated systems. Keep the rank (and therefore flow order).
function bands(ir, rows) {
  const group = (id) => (ir.regions ?? []).findIndex((r) => r.contains.includes(id)) + 1;
  const widths = Array.from({ length: ir.regions.length + 1 }, (_, i) =>
    Math.max(...rows.map((row) => row.filter((id) => group(id) === i).length)),
  );
  return rows.map((row) =>
    widths.flatMap((width, i) => {
      const cells = row.filter((id) => group(id) === i);
      return cells.concat(Array(width - cells.length).fill(null));
    }),
  );
}
function place(ir, rows, extra, reverse) {
  const lr = ir.layout?.direction === 'LR';
  const cols = Math.max(...rows.map((r) => r.length));
  const size = [Math.max(204, ...ir.nodes.map((n) => Math.ceil((measure(n.label) * 16) / 13) + 62)), 72];
  const gap = ir.layout?.gap ?? 64;
  if (!Number.isInteger(gap) || gap < 60) throw Error('layout.gap must be an integer ≥ 60');
  const pitch = size.map((s) => 2 * Math.ceil((s + gap + extra) / 2));
  const max = (lr ? [rows.length, cols] : [cols, rows.length]).map((v) => v * 2);
  const pixel = (p) => p.map((v, i) => 16 + (v * pitch[i]) / 2);
  const [width, height] = pixel(max).map((x) => x + 16);
  const cells = new Map();
  rows.forEach((row, i) =>
    row.forEach((id, j) => {
      if (id === null) return;
      if (cells.has(id)) throw Error('Duplicate slot ' + id);
      const p = [2 * (j + Math.floor((cols - row.length) / 2)) + 1, 2 * i + 1];
      cells.set(id, lr ? p.reverse() : p);
    }),
  );
  if (cells.size !== ir.nodes.length) throw Error('Rows must cover exactly the nodes');
  for (const n of ir.nodes) {
    if (!cells.has(n.id)) throw Error('Missing slot ' + n.id);
    const [x, y] = pixel(cells.get(n.id));
    n.bounds = { x: x - size[0] / 2, y: y - size[1] / 2, width: size[0], height: size[1] };
  }
  for (const ids of ir.constraints?.sameRank ?? [])
    if (new Set(ids.map((id) => cells.get(id)[lr ? 0 : 1])).size > 1) throw Error('sameRank conflict');
  const titles = [];
  for (const r of ir.regions ?? []) {
    const boxes = ir.nodes.filter((n) => r.contains.includes(n.id)).map((n) => n.bounds);
    if (!boxes.length) throw Error('Empty region ' + r.id);
    const x = Math.min(...boxes.map((b) => b.x)) - 16,
      y = Math.min(...boxes.map((b) => b.y)) - 30;
    r.bounds = {
      x,
      y,
      width: Math.max(...boxes.map((b) => b.x + b.width)) + 16 - x,
      height: Math.max(...boxes.map((b) => b.y + b.height)) + 14 - y,
    };
    if (ir.nodes.some((n) => !r.contains.includes(n.id) && intersects(n.bounds, r.bounds)))
      throw Error('Region encloses outsider: ' + r.id + ' — supply layout.rows');
    const w = Math.ceil(measure(r.label) * 0.89) + 2;
    if (w > r.bounds.width - 12) throw Error('Region title too long ' + r.id);
    titles.push({ x: x + 6, y: y + 3, width: w, height: 21 });
  }
  for (const [i, region] of (ir.regions ?? []).entries()) {
    if (ir.regions.slice(0, i).some((r) => intersects(r.bounds, region.bounds)))
      throw Error('Overlapping regions: adjust layout.rows');
  }
  const grid = {
    titles,
    width,
    height,
    pixel,
    max,
    size,
    pitch,
    cells,
    blocked: new Set([...cells.values()].map((p) => p.join(','))),
  };
  ir.canvas = { ...ir.canvas, viewBox: '0 0 ' + width + ' ' + height };
  const occupied = ir.nodes.length * size[0] * size[1];
  const empty = (width * height - occupied) / 50000;
  const score = route(ir, grid, reverse) + empty;
  return { score, ir };
}
export function layout(source) {
  source = readInput(source);
  const errors = semanticErrors(source);
  const grouped = new Set();
  for (const region of source.regions ?? []) {
    for (const id of region.contains) {
      if (grouped.has(id)) errors.push('Repeated region member: ' + id);
      grouped.add(id);
    }
  }
  for (const e of source.edges)
    if (e.from === e.to) errors.push('Use manual template for self-loop ' + e.id);
  if (errors.length) throw Error(errors.join('\n'));
  const plans = source.layout?.rows ? [source.layout.rows] : [ranks(source, false), ranks(source, true)];
  if (!source.layout?.rows && source.regions?.length)
    plans.push(...plans.map((rows) => bands(source, rows)));
  let best,
    count = 0,
    last;
  for (const rows of plans)
    for (const extra of [0, 28, 72])
      for (const reverse of [false, true]) {
        count++;
        try {
          const result = place(structuredClone(source), rows, extra, reverse);
          if (!best || result.score < best.score) best = result;
        } catch (e) {
          last = e;
        }
      }
  if (!best) throw last;
  best.ir.quality = { candidates: count, score: +best.score.toFixed(2) };
  return best.ir;
}
