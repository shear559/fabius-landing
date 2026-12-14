// Stable coordinates in a 960 × 960 field. The radius includes the feet,
// so the small beetles can still be picked individually on a phone.
function createNetwork() {
  let seed = 0xfab1;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const nodes = [], hubs = [], clusters = [], wires = [[], [], []];
  const tau = 2 * Math.PI;
  function link(a, b, weight) {
    if (a === b || a.neighbors.includes(b)) return;
    wires[weight].push(a, b);
    a.neighbors.push(b);
    b.neighbors.push(a);
  }
  function beetle(x, y, radius, shade, heading, parent, weight = 1) {
    const z = (parent ? parent.z * .65 : 0) + 33 * (random() - .5);
    const p = { x, y, z, radius, shade, heading, parent, neighbors: [], phase: random() * tau,
      dx: 0, dy: 0, vx: 0, vy: 0, pull: 0 };
    nodes.push(p);
    if (parent) link(p, parent, weight);
    return p;
  }

  // Two large beetles at the centre for the router and core, then the specialists.
  const locations = [
    [44,-26], [-55,23], [126,-107], [-85,-172], [218,34],
    [-157,-63], [45,198], [-53,121], [-215,96], [163,127],
    [36,-223], [-127,214], [228,-145], [-266,-37], [-8,-112]
  ];
  for (const [i, [x, y]] of locations.entries()) {
    const radius = i < 2 ? 41 - 7 * i : 22 + 5 * random();
    const hub = beetle(x, y, radius, i % 2 ? 0 : 4, (random() - .5) * 1.2);
    if (i) {
      link(hub, hubs[0], 2);
      if (i > 1) link(hub, hubs[1], 2);
      for (const other of hubs) if (random() < .3) link(hub, other, 1);
    }
    hubs.push(hub);
  }

  // Grow fans around nearby hubs. Unequal angles and lengths leave open
  // space between communities, with longer links crossing the centre.
  for (const [count, distance] of [[29,378], [21,283], [13,178]]) {
    const offset = random() * tau;
    for (let i = 0; i < count; i++) {
      const a = offset + (i + .45 * random()) * tau / count;
      const r = distance + 58 * (random() - .5);
      const x = r * Math.cos(a), y = r * Math.sin(a);
      const d2 = p => (p.x - x) ** 2 + (p.y - y) ** 2;
      const nearby = hubs.slice().sort((a, b) => d2(a) - d2(b));
      const hub = nearby[random() < .73 ? 0 : 1];
      const shade = Math.floor(random() * 4);
      const direction = a + (random() - .5) * 1.18;
      const base = beetle(x, y, 12.5 + 4 * random(), shade, direction + 1.57, hub);
      clusters.push(base);
      link(base, nearby[2], 0);
      if (random() < .6) link(base, hubs[i % 2], 0);
      for (const other of clusters) if (d2(other) < 146 ** 2 && random() < .6) link(base, other, 1);
      const spread = 1.43 + random() * 1.55;
      const span = Math.min(51 + random() * 25, 453 - r);
      const leaves = Math.max(4, Math.round(span * spread / 21));
      for (let j = 0; j < leaves; j++) {
        const angle = direction + spread * (j / (leaves - 1) - .5);
        const length = span * (.8 + random() * .26);
        const leaf = beetle(x + Math.cos(angle) * length, y + Math.sin(angle) * length,
          6.8 + random() * 2.5, shade, angle + Math.PI / 2, base);
        if (random() < .23) link(leaf, hub, 0);
      }
    }
  }
  for (let i = 0; i < 159; i++) {
    const hub = hubs[Math.floor(random() * hubs.length)];
    const a = random() * tau, r = 40 + 133 * Math.sqrt(random());
    const leaf = beetle(hub.x + Math.cos(a) * r, hub.y + Math.sin(a) * r,
      6.8 + random() * 2.65, Math.floor(random() * 4), a, hub, 0);
    link(leaf, hubs[Math.floor(random() * hubs.length)], 0);
    if (i % 3 === 0) link(leaf, hubs[i % 2], 0);
  }

  // Resolve collisions once before painting. Heavy hubs give way less
  // than leaves. Only compare neighbours in the same vertical strip.
  const sorted = nodes.slice();
  for (let pass = 0; pass < 18; pass++) {
    sorted.sort((a, b) => a.x - b.x);
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j], x = b.x - a.x, y = b.y - a.y;
        if (x > a.radius + 56) break;
        const gap = 1.13 * (a.radius + b.radius) + 4;
        if (x * x + y * y >= gap * gap) continue;
        const shift = (gap / Math.hypot(x, y) - 1) / (a.radius + b.radius);
        a.x -= x * shift * b.radius;
        a.y -= y * shift * b.radius;
        b.x += x * shift * a.radius;
        b.y += y * shift * a.radius;
      }
      const bound = (462 - a.radius) / Math.hypot(a.x, a.y);
      if (bound < 1) { a.x *= bound; a.y *= bound; }
    }
  }
  return { nodes, hubs, clusters, wires };
}

// Reuse the Fabius walker's SVG paths, leg joints and spiral. Small beetles
// share one sheet of animation frames. Large shells stay sharp at any zoom.
function beetlePainter(ctx, ink, lime, palette) {
  const template = document.getElementById('walking-beetle').content;
  const path = el => new Path2D(el.getAttribute('d'));
  const legs = [...template.querySelectorAll('.leg')].map(el => ({
    path: path(el), side: el.classList.contains('la') ? 1 : -1,
    x: parseFloat(el.style.getPropertyValue('--ox')), y: parseFloat(el.style.getPropertyValue('--oy'))
  }));
  const feelers = [...template.querySelectorAll('g:nth-child(2) path')].map(path);
  const neck = path(template.querySelector('ellipse + path'));
  const shell = path(template.querySelector('.wing-case'));
  const mark = path(document.querySelector('#emblem path'));

  function silhouette(pen, color, detail, phase) {
    pen.translate(-60, -75);
    pen.lineCap = pen.lineJoin = 'round';
    pen.lineWidth = detail ? 5.2 : 8.2;
    pen.fillStyle = pen.strokeStyle = color === lime ? ink : color;
    for (const leg of legs) {
      pen.save();
      pen.translate(leg.x, leg.y);
      pen.rotate(phase * leg.side);
      pen.translate(-leg.x, -leg.y);
      pen.stroke(leg.path);
      pen.restore();
    }
    for (const p of feelers) pen.stroke(p);
    pen.beginPath();
    pen.ellipse(60, 20, 13, 11, 0, 0, Math.PI * 2);
    pen.fill();
    pen.fill(neck);
    pen.fillStyle = color;
    pen.fill(shell);
    pen.stroke(shell);
    if (!detail) pen.globalAlpha = .47;
    pen.strokeStyle = color === lime ? ink : color === ink ? lime : '#fff';
    pen.lineWidth = detail ? 3 : 5;
    pen.beginPath();
    pen.moveTo(60, 49);
    pen.lineTo(60, 68);
    pen.moveTo(60, 115);
    pen.lineTo(60, 137);
    pen.stroke();
    pen.translate(60, 92);
    pen.scale(.67, .67);
    pen.translate(-50, -50);
    pen.lineWidth = detail ? 7.8 : 9;
    pen.lineJoin = 'miter';
    pen.lineCap = 'square';
    pen.stroke(mark);
  }

  const sheet = document.createElement('canvas');
  const tile = 36, directions = 32, steps = 4;
  sheet.width = directions * tile;
  sheet.height = palette.length * steps * tile;
  const pen = sheet.getContext('2d');
  for (const [row, color] of palette.entries()) {
    for (let step = 0; step < steps; step++) {
      for (let i = 0; i < directions; i++) {
        pen.save();
        pen.translate((i + .5) * tile, (row * steps + step + .5) * tile);
        pen.rotate(i * Math.PI * 2 / directions);
        pen.scale(tile / 176, tile / 176);
        silhouette(pen, color, false, .17 * Math.sin(step * Math.PI / 2));
        pen.restore();
      }
    }
  }

  return function paint(p, time, zoom = 1) {
    const angle = p.heading + .14 * Math.sin(time * 1.4 + p.phase);
    const gait = time * 1.3 + p.phase;
    const radius = p.size * zoom;
    if (radius < 19) {
      const column = (Math.round(angle * directions / (2 * Math.PI)) + directions) % directions;
      const row = p.shade * steps + Math.floor(gait * steps) % steps;
      const side = radius * 176 / 60;
      ctx.drawImage(sheet, column * tile, row * tile, tile, tile,
        p.px - side / 2, p.py - side / 2, side, side);
      return;
    }
    ctx.save();
    ctx.translate(p.px, p.py);
    ctx.rotate(angle);
    ctx.scale(radius / 60, radius / 60);
    const glow = ctx.createRadialGradient(0, 0, 30, 0, 0, 90);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(1, '#ffffff00');
    ctx.fillStyle = glow;
    ctx.fillRect(-90, -90, 180, 180);
    silhouette(ctx, palette[p.shade], true, .165 * Math.sin(gait * 2 * Math.PI));
    ctx.restore();
  };
}

function animateGraph(canvas, ctx) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const stage = canvas.parentElement;
  const swarm = document.getElementById('swarm');
  const style = getComputedStyle(stage);
  const token = name => style.getPropertyValue('--' + name).trim();
  const ink = token('film-ink'), lime = token('film-lime'), forest = token('film-green');
  const palette = [ink, token('film-leaf'), forest, token('primary'), lime];
  const { nodes, hubs, clusters, wires } = createNetwork();
  const paintBeetle = beetlePainter(ctx, ink, lime, palette);
  const layers = [
    { pairs: wires[0], color: ink + '44', width: 1.1 },
    { pairs: wires[1], color: ink + '84', width: 1.4 },
    { pairs: wires[2], color: forest + 'b2', width: 1.94 }
  ];
  let pointer = null, activation = null, held = null, returning = false;
  let visible = !('IntersectionObserver' in window), frame = null, last = 0, time = 0;
  let tiltX = 0, tiltY = 0, stageScale = 0;
  let samples = Math.max(2, Math.min(2.6, window.devicePixelRatio || 1)), slowFrames = 0;

  function resize() {
    const width = stage.clientWidth;
    const pixels = Math.min(1350, Math.round(width * samples));
    if (!width || (width / 960 === stageScale && pixels === canvas.width)) return;
    stageScale = width / 960;
    canvas.width = canvas.height = pixels;
    ctx.setTransform(pixels / 960, 0, 0, pixels / 960, 0, 0);
    render(project(0));
    stage.querySelector('.mind-sketch')?.remove();
  }

  function project(elapsed) {
    const easing = 1 - Math.exp(-5 * elapsed);
    tiltX += ((pointer ? (pointer.x - 480) / 2500 : 0) - tiltX) * easing;
    tiltY += ((pointer ? (480 - pointer.y) / 2500 : 0) - tiltY) * easing;
    const yaw = .135 * Math.sin(time * .51) + tiltX;
    const pitch = .10 * Math.sin(time * .62) + tiltY;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    const angle = .115 * Math.sin(time * .25);
    const ca = Math.cos(angle), sa = Math.sin(angle);
    for (const p of nodes) {
      const flow = Math.sin(p.phase + time * 1.17);
      const z = p.z * cy - p.x * sy;
      const perspective = 1 + z / 3800 + flow * .0035;
      const x = p.x * cy + p.z * sy, y = p.y * cx - z * sx;
      p.px = 480 + (x * ca - y * sa) * perspective + 2.1 * flow;
      p.py = 480 + (y * ca + x * sa) * perspective + 2.1 * Math.cos(p.phase - time);
      p.size = p.radius * perspective;
    }
    spring(elapsed);
    const focus = held?.source || (pointer && nearest(pointer, 12 / stageScale));
    // Leave room for a picked shell while its neighbours move with the drag.
    if (held?.moving) {
      for (const p of nodes) {
        if (p === focus) continue;
        const x = p.px - focus.px, y = p.py - focus.py;
        const gap = Math.max(36, focus.size * 1.16) + p.size + 6;
        const d = Math.hypot(x, y);
        if (d >= gap || !d) continue;
        const bound = p.size * 1.35;
        p.px = Math.max(bound, Math.min(960 - bound, focus.px + x * gap / d));
        p.py = Math.max(bound, Math.min(960 - bound, focus.py + y * gap / d));
      }
    }
    return focus;
  }

  function nearest(point, radius) {
    let best = radius ** 2, result = null;
    for (const p of nodes) {
      const distance = (p.px - point.x) ** 2 + (p.py - point.y) ** 2;
      if (distance < best) { result = p; best = distance; }
    }
    return result;
  }

  function light(x, y, radius, intensity) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, lime);
    gradient.addColorStop(.3, lime + 'ae');
    gradient.addColorStop(1, lime + '00');
    ctx.globalAlpha = intensity;
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  function branch(source, reach, power) {
    ctx.globalAlpha = power;
    ctx.strokeStyle = lime;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (const end of source.neighbors) {
      ctx.moveTo(source.px, source.py);
      ctx.lineTo(source.px + (end.px - source.px) * reach, source.py + (end.py - source.py) * reach);
    }
    ctx.stroke();
    light(source.px, source.py, source.size * 2.3, power);
  }

  function signal(a, b, t) {
    const x = a.px + (b.px - a.px) * t, y = a.py + (b.py - a.py) * t;
    const tail = ctx.createLinearGradient(a.px, a.py, x, y);
    tail.addColorStop(0, lime + '00');
    tail.addColorStop(1, lime);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(x, y);
    ctx.stroke();
    light(x, y, 22, .9);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = forest;
    ctx.stroke();
  }

  // A spark travels along a real edge, then lights the entire fan on arrival.
  function pulse(index) {
    const phase = time * .64 + index * .23;
    const step = Math.floor(phase);
    const base = clusters[(index * 41 + step * 17) % clusters.length];
    const t = phase - step;
    if (t < .6) signal(base.parent, base, t / .6);
    else branch(base, Math.min(1, (t - .6) * 6), (1 - t) * 2.5);
  }

  function tapWave() {
    const { path, start } = activation;
    const travel = .19;
    const seconds = time - start;
    const step = Math.floor(seconds / travel);
    if (step < path.length - 1) {
      signal(path[step], path[step + 1], seconds / travel - step);
      return;
    }
    const hub = path[path.length - 1];
    const age = (seconds - (path.length - 1) * travel) / 1.45;
    if (age >= 1) { activation = null; return; }
    branch(hub, Math.min(1, age * 2.5), 1 - age);
    if (age <= .4) return;
    const t = (age - .4) / .6;
    for (const next of hub.neighbors) {
      if (next.parent === hub && next.neighbors.some(n => n.parent === next)) {
        branch(next, Math.sqrt(t), .85 * Math.sin(Math.PI * t));
      }
    }
  }

  function render(focus) {
    const age = activation ? time - activation.start : Infinity;
    const selected = focus || (age < 1.15 ? activation.path[0] : null);
    const strength = focus ? 1 : Math.max(0, Math.min(1, (1.15 - age) * 4));
    ctx.globalAlpha = 1 - .42 * strength;
    ctx.clearRect(0, 0, 960, 960);
    const weight = stageScale < .5 ? 1.26 : 1;
    ctx.lineCap = 'butt';
    for (const { color, width, pairs } of layers) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * weight;
      for (let start = 0; start < pairs.length; start += 512) {
        const end = Math.min(start + 512, pairs.length);
        ctx.beginPath();
        for (let i = start; i < end; i += 2) {
          const a = pairs[i], b = pairs[i + 1];
          ctx.moveTo(a.px, a.py);
          ctx.lineTo(b.px, b.py);
        }
        ctx.stroke();
      }
    }
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) pulse(i);
    if (activation) tapWave();
    if (selected) {
      if (selected.parent?.parent) branch(selected.parent, 1, .8 * strength);
      branch(selected, 1, strength);
    }
    ctx.globalAlpha = 1;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const p = nodes[i];
      if (p === selected) continue;
      if (selected) {
        const related = selected.neighbors.includes(p) || (selected.parent && selected.parent === p.parent);
        ctx.globalAlpha = related ? 1 : 1 - .43 * strength;
      }
      paintBeetle(p, time);
    }
    if (selected) {
      ctx.globalAlpha = 1;
      const gap = Math.min(selected.px, selected.py, 960 - selected.px, 960 - selected.py);
      const zoom = Math.max(1, Math.min(Math.max(1.15, 36 / selected.size), gap / (selected.size * 1.3)));
      paintBeetle(selected, time, 1 + (zoom - 1) * strength);
    }
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30 - 1) return;
    const elapsed = last ? Math.min((now - last) / 1000, .1) : 0;
    time += elapsed;
    last = now;
    // Keep all connections on slow devices. Trim supersampling only after
    // sustained missed frames, so a single layout or scroll never changes it.
    if (samples > 2) {
      slowFrames = Math.max(0, slowFrames + (elapsed > .046 ? 1 : -1));
      if (slowFrames >= 12) {
        samples = 2;
        resize();
        return;
      }
    }
    render(project(elapsed));
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * 960 / rect.width,
      y: (event.clientY - rect.top) * 960 / rect.height
    };
  }
  // A pulled beetle carries its immediate neighbours with it. A weaker
  // second hop moves the rest of its fan. Release springs back to rest.
  function pull(event) {
    if (frame === null || held || event.button !== 0 || event.isPrimary === false) return;
    const start = point(event);
    const source = nearest(start, 14 / stageScale);
    if (!source) return;
    held = { id: event.pointerId, source, start, moving: false, x: source.px, y: source.py };
    stage.setPointerCapture(event.pointerId);
  }

  function move(event) {
    if (frame === null) return;
    const p = point(event);
    if (!held) {
      if (event.pointerType !== 'touch') pointer = p;
      return;
    }
    if (event.pointerId !== held.id) return;
    if (!held.moving) {
      if (Math.hypot(p.x - held.start.x, p.y - held.start.y) * stageScale < 4) return;
      held.moving = true;
      stage.setAttribute('data-dragging', '');
      activation = null;
      for (const node of nodes) node.pull = 0;
      for (const first of held.source.neighbors) {
        for (const second of first.neighbors) second.pull = .085;
      }
      for (const first of held.source.neighbors) first.pull = .31;
      held.source.pull = 1;
    }
    const limit = Math.min(1, 422 / Math.hypot(p.x - 480, p.y - 480));
    held.x = 480 + (p.x - 480) * limit;
    held.y = 480 + (p.y - 480) * limit;
  }

  function spring(dt) {
    if (!held?.moving && !returning) return;
    const dx = held?.moving ? held.x - held.source.px : 0;
    const dy = held?.moving ? held.y - held.source.py : 0;
    returning = false;
    for (const p of nodes) {
      if (!p.pull && !p.dx && !p.dy) continue;
      if (held?.moving && held.source === p) {
        p.dx = dx;
        p.dy = dy;
        p.vx = p.vy = 0;
      } else {
        // Substeps keep damping stable even when the browser drops a frame.
        for (let left = dt; left > 0; left -= .016) {
          const h = Math.min(.016, left);
          p.vx += ((p.pull * dx - p.dx) * 185 - 20 * p.vx) * h;
          p.vy += ((p.pull * dy - p.dy) * 185 - 20 * p.vy) * h;
          p.dx += p.vx * h;
          p.dy += p.vy * h;
        }
      }
      if (Math.abs(p.dx) + Math.abs(p.dy) + Math.abs(p.vx) + Math.abs(p.vy) < .08 && !held?.moving) {
        p.dx = p.dy = p.vx = p.vy = p.pull = 0;
        continue;
      }
      returning = true;
      const bound = p.size * 1.35;
      p.px = Math.max(bound, Math.min(960 - bound, p.px + p.dx));
      p.py = Math.max(bound, Math.min(960 - bound, p.py + p.dy));
    }
  }

  function release() {
    held = pointer = null;
    stage.removeAttribute('data-dragging');
  }
  stage.addEventListener('pointerdown', pull);
  stage.addEventListener('pointermove', move, { passive: true });
  stage.addEventListener('pointerleave', () => { pointer = null; });
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);
  stage.addEventListener('pointerup', event => {
    if (frame === null || event.button !== 0 || (held && held.id !== event.pointerId)) return;
    const source = held?.source || nearest(point(event), 20 / stageScale);
    release();
    if (!source) return;
    const path = [source];
    for (let p = source.parent; p; p = p.parent) path.push(p);
    activation = { path, start: time };
  }, { passive: true });

  function sync() {
    const paused = !visible || document.hidden || reduced.matches || connection?.saveData ||
      document.body.dataset.motion === 'paused';
    stage.toggleAttribute('data-still', paused);
    swarm?.toggleAttribute('data-still', !!connection?.saveData);
    if (paused) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      last = 0;
      slowFrames = 0;
      release();
      activation = null;
      if (returning) {
        for (const p of nodes) p.dx = p.dy = p.vx = p.vy = p.pull = 0;
        returning = false;
        render(project(0));
      }
    } else if (frame === null) {
      frame = requestAnimationFrame(draw);
    }
  }

  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize', resize);
  document.addEventListener('fabius:motion', sync);
  connection?.addEventListener?.('change', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(stage);
  }
  sync();
}

const graph = document.querySelector('.mind-graph');
const context = graph?.getContext('2d');
if (context) animateGraph(graph, context);

// Center the router on load and rotation, leaving manual pans intact at the same width.
const mapViewport = document.querySelector('.smap-wrap');
if (mapViewport) {
  let previousWidth;
  const centerRouter = () => {
    const width = mapViewport.clientWidth;
    if (width === previousWidth) return;
    previousWidth = width;
    mapViewport.scrollLeft = (mapViewport.scrollWidth - width) / 2;
  };
  centerRouter();
  if ('ResizeObserver' in window) new ResizeObserver(centerRouter).observe(mapViewport);
  else window.addEventListener('resize', centerRouter);
}

// Open reference material for an incoming link before the browser positions its target.
function revealSection(hash) {
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  let fold = target.closest('details');
  let opened = false;
  while (fold) {
    if (!fold.open) {
      fold.open = true;
      opened = true;
    }
    fold = fold.parentElement?.closest('details');
  }
  if (opened) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
}

revealSection(location.hash);
window.addEventListener('hashchange', () => revealSection(location.hash));
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[href^="#"]');
  if (link && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    revealSection(link.hash);
  }
});
