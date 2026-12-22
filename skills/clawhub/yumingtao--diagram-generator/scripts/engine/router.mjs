// Channel graph: odd/odd intersections are cell centres. The even tracks
// between cells are always available to detour around occupied cells.
const key = ([x, y]) => x + ',' + y;
const arc = (a, b) => [key(a), key(b)].sort().join('|');
const axis = (a, b) => (a[0] === b[0] ? 1 : 0);
const steps = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
export const intersects = (a, b, p = 0) =>
  a.x < b.x + b.width + p &&
  a.x + a.width + p > b.x &&
  a.y < b.y + b.height + p &&
  a.y + a.height + p > b.y;
export const measure = (t) =>
  Math.ceil([...t].reduce((s, c) => s + (/[^\x00-\x7f]/.test(c) ? 14 : /[MW@]/.test(c) ? 13 : 9), 0));
const line = ([x, y], [a, b]) => ({
  x: Math.min(x, a),
  y: Math.min(y, b),
  width: Math.abs(a - x),
  height: Math.abs(b - y),
});
function findPath(start, end, grid, used, turns, priority) {
  const queue = [{ path: [start], cost: 0 }],
    seen = new Set();
  while (queue.length) {
    queue.sort((a, b) => b.cost - a.cost);
    const { path, cost } = queue.pop(),
      p = path.at(-1),
      prev = path.at(-2),
      dir = prev ? axis(prev, p) : -1;
    if (key(p) === key(end)) return { path, cost };
    const state = key(p) + ':' + dir;
    if (seen.has(state)) continue;
    seen.add(state);
    for (const [dx, dy] of steps) {
      const q = [p[0] + dx, p[1] + dy],
        d = axis(p, q);
      if (
        q.some((v, i) => v < 0 || v > grid.max[i]) ||
        (grid.blocked.has(key(q)) && key(q) !== key(end)) ||
        (prev && key(q) === key(prev))
      )
        continue;
      if (grid.titles.some((t) => intersects(line(grid.pixel(p), grid.pixel(q)), t, 3))) continue;
      const cross = turns.get(key(q));
      // Allow a second port on a busy face only when the route can fan out.
      if (used.has(arc(p, q)) && prev && key(q) !== key(end)) continue;
      const penalty =
        (used.has(arc(p, q)) ? 500 : 0) +
        (dir >= 0 && dir !== d ? 10 : 0) +
        (cross !== undefined && cross !== d ? (priority ? 100 : 30) : 0);
      queue.push({ path: [...path, q], cost: cost + penalty + grid.pitch[d] / 40 });
    }
  }
  throw Error('No free channel ' + key(start) + ' → ' + key(end));
}
export function route(ir, grid, reverse) {
  const used = new Set(),
    turns = new Map(),
    paths = [],
    labels = [],
    boxes = [...ir.nodes.map((n) => n.bounds), ...grid.titles];
  const primary = new Set(
    (ir.flows ?? [])
      .filter((f) => f.priority !== 'secondary')
      .flatMap((f) => f.path.slice(1).map((v, i) => f.path[i] + '>' + v)),
  );
  const main = (e) => primary.has(e.from + '>' + e.to);
  const edges = [...ir.edges];
  if (!reverse) edges.reverse();
  function length(e) {
    return grid.cells.get(e.from).reduce((s, v, i) => s + Math.abs(v - grid.cells.get(e.to)[i]), 0);
  }
  edges.sort(
    (a, b) =>
      (reverse ? Math.min(3, length(a)) - Math.min(3, length(b)) : length(a) - length(b)) ||
      Number(main(b)) - Number(main(a)),
  );
  let score = 0;
  for (const e of edges) {
    const { path, cost } = findPath(
      grid.cells.get(e.from),
      grid.cells.get(e.to),
      grid,
      used,
      turns,
      main(e),
    );
    score += cost;
    const splitStart = used.has(arc(path[0], path[1]));
    const splitEnd = used.has(arc(path.at(-1), path.at(-2)));
    path.slice(1).forEach((p, i) => {
      const k = arc(path[i], p);

      used.add(k);
      if (i < path.length - 2) turns.set(key(p), axis(path[i], p));
    });
    const pts = path
      .filter((p, i) => !i || i === path.length - 1 || axis(path[i - 1], p) !== axis(p, path[i + 1]))
      .map(grid.pixel);
    for (const [p, q] of [
      [pts[0], pts[1]],
      [pts.at(-1), pts.at(-2)],
    ]) {
      const d = axis(p, q);
      p[d] += (Math.sign(q[d] - p[d]) * grid.size[d]) / 2;
    }
    // Offset shared stems toward their first bend. Reject parallel collisions.
    for (const [split, p, q, r] of [
      [splitStart, pts[0], pts[1], pts[2]],
      [splitEnd, pts.at(-1), pts.at(-2), pts.at(-3)],
    ]) {
      if (!split) continue;
      if (!r) throw Error('Parallel direct edges at ' + e.id);
      const side = 1 - axis(p, q),
        offset = Math.sign(r[side] - q[side]) * 20;
      p[side] += offset;
      q[side] += offset;
    }
    for (let i = 1; i < pts.length; i++) {
      const s = line(pts[i - 1], pts[i]);
      if (ir.nodes.some((n) => n.id !== e.from && n.id !== e.to && intersects(s, n.bounds, 3)))
        throw Error('Insufficient clearance at ' + e.id);
      if (grid.titles.some((t) => intersects(t, s, 2))) throw Error('Title collision at ' + e.id);
      if (
        paths.some(
          (b) =>
            ((b.width === 0 && s.width === 0) || (b.height === 0 && s.height === 0)) &&
            intersects(s, b, 2),
        )
      )
        throw Error('Shared corridor at ' + e.id);
    }
    e.points = pts;
    delete e.labelAnchor;
    pts.slice(1).forEach((p, i) => paths.push({ ...line(pts[i], p), edge: e }));
  }
  for (const e of edges.filter((e) => e.label).sort((a, b) => measure(b.label) - measure(a.label))) {
    const width = measure(e.label) + 12;
    const segments = paths
      .filter((s) => s.edge === e)
      .sort((a, b) => b.width + b.height - a.width - a.height);
    let found = false;
    outer: for (const s of segments)
      for (const t of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        const x = Math.round(s.x + t * s.width),
          y = Math.round(s.y + t * s.height);
        const box = { x: x - width / 2, y: y - 10, width, height: 20 };
        // Keep the label backing clear of the arrowhead at the destination.
        const [tx, ty] = e.points.at(-1);
        if (intersects(box, { x: tx, y: ty, width: 0, height: 0 }, 10)) continue;
        if (box.x < 0 || box.y < 0 || box.x + width > grid.width || box.y + 20 > grid.height) continue;
        if ([...boxes, ...labels, ...paths.filter((p) => p !== s)].some((b) => intersects(box, b, 5)))
          continue;
        labels.push(box);
        e.labelAnchor = { x, y: y + 5, width };
        found = true;
        break outer;
      }
    if (!found) throw Error('No room for label ' + e.id + ' — shorten it or increase layout.gap');
  }
  return score;
}

// Clip each turn to half of its shortest leg, leaving straight endpoints for arrows.
export function connectorPath(points) {
  const commands = ['M ' + points[0].join(' ')];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i],
      before = points[i - 1],
      after = points[i + 1];
    const distance = (q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
    const radius = Math.min(10, distance(before) / 2, distance(after) / 2);
    const toward = (q) => p.map((v, j) => v + Math.sign(q[j] - v) * radius).join(' ');
    commands.push('L ' + toward(before), 'Q ' + p.join(' ') + ' ' + toward(after));
  }
  commands.push('L ' + points.at(-1).join(' '));
  return commands.join(' ');
}
