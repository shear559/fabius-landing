/* fabius — landing interactions. Progressive enhancement, reduced-motion aware. */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ── nav: frosted on scroll ─────────────────────────────── */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ── mobile menu ────────────────────────────────────────── */
  const toggle = $('#navToggle'), menu = $('#mobileMenu');
  const setMenu = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
    menu.hidden = !open;
    if (!open && menu.contains(document.activeElement)) toggle.focus();
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  matchMedia('(min-width:901px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* ── copy buttons ───────────────────────────────────────── */
  $$('[data-copy]').forEach((box, i) => {
    const btn = $('.copy', box);
    if (!btn) return;
    const commands = box.dataset.copy;
    const label = btn.textContent;
    const feedback = document.createElement('div');
    feedback.className = 'copy-feedback';
    const status = document.createElement('p');
    status.className = 'copy-status';
    status.id = `copy-status-${i}`;
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    const manual = document.createElement('textarea');
    manual.className = 'copy-manual';
    manual.readOnly = true;
    manual.hidden = true;
    manual.wrap = 'off';
    manual.rows = commands.split('\n').length;
    manual.value = commands;
    manual.setAttribute('aria-label', 'Commands for manual copy');
    manual.setAttribute('aria-describedby', status.id);
    feedback.append(status, manual);
    if (box.classList.contains('hero-cmd')) box.insertAdjacentElement('afterend', feedback);
    else box.append(feedback);
    btn.setAttribute('aria-describedby', status.id);
    let pending = false, resetTimer;
    const selectForCopy = (message) => {
      manual.hidden = false;
      manual.focus({ preventScroll: true });
      manual.select();
      manual.setSelectionRange(0, commands.length);
      status.textContent = `${message} The commands below are selected. Press Ctrl+C or Command+C, or use your device’s Copy action.`;
      btn.textContent = label;
    };
    btn.addEventListener('click', async () => {
      if (pending) return;
      pending = true;
      clearTimeout(resetTimer);
      btn.classList.remove('done');
      btn.setAttribute('aria-disabled', 'true');
      btn.textContent = 'Copying…';
      status.textContent = '';
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
          selectForCopy('Automatic copy is unavailable.');
          return;
        }
        await navigator.clipboard.writeText(commands);
        manual.hidden = true;
        status.textContent = 'Commands copied to clipboard.';
        btn.textContent = 'Copied';
        btn.classList.add('done');
        resetTimer = setTimeout(() => { btn.textContent = label; btn.classList.remove('done'); }, 1600);
      } catch (error) {
        selectForCopy('Automatic copy failed.');
      } finally {
        pending = false;
        btn.removeAttribute('aria-disabled');
      }
    });
  });

  /* ── scroll reveals ─────────────────────────────────────── */
  const revealTargets = $$(
    '.sec-head, .ladder-fig, .text-link, ' +
    '.formula-band, .gate-fig, .math-work, .rloop, .rescard, ' +
    '.research-copy, .research-pts li, .core-in, ' +
    '.install-terminal, .install-points li'
  );
  if (!reduce && 'IntersectionObserver' in window) {
    // orchestrated stagger: grouped items cascade by their position within the group.
    // grids cascade row-wise (modulo columns) so nothing waits more than ~2 steps.
    revealTargets.forEach((el) => {
      el.classList.add('reveal');
      const sibs = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      let i = 0;
      if (el.matches('.install-points li')) i = Math.min(sibs, 3);
      else if (el.matches('.research-pts li')) i = Math.min(sibs, 3);
      if (i) el.style.setProperty('--reveal-i', i);
    });
    const revealOne = (el) => {
      if (el.classList.contains('in')) return;
      el.classList.add('in');
      el.addEventListener('transitionend', () => el.classList.add('done'), { once: true });
      setTimeout(() => el.classList.add('done'), 1200);
    };
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        revealOne(en.target);
        obs.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    revealTargets.forEach((el) => io.observe(el));
    // WebKit can coalesce IntersectionObserver work during very fast programmatic
    // scrolling. A lightweight viewport probe keeps the experience deterministic,
    // while the timeout is the final content-visibility backstop.
    let revealTick = false;
    const revealVisible = () => {
      revealTick = false;
      revealTargets.forEach((el) => {
        if (el.classList.contains('in')) return;
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight * 0.92 && r.bottom > 0) {
          revealOne(el);
          io.unobserve(el);
        }
      });
    };
    addEventListener('scroll', () => {
      if (revealTick) return;
      revealTick = true;
      setTimeout(revealVisible, 24);
    }, { passive: true });
    setTimeout(revealVisible, 350);
    setTimeout(() => revealTargets.forEach(revealOne), 4500);
  }

  /* ── living walkers (sakana-style beetles crossing the field) ── */
  const beetle = $('#walking-beetle').content.firstElementChild;
  const buildWalkers = (stage, configs) => {
    if (!stage) return;
    const frag = document.createDocumentFragment();
    configs.forEach((c, i) => {
      const w = document.createElement('div');
      // legs are imperceptible below ~52px — skip their two keyframe animations there
      w.className = 'walker' + (c.dir < 0 ? ' rtl' : '') + (c.size < 52 ? ' no-legs' : '');
      // --x parks the walker at a scattered resting spot under prefers-reduced-motion,
      // where the crossing animation is off and every walker would otherwise pile up at left:0
      let x = ((c.lane * 1.7 + c.size * 2.3) % 88) + 4;
      // the core band's text column runs down its middle: park its walkers in the outer quarters
      if (stage.id === 'coreWalk') x = x < 50 ? x * .45 : 76 + (x - 50) * .4;
      w.style.cssText = `--lane:${c.lane}%;--size:${c.size}px;--dur:${c.dur}s;--delay:${c.delay}s;--op:${c.op};--bd:${c.bob}s;--x:${x.toFixed(1)}%`;
      if (c.leg) w.style.setProperty('--ld', `${c.leg}s`);
      if (stage.id === 'coreWalk') {
        // On narrow screens the static artwork rests in two rows in the band margins.
        const column = Math.floor(i / 2);
        const columns = Math.ceil(configs.length / 2);
        w.style.setProperty('--rest-x', `${(column + .5) * 100 / columns}%`);
      }
      if (c.color) w.style.color = c.color;
      const body = document.createElement('div');
      body.className = 'walker-bob';
      body.appendChild(beetle.cloneNode(true));
      w.appendChild(body);
      frag.appendChild(w);
    });
    stage.appendChild(frag);
  };
  // The large silhouettes cross slowly. Smaller beetles pass behind them.
  // Negative delays scatter both layers across the opening on first paint.
  buildWalkers($('#swarm'), [
    { lane: 5,  size: 74, dur: 38, delay: -17, op: .40, dir: 1,  bob: 1.9, leg: .74, color: '#76b900' },
    { lane: 78, size: 82, dur: 36, delay: -17, op: .44, dir: -1, bob: 2.1, leg: .82 },
    { lane: 43, size: 56, dur: 26, delay: -22, op: .34, dir: 1,  bob: 1.6, leg: .64, color: '#76b900' },
    { lane: 2,  size: 22, dur: 14, delay: -4,  op: .34, dir: 1,  bob: .9 },
    { lane: 15, size: 28, dur: 17, delay: -13, op: .38, dir: 1,  bob: 1.1 },
    { lane: 28, size: 18, dur: 11, delay: -6,  op: .34, dir: -1, bob: .8 },
    { lane: 36, size: 21, dur: 16, delay: -14, op: .34, dir: -1, bob: .8 },
    { lane: 51, size: 24, dur: 13, delay: -9,  op: .42, dir: -1, bob: 1.1 },
    { lane: 58, size: 30, dur: 19, delay: -9,  op: .43, dir: 1,  bob: 1.1 },
    { lane: 66, size: 22, dur: 12, delay: -2,  op: .35, dir: 1,  bob: .8 },
    { lane: 76, size: 20, dur: 14, delay: -3,  op: .38, dir: -1, bob: .9 },
    { lane: 86, size: 23, dur: 15, delay: -12, op: .40, dir: -1, bob: 1 },
    { lane: 92, size: 28, dur: 16, delay: -13, op: .42, dir: 1,  bob: .9 },
    { lane: 55, size: 54, dur: 23, delay: -5,  op: .41, dir: -1, bob: 1.5, leg: .56 },
    { lane: 69, size: 61, dur: 25, delay: -16, op: .44, dir: 1, bob: 1.6, leg: .62 },
    { lane: 82, size: 52, dur: 21, delay: -15, op: .40, dir: -1, bob: 1.4, leg: .55 }
  ]);
  const coreWalk = [
    { lane: 20, size: 84, dur: 28, delay: -6, op: .82, dir: 1,  bob: 1.8, leg: .72, color: '#a5d65a' },
    { lane: 68, size: 52, dur: 21, delay: -11, op: .66, dir: -1, bob: 1.5, leg: .6,  color: '#76b900' },
    { lane: 44, size: 20, dur: 3.6, delay: -2, op: .6,  dir: 1,  bob: .46, color: '#c9ef7e' },
    { lane: 86, size: 16, dur: 2.8, delay: -1, op: .55, dir: -1, bob: .4,  color: '#8ccb2e' },
    { lane: 34, size: 18, dur: 3,   delay: -3, op: .55, dir: 1,  bob: .42, color: '#a5d65a' },
    { lane: 58, size: 14, dur: 2.4, delay: -1, op: .5,  dir: -1, bob: .38, color: '#c9ef7e' },
    { lane: 78, size: 18, dur: 3.2, delay: -2, op: .5,  dir: 1,  bob: .44, color: '#8ccb2e' },
    { lane: 14, size: 16, dur: 2.6, delay: -1, op: .52, dir: -1, bob: .4,  color: '#a5d65a' },
    { lane: 50, size: 14, dur: 2.3, delay: -3, op: .48, dir: 1,  bob: .36, color: '#c9ef7e' },
    { lane: 10, size: 9,  dur: 12, delay: -8, op: .52, dir: 1,  bob: .7, color: '#c9ef7e' },
    { lane: 29, size: 11, dur: 15, delay: -4, op: .48, dir: -1, bob: .8, color: '#a5d65a' },
    { lane: 73, size: 8,  dur: 11, delay: -6, op: .5,  dir: 1,  bob: .7, color: '#c9ef7e' },
    { lane: 91, size: 12, dur: 14, delay: -9, op: .46, dir: -1, bob: .8, color: '#8ccb2e' },
    { lane: 7,  size: 96, dur: 41, delay: -24, op: .57, dir: -1, bob: 2.2, leg: .86, color: '#a5d65a' },
    { lane: 76, size: 64, dur: 35, delay: -16, op: .5, dir: 1, bob: 1.9, leg: .78, color: '#76b900' },
  ];
  // defer the lower swarm DOM build off the critical path → smoother first paint / input
  const buildCore = () => buildWalkers($('#coreWalk'), coreWalk);
  if ('requestIdleCallback' in window) requestIdleCallback(buildCore, { timeout: 700 });
  else setTimeout(buildCore, 150);

  /* ── install tabs — roving tabindex, arrow keys, hidden panels ── */
  $$('#install [role="tablist"]').forEach((list) => {
    const tabs = $$('[role="tab"]', list);
    if (!tabs.length) return;
    const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const select = (i, focus) => {
      tabs.forEach((t, j) => {
        const on = i === j;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (panels[j]) panels[j].hidden = !on;
      });
      if (focus) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(i));
      t.addEventListener('keydown', (e) => {
        let n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); select(n, true); }
      });
    });
    // Platform links reveal the matching setup before their native anchor scroll.
    $$('[data-install-target]').forEach((link) => {
      const index = tabs.findIndex((tab) => tab.id === link.dataset.installTarget);
      if (index < 0) return;
      link.addEventListener('click', (event) => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        select(index);
        // The anchor's default action moves focus; restore it on the selected tab.
        requestAnimationFrame(() => {
          if (!panels[index]?.hidden) tabs[index].focus({ preventScroll: true });
        });
      });
    });
  });

  /* ── active section in nav ──────────────────────────────── */
  const links = $$('.nav-links a');
  if (links.length && 'IntersectionObserver' in window) {
    const sections = new Map();
    for (const link of links) {
      const section = document.getElementById(link.hash.slice(1));
      if (section) sections.set(section, link);
    }
    const visible = new Set();
    const spy = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      const current = Array.from(sections.keys()).find(section => visible.has(section));
      for (const [section, link] of sections) {
        if (section === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    for (const section of sections.keys()) spy.observe(section);
  }
})();

/* ── the system map: router → lean core → 13 available skills → shared result, drawn as a
   curved fan with packets flowing along the connectors — the system-map
   fan view. Connectors draw in on scroll, then the packets flow.
   Reduced-motion: fully drawn, static, no packets. */
(() => {
  'use strict';
  const svg = document.getElementById('sysmapSvg');
  if (!svg) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (t, a = {}, kids = []) => {
    const n = document.createElementNS(NS, t);
    for (const k in a) { if (k === 'text') n.textContent = a[k]; else n.setAttribute(k, a[k]); }
    (Array.isArray(kids) ? kids : [kids]).forEach((c) => c && n.appendChild(c));
    return n;
  };
  const LAYERS = [
    ['disciplina', 'process', '#76b900'], ['decor', 'design', '#9ade2b'], ['cohors', 'agents', '#5e9400'],
    ['archivum', 'memory', '#8ccb2e'], ['mercatus', 'go-to-market', '#76b900'], ['praesidium', 'security', '#9ade2b'],
    ['ludus', 'games', '#5e9400'], ['catena', 'on-chain · seal', '#8ccb2e'], ['machina', 'automation', '#76b900'],
    ['scientia', 'science', '#9ade2b'], ['doctrina', 'AI/ML eng.', '#5e9400'], ['fortuna', 'markets', '#8ccb2e'],
    ['concilium', 'council', '#76b900'],
  ];
  const W = 1280, n = LAYERS.length;
  const router = { cx: 640, cy: 52, w: 252, h: 56 };
  const core = { cx: 640, cy: 178, w: 300, h: 56 };
  const spine = { cx: 640, cy: 558, w: 346, h: 54 };
  const LY = 378, LW = 88, LH = 70, MG = 56, SPAN = W - MG * 2;
  const lx = (i) => MG + SPAN * i / (n - 1);

  const defs = mk('defs');
  defs.appendChild(mk('marker', { id: 'smArrow', viewBox: '0 0 10 10', refX: 8.5, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' },
    mk('path', { d: 'M0 0 L10 5 L0 10 z', class: 'smap-arrow' })));
  svg.appendChild(defs);
  const gLink = mk('g'), gDot = mk('g', { class: 'smap-dots' }), gNode = mk('g');
  svg.appendChild(gLink); svg.appendChild(gDot); svg.appendChild(gNode);

  const paths = [];
  const link = (d, id, trunk) => {
    const p = mk('path', { d, id, class: 'smap-link' + (trunk ? ' sm-trunk' : ''), 'marker-end': 'url(#smArrow)' });
    gLink.appendChild(p); paths.push(p);
  };
  const cBot = core.cy + core.h / 2, sTop = spine.cy - spine.h / 2;
  link(`M${router.cx} ${router.cy + router.h / 2} L${core.cx} ${core.cy - core.h / 2 - 2}`, 'sm-disp', true);
  LAYERS.forEach((_, i) => link(`M${core.cx} ${cBot} C ${core.cx} ${cBot + 78} ${lx(i)} ${LY - LH / 2 - 78} ${lx(i)} ${LY - LH / 2 - 2}`, `sm-o${i}`));
  LAYERS.forEach((_, i) => link(`M${lx(i)} ${LY + LH / 2} C ${lx(i)} ${LY + LH / 2 + 78} ${spine.cx} ${sTop - 61} ${spine.cx} ${sTop - 2}`, `sm-i${i}`));
  link(`M${spine.cx} ${spine.cy + spine.h / 2} L${spine.cx} 672`, 'sm-end', true);

  const node = (cx, cy, w, h, cls, name, sub, acc, iconId) => {
    const g = mk('g', { class: 'smap-node ' + cls, transform: `translate(${cx - w / 2} ${cy - h / 2})` });
    if (acc) g.setAttribute('style', `--acc:${acc}`);
    g.appendChild(mk('rect', { width: w, height: h, rx: 13 }));
    if (iconId) { // layer nodes carry their skill's beetle, stacked above the name
      const use = mk('use', { class: 'smap-ic', href: '#' + iconId, x: w / 2 - 11, y: 9, width: 22, height: 24 });
      use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#' + iconId);
      g.appendChild(use);
      g.appendChild(mk('text', { class: 'smap-name', x: w / 2, y: h - 25, text: name }));
      g.appendChild(mk('text', { class: 'smap-sub', x: w / 2, y: h - 12, text: sub }));
    } else {
      g.appendChild(mk('text', { class: 'smap-name', x: w / 2, y: h / 2 - 3, text: name }));
      g.appendChild(mk('text', { class: 'smap-sub', x: w / 2, y: h / 2 + 12, text: sub }));
    }
    gNode.appendChild(g);
  };
  node(router.cx, router.cy, router.w, router.h, 'smap-router', 'fabius — router', 'select relevant skills');
  node(core.cx, core.cy, core.w, core.h, 'smap-core', 'fabius-parcus — core', 'scope · effort · stop condition');
  LAYERS.forEach(([name, sub, acc], i) => node(lx(i), LY, LW, LH, 'smap-layer', name, sub, acc, 'bug-' + name));
  node(spine.cx, spine.cy, spine.w, spine.h, 'smap-spine', 'one checked result', 'tools · evidence · approved memory');

  // Trace only the two connections of the specialist under the pointer.
  for (const [i, layer] of svg.querySelectorAll('.smap-layer').entries()) {
    const edges = [svg.querySelector('#sm-o' + i), svg.querySelector('#sm-i' + i)];
    const trace = on => edges.forEach(edge => edge.classList.toggle('highlight', on));
    layer.addEventListener('pointerenter', event => trace(event.pointerType !== 'touch'));
    layer.addEventListener('pointerleave', () => trace(false));
  }

  const lab = (x, y, t) => gNode.appendChild(mk('text', { class: 'smap-lab', x, y, text: t }));
  lab(710, 118, 'routes'); lab(300, cBot + 54, 'available specialists'); lab(710, 632, 'verify and remember');

  if (!RM) paths.forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });

  const flow = () => {
    paths.forEach((p, i) => {
      const dot = mk('circle', { r: 3.4, class: 'smap-dot' });
      const mp = mk('mpath', { href: '#' + p.id });
      mp.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#' + p.id); // WebKit/older Safari
      dot.appendChild(mk('animateMotion', { dur: (2 + (i % 5) * 0.28).toFixed(2) + 's', begin: (-i * 0.17).toFixed(2) + 's', repeatCount: 'indefinite', calcMode: 'linear' }, mp));
      gDot.appendChild(dot);
    });
    svg.classList.add('flowing');
  };
  const run = () => {
    if (!RM) paths.forEach((p, i) => { p.style.transition = `stroke-dashoffset 1.1s cubic-bezier(.4,0,.2,1) ${(i * 0.028).toFixed(2)}s`; p.style.strokeDashoffset = '0'; });
    svg.classList.add('in');
    if (!RM) setTimeout(flow, 1500);
  };
  if (RM || !('IntersectionObserver' in window)) { run(); return; }
  const io = new IntersectionObserver((es, o) => { es.forEach((e) => { if (e.isIntersecting) { run(); o.disconnect(); } }); }, { threshold: 0.2 });
  io.observe(svg);
})();
