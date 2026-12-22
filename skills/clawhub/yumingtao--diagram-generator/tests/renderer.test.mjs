import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layout } from '../scripts/engine/layout.mjs';
const sample = () => JSON.parse(readFileSync(new URL('../examples/automatic.json', import.meta.url)));
test('deterministic graph layout, compatible with embedded IR', () => {
  const a = sample(),
    b = layout(a);
  assert.deepEqual(layout(b), b);
  assert.ok(b.quality.candidates >= 6);
  assert.ok(!a.nodes[0].bounds);
  assert.equal(b.nodes[1].bounds.y, b.nodes[2].bounds.y);
  for (const { points } of b.edges)
    points.slice(1).forEach(([x, y], i) => assert.ok(x === points[i][0] || y === points[i][1]));
});
test('missing directed step, direct violation, indirect bypass and disconnected gate', () => {
  let a = sample();
  a.edges.shift();
  assert.throws(() => layout(a), /missing/);
  a = sample();
  a.edges.push({ id: 'bad', from: 'agent', to: 'store' });
  assert.throws(() => layout(a), /Forbidden/);
  a = sample();
  a.nodes.push({ id: 'proxy', label: 'Proxy' });
  a.edges.push({ id: 'x', from: 'agent', to: 'proxy' }, { id: 'y', from: 'proxy', to: 'store' });
  assert.throws(() => layout(a), /must pass/);
  a = sample();
  a.flows = [];
  a.edges.pop();
  assert.throws(() => layout(a), /must pass/);
});
test('horizontal layout with feedback and sameRank constraints', () => {
  const a = sample();
  a.layout = { direction: 'LR' };
  a.edges.push({ id: 'back', from: 'store', to: 'client' });
  const b = layout(a);
  assert.equal(b.nodes[1].bounds.x, b.nodes[2].bounds.x);
});
test('busy node with six consumers', () => {
  const nodes = Array.from({ length: 7 }, (_, i) => ({ id: 'n' + i, label: 'Test ' + i }));
  const edges = nodes.slice(1).map((n) => ({ id: 'to' + n.id, from: 'n0', to: n.id }));
  assert.equal(layout({ title: 'Fan-out', nodes, edges }).edges.length, 6);
});
test('safe inline JSON, output and geometry checks', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'diagram-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (name, ...args) =>
    execFileSync(
      process.execPath,
      [fileURLToPath(new URL('../scripts/' + name + '.mjs', import.meta.url)), ...args],
      { encoding: 'utf8', stdio: 'pipe' },
    );
  const a = sample(),
    input = join(dir, 'input.json'),
    out = join(dir, 'test.html');
  a.nodes[0].icon = 'phone';
  a.title = '</script><script>alert(1)</script>';
  writeFileSync(input, JSON.stringify(a));
  run('render-diagram', input, out);
  const html = readFileSync(out, 'utf8');
  assert.ok(!html.includes(a.title));
  const report = run('check-diagram', out);
  assert.match(report, /PASSED/);
  assert.doesNotMatch(report, /W004/);
  const changed = html.replace(/ Q [0-9.]+ /, ' Q 99999 ');
  assert.notEqual(changed, html);
  writeFileSync(out, changed);
  assert.throws(
    () => run('check-diagram', out),
    (e) => /E014/.test(e.stdout + e.stderr),
  );
  writeFileSync(out, html.replace(/"labelAnchor":\{"x":\d+/, '"labelAnchor":{"x":99999'));
  assert.throws(
    () => run('check-diagram', out),
    (e) => /E016/.test(e.stdout + e.stderr),
  );
});

test('synthetic parallel pipelines with automatic and explicit ranks', () => {
  const rows = Array.from({ length: 5 }, (_, i) => ['a', 'b', 'c'].map((prefix) => prefix + i));
  const flows = rows[0].map((id, j) => ({ id, path: rows.map((r) => r[j]) }));
  const graph = {
    title: 'Parallel pipelines',
    nodes: rows.flat().map((id) => ({ id, label: id })),
    regions: flows.map((f) => ({ id: f.id, label: 'Lane ' + f.id, contains: f.path })),
    edges: flows.flatMap((f) =>
      f.path.slice(1).map((to, i) => ({ id: 'to-' + to, from: f.path[i], to, label: 'Next' })),
    ),
    flows,
  };
  for (const layoutOptions of [{}, { rows }]) {
    const result = layout({ ...graph, layout: layoutOptions });
    assert.equal(result.edges.length, 12);
    assert.ok(result.edges.every((e) => e.labelAnchor));
  }
});

test('reject unknown metadata at every depth and rebuild computed geometry', () => {
  for (const target of [
    (a) => a,
    (a) => a.nodes[0],
    (a) => a.flows[0],
    (a) => a.constraints.requiredVia[0],
    (a) => a.edges[0],
  ]) {
    const a = sample();
    target(a).extra = 'not part of the map';
    assert.throws(() => layout(a), /Unexpected field/);
  }
  const b = sample();
  b.nodes[0].bounds = { extra: 'discard' };
  b.edges[0].points = ['discard'];
  b.quality = { extra: 'discard' };
  b.edges[0].route = 'orthogonal';
  const output = JSON.stringify(layout(b));
  assert.ok(!output.includes('discard'));
  assert.ok(!('route' in JSON.parse(output).edges[0]));
});
test('invalid field types, blank titles, unknown ranks and overlapping groups fail before rendering', () => {
  for (const [edit, pattern] of [
    [(a) => (a.nodes[0].label = ' '), /Invalid text/],
    [(a) => (a.edges[0].label = 12), /expects string/],
    [(a) => (a.constraints.forbiddenEdges = [['agent', 'store', 'gate']]), /Invalid length/],
    [(a) => a.nodes.push(null), /expects object/],
    [(a) => a.regions.push({ id: 'second', label: 'Other', contains: ['agent'] }), /Repeated region/],
    [(a) => (a.layout = { rows: [['client', 'store', 'agent', 'tools', 'other']] }), /Missing slot/],
  ]) {
    const a = sample();
    edit(a);
    assert.throws(() => layout(a), pattern);
  }
});
test('rendering into the input path preserves the original file', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'map-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'source.json');
  const data = JSON.stringify(sample());
  writeFileSync(file, data);
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        [fileURLToPath(new URL('../scripts/render-diagram.mjs', import.meta.url)), file, file],
        { stdio: 'pipe' },
      ),
    /distinct from/,
  );
  assert.equal(readFileSync(file, 'utf8'), data);
});
