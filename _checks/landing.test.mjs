import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const file = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const home = file('index.html');
const prefix = 'assets/landing/v3/';

test('each immutable landing script and stylesheet uses its current content key', () => {
  const assets = [...home.matchAll(/(?:src|href)="\/(assets\/landing\/v3\/[^"]+?\.(?:css|js))\?v=([a-f0-9]+)"/g)];
  assert.equal(new Set(assets.map(match => match[1])).size, 5);
  for (const [, path, key] of assets) {
    assert.equal(key, createHash('sha256').update(file(path)).digest('hex').slice(0,10), path);
  }
});

test('every application link works as a direct fragment with its own installation panel', () => {
  const hosts = [...home.matchAll(/<a href="#([^"]+)" data-target="([^"]+)"/g)];
  assert.deepEqual(new Set(hosts.map(m => m[2])), new Set(['claude','codex','grok','any']));
  for (const [, anchor, host] of hosts) {
    assert.equal(anchor, 'tab-' + host);
    assert.ok(home.includes('id="' + anchor + '" aria-controls="panel-' + host + '"'));
    assert.ok(home.includes('id="panel-' + host + '"'));
  }
  assert.match(home, /<noscript>.*href="\/support#setup-help"/);
});

test('the production network has one connected hub for each of 15 skills', () => {
  const source = file(prefix + 'network.js');
  const points = JSON.parse(source.match(/const info=(\[.*\]);/)[1]);
  const edges = JSON.parse(source.match(/const links=(\[.*\]);/)[1]);
  assert.equal(points.length, 1000);
  const hubs = points.filter(point => point[5] === 0);
  assert.equal(hubs.length, 15);
  assert.equal(new Set(hubs.map(h => h[7])).size, 15);
  const adjacent = points.map(() => []);
  for (const [a,b] of edges) {
    assert.notEqual(a,b);
    adjacent[a].push(b);
    adjacent[b].push(a);
  }
  const linked = new Set([0]);
  for (const index of linked) for (const other of adjacent[index]) linked.add(other);
  assert.equal(linked.size, points.length);
});

test('model examples stay counter-free and use the same local marks throughout the arc', () => {
  const section = home.slice(home.indexOf('id="models"'), home.indexOf('id="install"'));
  assert.doesNotMatch(section, /id="(?:position|countmodels)"|class="model-nav"|\d+ model(?:s| families)\b/i);
  assert.doesNotMatch(file(prefix + 'showcase.js'), /#(?:position|countmodels)\b/);
  assert.match(section, /id="viewall"[^>]*aria-controls="library">Browse models</);
  const marks = [...section.matchAll(/<button class="entry"><span class="glyph"><img[^>]*src="([^"]+)"/g)].map(m => m[1]);
  assert.equal(marks.length, (section.match(/class="entry"/g) || []).length);
  assert.ok(marks.length >= 96);
  for (let i = 0; i < marks.length; i++) {
    assert.match(marks[i], /^\/assets\/(?:landing\/v3\/)?brands\//);
    for (let gap = 1; gap <= 14; gap++) assert.notEqual(marks[i], marks[(i+gap)%marks.length]);
  }
});

test('the public page has a single palette and no study controls', () => {
  for (const text of [home, ...['layout.css','showcase.css','network.js','showcase.js'].map(asset => file(prefix+asset))]) {
    assert.doesNotMatch(text, /colorLab|showLab|data-tone|palettechange|palette\.(?:js|css)/);
  }
  const layout = file(prefix + 'layout.css');
  assert.match(layout, /--lime:\s*#a6ff42/i);
  assert.match(layout, /--ember:\s*#ff813d/i);
});
