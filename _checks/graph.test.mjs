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

test('a press between beetles sends a local wave, even with no beetle selected', () => {
  const graph = createNetwork(), idle = createNetwork();
  run(graph, 90);
  run(idle, 90);
  const point = { x: 320, y: 478 };
  graph.press(point);
  for (let i = 0; i < 7; i++) graph.advance(1 / 30, { source: null }, point);
  run(idle, 7);
  let disturbed = 0;
  graph.nodes.forEach((p, i) => {
    const other = idle.nodes[i];
    const radius = Math.hypot(point.x - other.px, point.y - other.py);
    const shift = Math.hypot(p.px - other.px, p.py - other.py);
    if (radius < 180 && shift > 5 && p.heat > .1) disturbed++;
    if (radius > 385) assert.equal(p.heat, 0);
  });
  assert.ok(disturbed > 12);
  graph.cancelGesture();
  run(graph, 3);
  assert.ok(graph.nodes.every(p => p.heat === 0));
});

test('both hover and a free swipe link nearby beetles and settle after release', () => {
  for (const held of [null, { source: null, moving: true }]) {
    const graph = createNetwork();
    run(graph, 90);
    for (let i = 0; i < 64; i++) {
      const point = { x: 160 + 10 * i, y: 420 + 2 * i };
      graph.advance(1 / 60, held, point);
    }
    const links = graph.bridges.filter(w => w.trace && w.joined);
    assert.ok(links.length > 0);
    for (const { a, b } of links) {
      assert.ok(a.neighbors.includes(b) && b.neighbors.includes(a));
    }
    run(graph, 80);
    assert.ok(graph.nodes.every(p => !p.heat && Math.hypot(p.px - 480, p.py - 480) < 470));
    assert.ok(!graph.bridges.some(w => w.trace));
  }
});

test('pulling a single leaf reaches its local fan and preserves momentum on release', () => {
  const graph = createNetwork();
  run(graph, 90);
  const source = graph.nodes.find(p => p.parent?.parent && p.neighbors.length === 1 &&
    p.px > 200 && p.px < 430 && p.py > 270 && p.py < 620);
  const drag = { source, x: source.px, y: source.py, moving: true };
  for (let i = 0; i < 28; i++) {
    drag.x += 4;
    graph.advance(1 / 60, drag);
    assert.ok(Math.abs(source.px - drag.x) < 8);
  }
  const { near, fan, travel } = graph.grab;
  assert.deepEqual(near, [source.parent]);
  assert.ok(fan.size > 1 && !fan.has(source));
  for (const member of fan) assert.ok(near.includes(member.parent));
  assert.ok(travel > 100);
  const end = source.px;
  graph.advance(1 / 60);
  assert.equal(graph.grab, null);
  assert.ok(source.px > end && source.px < end + 6);
  run(graph, 45);
  assert.ok(source.px < end);
});

test('walkers join live branches and leave without stale links or duplicate beetles', () => {
  const graph = createNetwork();
  const baseline = graph.wires.flat().length;
  run(graph, 65);
  for (let i = 0; i < 12; i++) {
    const visitor = graph.arrive(215, 265, 1);
    const other = graph.arrive(740, 562, -1);
    assert.equal(graph.nodes.length, 665);
    assert.ok(visitor.parent.neighbors.includes(visitor));
    assert.ok(graph.wires[1].some(w => w.a === visitor && w.b === visitor.parent));
    run(graph, 18);
    assert.ok(visitor.neighbors.length >= 1);
    const gesture = { source: visitor, moving: true, x: 401, y: 319 };
    run(graph, 24, gesture);
    assert.equal(graph.grab.source, visitor);
    assert.ok(visitor.neighbors.length >= 2);
    run(graph, 10);
    graph.depart(visitor);
    graph.depart(other);
    assert.equal(graph.nodes.length, 663);
    assert.equal(graph.wires.flat().length, baseline);
    const live = new Set(graph.nodes);
    for (const { a, b } of graph.bridges) assert.ok(live.has(a) && live.has(b));
    let degree = 0;
    for (const p of graph.nodes) {
      assert.equal(new Set(p.neighbors).size, p.neighbors.length);
      for (const peer of p.neighbors) assert.ok(live.has(peer) && peer.neighbors.includes(p));
      degree += p.neighbors.length;
    }
    assert.equal(degree, 2 * (baseline + graph.bridges.filter(w => w.joined).length));
  }
});
