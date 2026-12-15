import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const domain = 'https://fabius-landing.vercel.app';
const read = path => readFileSync(new URL('..' + path, import.meta.url), 'utf8');
const pages = new Map(['/', '/skills', '/support', '/privacy', '/terms'].map(path =>
  [path, read((path === '/' ? '/index' : path) + '.html')]));
const home = pages.get('/');
const plain = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim();
const graph = page => JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const entity = (page, type) => graph(page).find(item => item['@type'] === type);

test('the sitemap covers canonical HTML pages and the public paper', () => {
  const xml = read('/sitemap.xml');
  const entries = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  const expected = [...pages.keys(), '/fabius-as-a-system.pdf'].map(path => domain + path);
  assert.deepEqual(entries.sort(), expected.sort());
  assert.ok(read('/robots.txt').includes('Sitemap: ' + domain + '/sitemap.xml'));
  const titles = new Set(), descriptions = new Set();
  for (const [path, html] of pages) {
    const canonical = domain + path;
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
    titles.add(title);
    descriptions.add(description);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, path);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1, path);
    assert.ok(html.includes('rel="canonical" href="' + canonical + '"'), path);
    assert.match(html, /<meta name="robots" content="index, follow/);
    for (const [name, value] of Object.entries({
      'og:url': canonical, 'og:title': title, 'og:description': description,
      'twitter:title': title, 'twitter:description': description
    })) assert.ok(html.includes('"' + name + '" content="' + value + '"'), name + ' ' + path);
    const page = entity(html, 'WebPage');
    assert.equal(page.url, canonical);
    assert.equal(page.name, title);
    assert.equal(page.description, description);
    assert.equal(page.isPartOf['@id'], entity(html, 'WebSite')['@id']);
    const source = entity(html, 'SoftwareSourceCode');
    assert.equal(page.about['@id'], source['@id']);
    assert.equal(source.author['@id'], entity(html, 'Person')['@id']);
    assert.equal(source.codeRepository, 'https://github.com/shear559/fabius');
  }
  assert.equal(titles.size, pages.size);
  assert.equal(descriptions.size, pages.size);
});

test('HTML discovery paths, redirects and fragment links work without JS', () => {
  const hrefs = html => [...html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)].map(m => m[1]);
  const redirects = JSON.parse(read('/vercel.json')).redirects.map(r => r.destination);
  for (const [path, html] of pages) {
    if (path !== '/') assert.ok(hrefs(home).includes(path), path);
    for (const href of [...hrefs(html), ...redirects]) {
      const url = new URL(href, domain + path);
      if (url.origin !== domain) continue;
      if (url.pathname === '/fabius-as-a-system.pdf') continue;
      const destination = pages.get(url.pathname);
      assert.ok(destination, path + ' to ' + href);
      if (url.hash) assert.ok(destination.includes(' id="' + url.hash.slice(1) + '"'), path + ' to ' + href);
    }
  }
});

test('each structured question and answer matches its visible FAQ entry', () => {
  const visible = [...home.matchAll(/<details class="faq-item" id="([^"]+)">\s*<summary>(.*?)<\/summary>\s*<div class="faq-a"><p>(.*?)<\/p>/g)]
    .map(([, id, q, a]) => [domain + '/#' + id, plain(q), plain(a)]);
  const questions = entity(home, 'FAQPage').mainEntity;
  assert.ok(visible.length);
  assert.deepEqual(questions.map(q => [q['@id'], q.name, q.acceptedAnswer.text]), visible);
});

test('the guide lists 15 distinct skills and setup matches the copy buttons', () => {
  const skills = pages.get('/skills').match(/<dl class="skill-directory">([\s\S]*?)<\/dl>/)[1];
  const names = [...skills.matchAll(/<dt><a href="#([^"]+)">/g)].map(m => m[1]);
  assert.equal(names.length, 15);
  assert.equal(new Set(names).size, 15);
  for (const host of ['claude', 'codex', 'grok']) {
    const panel = home.split('id="panel-' + host + '"')[1].split('id="panel-')[0];
    assert.match(panel, /<button\b[^>]*class="copy"/, host);
    // Mirror the clipboard action, omitting line numbers, shell prompts and prose.
    const lines = [...panel.matchAll(/<div class="cmd">\s*(?:<i[^>]*>.*?<\/i>\s*)?<code>(.*?)<\/code>/g)];
    const copy = lines.map(([, command]) => plain(command)).join('\n');
    const commands = pages.get('/support').split('id="' + host + '"')[1].match(/<pre><code>([\s\S]*?)<\/code>/)[1];
    assert.equal(plain(commands), copy, host);
  }
});

test('the native model strip supplies the slider and its starting model', () => {
  const families = [...home.matchAll(/<span class="caption"><b>([^<]+)<\/b><small>([^<]+)<\/small>/g)];
  assert.equal(families.length,96);
  assert.equal(new Set(families.map(m => m[1])).size, families.length);
  const initial = home.match(/id="wheel"[^>]*data-initial="([^"]+)"/)[1];
  const [, family, provider] = families.find(m => m[1] === initial);
  assert.ok(home.includes('id="family">' + family + '<'));
  assert.ok(home.includes('id="provider">' + provider + '<'));
  const slider = read('/assets/landing/v3/showcase.js');
  for (const key of ['aria-valuemax','aria-valuemin','aria-valuetext','aria-valuenow']) assert.ok(slider.includes(key));
});

test('the three routing decisions and the value rule are visible without scripting', () => {
  assert.doesNotMatch(home, /Token savings|#savings|Compare tokens|id="(?:savings|comparison|baseline|trend)"/i);
  const section = home.match(/<section [^>]*id="research"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.doesNotMatch(section, /<details| hidden/);
  assert.equal((section.match(/<figure/g) || []).length, 3);
  for (const page of [9,10,13]) assert.ok(section.includes('href="/fabius-as-a-system.pdf#page=' + page + '"'));
  assert.ok(section.includes('RESEARCH.md'));
  assert.ok(section.includes('id="value-check"'));
  assert.ok(section.includes('E[L | skip]') && section.includes('E[L | act]'));
  assert.equal(home.split('href="#research" class="navlink"').length, 3);
});

test('social cards use the same local image with a description on each page', () => {
  for (const [path, html] of pages) {
    const image = html.match(/property="og:image" content="([^"]+)"/)[1];
    assert.ok(image.startsWith(domain + '/assets/'), path);
    assert.ok(readFileSync(new URL('..' + new URL(image).pathname, import.meta.url)).length, image);
    assert.ok(html.includes('name="twitter:image" content="' + image + '"'), path);
    assert.match(html, /property="og:image:alt" content="[^"]+"/);
  }
});

test('the social image, logo and cache keys agree across the five pages and manifest', async () => {
  const { createHash } = await import('node:crypto');
  const bytes = path => readFileSync(new URL('..' + path, import.meta.url));
  const checkAsset = (url, size) => {
    const { pathname, searchParams } = new URL(url, domain);
    const file = bytes(pathname);
    assert.equal(searchParams.get('v'), createHash('sha256').update(file).digest('hex').slice(0, 10), url);
    if (size) {
      assert.equal(file.toString('ascii', 1, 4), 'PNG');
      assert.equal(file.readUInt32BE(16), size);
      assert.equal(file.readUInt32BE(20), size);
    }
  };
  const manifest = JSON.parse(read('/site.webmanifest'));
  assert.equal(manifest.description, entity(home, 'WebPage').description);
  for (const icon of manifest.icons.filter(i => i.type === 'image/png')) {
    checkAsset(icon.src, parseInt(icon.sizes));
  }
  const card = home.match(/property="og:image" content="([^"]+)"/)[1];
  assert.ok(read('/sitemap.xml').includes('<image:loc>' + card + '</image:loc>'));
  for (const [path, html] of pages) {
    const images = graph(html).filter(i => i['@type'] === 'ImageObject');
    const byRef = ref => images.find(i => i['@id'] === ref['@id']);
    const logo = byRef(entity(html, 'WebSite').image);
    const social = byRef(entity(html, 'WebPage').primaryImageOfPage);
    assert.equal(logo.url, domain + manifest.icons.find(i => i.sizes === '512x512').src);
    assert.equal(social.url, card, path);
    assert.equal(byRef(entity(html, 'SoftwareSourceCode').image).url, card);
    assert.ok(html.includes('property="og:image" content="' + card + '"'));
    for (const tag of ['og:image:alt', 'twitter:image:alt']) {
      assert.ok(html.includes('"' + tag + '" content="' + social.caption + '"'));
    }
    assert.ok(html.includes('href="/favicon.svg"') && html.includes('href="/favicon.ico"'));
    checkAsset(html.match(/rel="apple-touch-icon"[^>]*href="([^"]+)"/)[1], 180);
    checkAsset(html.match(/rel="manifest" href="([^"]+)"/)[1]);
    if (path !== '/') checkAsset(html.match(/href="(\/skills\.css\?v=[^"]+)"/)[1]);
  }
});

test('directory and reading guide links respect visible content and stable URLs', () => {
  const skills = pages.get('/skills');
  const list = entity(skills, 'TechArticle').mainEntity;
  const rows = [...skills.matchAll(/<dt><a href="#([^"]+)">([^<]+)<\/a><\/dt>/g)];
  assert.equal(list.numberOfItems, rows.length);
  assert.deepEqual(list.itemListElement.map(i => [i.position, i.name, i.url]),
    rows.map(([, id, name], i) => [i + 1, name, domain + '/skills#' + id]));
  for (const [, link] of read('/llms.txt').matchAll(/\]\((https:\/\/[^)]+)\)/g)) {
    const url = new URL(link);
    if (url.origin !== domain) continue;
    if (url.pathname.endsWith('.pdf')) { assert.ok(read('/sitemap.xml').includes(link)); continue; }
    const html = pages.get(url.pathname);
    assert.ok(html, link);
    if (url.hash) assert.ok(html.includes('id="' + url.hash.slice(1) + '"'), link);
  }
  assert.ok(home.includes('id="trials"'), 'legacy CHECKS.md link');
});
