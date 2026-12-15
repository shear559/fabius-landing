import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = filename => readFileSync(new URL(filename, root), 'utf8');
const pages = ['index', 'skills', 'support', 'privacy', 'terms'];
const home = read('index.html');

test('reference pages share the small font and base style without loading the landing experience', () => {
  const css = read('styles.css');
  const latin = 'assets/fonts/rubik/Rubik-Latin-v1.woff2';
  const full = 'assets/fonts/rubik/Rubik-Variable.woff2';
  assert.ok(statSync(new URL(latin, root)).size < statSync(new URL(full, root)).size / 2);
  for (const path of [latin, full]) assert.ok(css.includes('url("/' + path + '")'));
  for (const page of pages) {
    const html = read(page + '.html');
    const preloads = [...html.matchAll(/<link\b[^>]*\bas="font"[^>]*>/g)].map(m => m[0]);
    assert.equal(preloads.length, 1, page);
    assert.ok(preloads[0].includes('href="/' + latin + '"') && preloads[0].includes('crossorigin'), page);
    if (page === 'index') {
      assert.match(html, /href="\/assets\/landing\/v3\/layout\.css[?"]/);
      assert.match(html, /href="\/assets\/landing\/v3\/showcase\.css[?"]/);
      assert.ok(read('assets/landing/v3/layout.css').includes('/' + latin));
    } else {
      assert.match(html, /href="\/styles\.css\?/);
      assert.doesNotMatch(html, /\/(?:assets\/landing\/|experience\.css|archivum\.mjs|graph-physics\.mjs)/);
    }
  }
});

test('the graph preload matches the deferred request including the cache key', () => {
  const links = home.match(/<link\b[^>]*>/g).filter(tag => tag.includes('as="script"') && tag.includes('/network.js'));
  assert.equal(links.length, 1);
  assert.match(links[0], /rel="preload"/);
  assert.match(links[0], /media="\(scripting: enabled\)"/);
  const graph = links[0].match(/href="([^"]+)"/)[1];
  assert.match(graph, /^\/assets\/landing\/v3\/network\.js(?:\?|$)/);
  const scripts = home.match(/<script\b[^>]+>/g).filter(tag => tag.includes('/network.js'));
  assert.equal(scripts.length, 1);
  assert.ok(scripts[0].includes('src="' + graph + '"'));
  assert.match(scripts[0], /\bdefer\b/);
  assert.doesNotMatch(home, /\/(?:experience\.css|archivum\.mjs|graph-physics\.mjs)\b/);
});

test('below-fold artwork reserves space and can load on demand', () => {
  const images = home.slice(home.indexOf('id="platforms"')).match(/<img\b[^>]*>/g);
  assert.ok(images?.length);
  for (const image of images) {
    for (const rule of [/loading="lazy"/, /width="[1-9]\d*"/, /height="[1-9]\d*"/]) {
      assert.match(image, rule, image);
    }
  }
});
