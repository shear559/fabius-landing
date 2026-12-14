import assert from 'node:assert/strict';
import test from 'node:test';
import { createNetwork } from '../graph-physics.mjs';

function run(graph, frames, drag) {
  for (let i = 0; i < frames; i++) graph.advance(1 / 30, drag);
}

test('the still layout is complete and every beetle belongs to a skill', () => {
  const { nodes, hubs, wires, time } = createNetwork(true);
  assert.equal(hubs.length, 15);
  assert.equal(nodes.length, 663);
  for (const p of nodes) {
    assert.equal(p.size, p.radius);
    if (p.parent) assert.ok(p.neighbors.includes(p.parent));
    assert.ok(hubs.includes(p.parent?.parent || p.parent || p));
  }
  for (const { start } of wires.flat()) assert.ok(start < time);
});

test('links grow, change both neighbor lists, continue one hop and retire', () => {
  const graph = createNetwork();
  const baseline = graph.wires.flat().length;
  run(graph, 38);
  const link = graph.bridges[0];
  assert.ok(link.reach > 0 && link.reach < 1);
  assert.ok(!link.a.neighbors.includes(link.b));
  run(graph, 24);
  assert.ok(link.a.neighbors.includes(link.b));
  assert.ok(link.b.neighbors.includes(link.a));
  assert.ok(graph.bridges.some(w => w.relay && w.a === link.b));
  run(graph, 450);
  assert.ok(!graph.bridges.includes(link));
  assert.ok(!link.a.neighbors.includes(link.b));
  assert.ok(!link.b.neighbors.includes(link.a));
  const joined = graph.bridges.filter(w => w.joined);
  assert.ok(joined.length > 0);
  let degree = 0;
  for (const p of graph.nodes) {
    assert.equal(new Set(p.neighbors).size, p.neighbors.length);
    for (const peer of p.neighbors) assert.ok(peer.neighbors.includes(p));
    degree += p.neighbors.length;
  }
  assert.equal(degree, 2 * (baseline + joined.length));
});

test('a drag makes proximity links, release relaxes the layout and removes distant links', () => {
  const graph = createNetwork();
  run(graph, 100);
  const source = graph.hubs[0];
  const initial = source.px;
  const drag = { source, moving: true, x: 746, y: 474 };
  run(graph, 40, drag);
  assert.equal(source.px, drag.x);
  assert.equal(source.py, drag.y);
  const added = graph.bridges.filter(w => w.interactive && w.joined);
  assert.ok(added.length > 0);
  for (const link of added) assert.ok(source.neighbors.includes(link.b));
  run(graph, 150);
  assert.ok(Math.abs(source.px - initial) < 65);
  assert.ok(graph.bridges.every(link => !link.interactive));
  for (const node of graph.nodes) {
    assert.ok(Math.hypot(node.px - 480, node.py - 480) + node.radius < 480);
  }
});
