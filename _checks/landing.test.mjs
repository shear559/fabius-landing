import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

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

test('every specialist sends and receives through the router over real network links', () => {
  const js = file(prefix + 'network.js');
  const routes = JSON.parse(js.match(/const routes=(\[[\s\S]*?\]);/)[1]);
  const edges = JSON.parse(js.match(/const links=(\[.*\]);/)[1]);
  const specialists = new Set(Array.from({length:13}, (_,i) => i+2));
  assert.equal(routes.length, specialists.size);
  assert.deepEqual(new Set(routes.map(r => r[0])), specialists);
  assert.deepEqual(new Set(routes.map(r => r.at(-1))), specialists);
  for (const route of routes) {
    assert.equal(new Set(route).size, route.length);
    assert.ok(route.indexOf(0) > 0 && route.indexOf(0) < route.length-1);
    for (let i=1;i<route.length;i++) {
      const a = route[i-1], b = route[i];
      assert.ok(edges.some(([x,y]) => (x===a && y===b) || (x===b && y===a)));
    }
  }
});

test('model examples stay counter-free and use the same local marks throughout the arc', () => {
  const section = home.slice(home.indexOf('id="models"'), home.indexOf('id="install"'));
  assert.doesNotMatch(section, /id="(?:position|countmodels)"|class="model-nav"|\d+ model(?:s| families)\b/i);
  assert.doesNotMatch(file(prefix + 'showcase.js'), /#(?:position|countmodels)\b/);
  assert.doesNotMatch(section, /browse models|id="(?:viewall|library|filter|directory)"|<button/i);
  assert.match(section, /id="sourcechip"/);
  const marks = [...section.matchAll(/<span class="pod"><span class="glyph"><img[^>]*src="([^"]+)"/g)].map(m => m[1]);
  assert.equal(marks.length, (section.match(/class="pod"/g) || []).length);
  assert.equal(marks.length, 96);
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

const story = home.split('id="system"')[1].split('</section>')[0];
const labels = [...story.matchAll(/<\/i>(\w+)<\/span>/g)].map(m => m[1]);

test('one automatic prompt feeds a fixed map of all 15 skills', () => {
  assert.doesNotMatch(story, /<(?:button|input|form|select)\b|role="(?:button|tab)"|Back to example|class="take"/);
  assert.equal((story.match(/class="written"/g) || []).length, 1);
  assert.equal((story.match(/id="wires"/g) || []).length, 1);
  const names = [...file('skills.html').matchAll(/<dt><a href="#([^"]+)">([^<]+)<\/a><\/dt>/g)]
    .map(([,id,name]) => id === 'router' ? 'Router' : name);
  assert.equal(labels.length, 15);
  assert.deepEqual(labels.slice(0,2), ['Router','Parcus']);
  assert.deepEqual([...labels].sort(), names.sort());
});

test('each prompt traces Router, Parcus and its two specialists, then resets', () => {
  // Exercise the actual timeline with a synthetic clock, independent of SVG geometry.
  const app = file(prefix + 'app.js');
  const cases = app.match(/const cases=\[[\s\S]*?\];/)[0];
  const sequence = app.match(/sequence=links\.map\(.*?\);/)[0];
  const render = app.slice(app.indexOf('function renderMap()'),app.indexOf('function playMap('));
  const elements = labels.map(textContent => ({
    textContent, classList: {toggle(name,flag) { this[name] = flag; }}
  }));
  const typed = {style:{}}, reduced = {matches:false};
  const at = runInNewContext(`${cases} let ${sequence} ${render}
    time => { elapsed = time; renderMap(); }`, {
    links: labels, make: () => ({style:{}}), hubs: elements.slice(0,2), nodes: elements.slice(2),
    typed, reduced, navigator:{}, promptLine:{classList:{toggle(){}}}
  });
  const active = () => elements.filter(el => el.classList.arrived).map(el => el.textContent);
  const routes = [
    [/file uploader/i, 'Disciplina','Machina'],
    [/six in three rolls/i, 'Disciplina','Scientia'],
    [/studies/i, 'Scientia','Doctrina']
  ];
  for (const [i,[topic,first,second]] of routes.entries()) {
    const start = i*8200;
    at(start+900);
    const partial = typed.textContent;
    assert.deepEqual(active(), []);
    at(start+2900);
    assert.deepEqual(active(), ['Router']);
    at(start+3500);
    assert.deepEqual(active(), ['Router','Parcus']);
    at(start+5900);
    assert.match(typed.textContent, topic);
    assert.ok(partial.length > 0 && typed.textContent.startsWith(partial) && partial !== typed.textContent);
    assert.deepEqual(active(), ['Router','Parcus',first,second]);
  }
  reduced.matches = true;
  at(2*8200+100);
  assert.equal(typed.textContent, story.match(/class="written">([^<]+)/)[1]);
  assert.deepEqual(active(), ['Router','Parcus','Disciplina','Machina']);
});
