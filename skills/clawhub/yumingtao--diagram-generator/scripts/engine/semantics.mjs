// Graph constraints are independent of placement. A mandatory gate must
// dominate the destination, even if the bypass isn't in a named flow.
export function semanticErrors(ir) {
  const errors = [],
    nodes = new Set(),
    adj = new Map();
  for (const list of ['nodes', 'edges', 'regions', 'flows']) {
    const ids = new Set();
    for (const item of ir[list] ?? []) {
      if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id))
        errors.push('Invalid or duplicate ' + list + ' id ' + item?.id);
      ids.add(item?.id);
      if (list === 'nodes') {
        nodes.add(item?.id);
        adj.set(item?.id, new Set());
      }
    }
  }
  function known(id) {
    if (!nodes.has(id)) errors.push('Unknown component ' + id);
  }
  for (const e of ir.edges) {
    known(e.from);
    known(e.to);
    adj.get(e.from)?.add(e.to);
  }
  for (const r of ir.regions ?? []) r.contains.forEach(known);
  for (const f of ir.flows ?? []) {
    if (!Array.isArray(f.path) || f.path.length < 2) {
      errors.push('Empty flow ' + f.id);
      continue;
    }
    f.path.forEach(known);
    f.path.slice(1).forEach((to, i) => {
      const from = f.path[i];
      if (!adj.get(from)?.has(to)) errors.push(f.id + ': missing ' + from + ' → ' + to);
    });
  }
  const c = ir.constraints ?? {};
  for (const group of c.sameRank ?? []) group.forEach(known);
  for (const [a, b] of c.forbiddenEdges ?? []) {
    known(a);
    known(b);
    if (adj.get(a)?.has(b)) errors.push('Forbidden ' + a + ' → ' + b);
  }
  function reaches(a, b, skip) {
    const seen = new Set([a]);
    for (const id of seen) {
      if (id === skip) continue;
      if (id === b) return true;
      for (const v of adj.get(id) ?? []) seen.add(v);
    }
    return false;
  }
  for (const { from, to, via } of c.requiredVia ?? []) {
    [from, to, via].forEach(known);
    if (!reaches(from, to) || reaches(from, to, via) || via === from || via === to)
      errors.push(from + ' → ' + to + ' must pass ' + via);
  }
  return errors;
}
