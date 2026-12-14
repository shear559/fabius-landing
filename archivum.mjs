import { createNetwork } from './graph-physics.mjs?v=20261214-touch';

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
  const stillMode = () => reduced.matches || !!connection?.saveData;
  const network = createNetwork(stillMode());
  const { nodes, wires, bridges } = network;
  const paintBeetle = beetlePainter(ctx, ink, lime, palette);
  const layers = [
    { edges: wires[0], color: ink + '4d', width: 1.15 },
    { edges: wires[1], color: ink + '88', width: 1.46 },
    { edges: wires[2], color: forest + 'b2', width: 1.94 }
  ];
  let pointer = null, activation = null, held = null, hover = null;
  let activeUntil = 0;
  let visible = !('IntersectionObserver' in window), frame = null, last = 0;
  let time = network.time, stageScale = 0;
  let samples = Math.max(2, Math.min(2.6, window.devicePixelRatio || 1)), slowFrames = 0;

  function resize() {
    const width = stage.clientWidth;
    const pixels = Math.min(1350, Math.round(width * samples));
    if (!width || (width / 960 === stageScale && pixels === canvas.width)) return;
    stageScale = width / 960;
    canvas.width = canvas.height = pixels;
    ctx.setTransform(pixels / 960, 0, 0, pixels / 960, 0, 0);
    render();
    stage.querySelector('.mind-sketch')?.remove();
  }

  function nearest(point, radius) {
    let best = Infinity, result = null;
    for (const p of nodes) {
      const distance = (p.px - point.x) ** 2 + (p.py - point.y) ** 2;
      if (distance < best && distance <= Math.max(radius, p.size) ** 2) { result = p; best = distance; }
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
      segment(source, end, reach);
    }
    ctx.stroke();
    light(source.px, source.py, source.size * 2.3, power);
  }

  function signal(a, b, t, size = 1) {
    const x = a.px + (b.px - a.px) * t, y = a.py + (b.py - a.py) * t;
    const tail = ctx.createLinearGradient(a.px, a.py, x, y);
    tail.addColorStop(0, lime + '68');
    tail.addColorStop(1, lime);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 3.2 * size;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(x, y);
    ctx.stroke();
    light(x, y, 22 * size, .95);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, 4 * size, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6 * size;
    ctx.strokeStyle = forest;
    ctx.stroke();
  }

  function segment(a, b, t) {
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(a.px + (b.px - a.px) * t, a.py + (b.py - a.py) * t);
  }

  // Draw a growing link with a bright leading point. Once the tip arrives,
  // the two beetles become neighbours and the stroke joins the fine mesh.
  function drawBridges(weight, strength) {
    ctx.globalAlpha = 1 - .48 * strength;
    ctx.strokeStyle = forest + 'a0';
    ctx.lineWidth = 1.6 * weight;
    ctx.beginPath();
    for (const w of bridges) if (w.joined) segment(w.a, w.b, 1);
    ctx.stroke();
    for (const { a, b, reach, born, duration, joined, retiring, relay, trace } of bridges) {
      const t = reach * reach * (3 - 2 * reach);
      if (retiring) {
        ctx.globalAlpha = t * .6;
        ctx.lineWidth = 1.7 * weight;
        ctx.strokeStyle = forest;
        ctx.beginPath();
        segment(a, b, t);
        ctx.stroke();
      } else if (!joined) {
        const size = (relay || trace ? .96 : 1.43) * weight;
        ctx.globalAlpha = .89;
        ctx.lineWidth = 4.7 * size;
        ctx.strokeStyle = ink;
        ctx.beginPath();
        segment(a, b, t);
        ctx.stroke();
        signal(a, b, t, size);
      } else {
        const age = (time - born - duration) / .5;
        if (age >= 1) continue;
        ctx.globalAlpha = 1 - age;
        ctx.lineWidth = (relay ? 2.6 : 4.2) * weight;
        ctx.strokeStyle = lime;
        ctx.beginPath();
        segment(a, b, 1);
        ctx.stroke();
        light(b.px, b.py, b.size + 37, 1 - age);
        if (relay || trace) continue;
        ctx.strokeStyle = forest;
        ctx.globalAlpha = .75 * (1 - age);
        ctx.lineWidth = 1.8 * weight;
        ctx.beginPath();
        ctx.arc(b.px, b.py, b.size + 3 + age * 21, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function tapWave() {
    const { path, start, onward } = activation;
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
    for (const next of onward) {
      if (hub.neighbors.includes(next)) branch(next, Math.sqrt(t), (next.parent ? .85 : .52) * Math.sin(Math.PI * t));
    }
  }

  // Colour only real links in the wake of a gesture. Draw in two passes
  // so the green stays visible on white even at phone scale.
  function trace(weight) {
    ctx.beginPath();
    for (const a of nodes) {
      if (a.heat < .12) continue;
      for (const b of a.neighbors) {
        if (b.heat >= a.heat || b.heat < .04) continue;
        segment(a, b, Math.min(1, b.heat * 4));
      }
    }
    ctx.globalAlpha = .66;
    ctx.lineWidth = 3.8 * weight;
    ctx.strokeStyle = forest;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.3 * weight;
    ctx.strokeStyle = lime;
    ctx.stroke();
  }

  function render(still = stillMode()) {
    const focus = held?.source || hover;
    const age = activation ? time - activation.start : Infinity;
    const selected = focus || (age < 1.15 ? activation.path[0] : null);
    const strength = focus ? (held ? 1 : .54) : Math.max(0, Math.min(1, (1.15 - age) * 4));
    ctx.globalAlpha = 1 - .42 * strength;
    ctx.clearRect(0, 0, 960, 960);
    const weight = stageScale < .5 ? 1.26 : 1;
    ctx.lineCap = 'butt';
    const building = !still && time < 2;
    for (const { color, width, edges } of layers) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * weight;
      // Keep paths small for software canvas renderers on mobile.
      for (let i = 0; i < edges.length; i += 192) {
        ctx.beginPath();
        const end = Math.min(i + 192, edges.length);
        for (let j = i; j < end; j++) {
          const { a, b, start } = edges[j];
          const t = building ? Math.max(0, Math.min(1, (time - start) / .62)) : 1;
          if (t) segment(a, b, t * t * (3 - 2 * t));
        }
        ctx.stroke();
      }
    }
    ctx.lineCap = 'round';
    if (!still) {
      if (building) {
        for (const { a, b, start } of wires[2]) {
          const t = (time - start) / .62;
          if (t > 0 && t < 1) signal(a, b, t * t * (3 - 2 * t));
        }
        for (const p of network.clusters) {
          const t = (time - p.start) / .7;
          if (t > 0 && t < 1) light(p.px, p.py, 37, .68 * Math.sin(t * Math.PI));
        }
      }
      drawBridges(weight, strength);
      if (pointer || time < activeUntil) trace(weight);
    }
    if (activation) tapWave();
    if (selected) {
      if (selected.parent?.parent) branch(selected.parent, 1, .8 * strength);
      branch(selected, 1, strength);
    }
    ctx.globalAlpha = 1;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const p = nodes[i];
      if (p === selected) continue;
      const heat = still ? 0 : p.heat;
      if (selected) {
        const related = selected.neighbors.includes(p) || (selected.parent && selected.parent === p.parent);
        ctx.globalAlpha = related ? 1 : 1 - .43 * strength * (1 - heat);
      }
      paintBeetle(p, time, 1 + heat * (p.radius < 11 ? .46 : .11));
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
    const rate = held || time < activeUntil ? 60 : 30;
    if (now - last < 1000 / rate - 1) return;
    const elapsed = last ? Math.min((now - last) / 1000, .1) : 0;
    network.advance(elapsed, held, pointer);
    time = network.time;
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
    render();
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * 960 / rect.width,
      y: (event.clientY - rect.top) * 960 / rect.height
    };
  }
  // Keep vertical touch gestures available to the page. A horizontal drag
  // pins one beetle while springs pull on its neighbours.
  function pull(event) {
    if (frame === null || held || event.button !== 0 || event.isPrimary === false) return;
    const start = point(event);
    const source = nearest(start, (event.pointerType === 'touch' ? 22 : 14) / stageScale);
    held = { id: event.pointerId, source, start, moving: false, x: source?.px, y: source?.py };
    activation = hover = null;
    pointer = start;
    activeUntil = time + 1.25;
    network.press(start);
    stage.setPointerCapture(event.pointerId);
  }

  function move(event) {
    if (frame === null || event.isPrimary === false) return;
    const p = point(event);
    if (!held) {
      if (event.pointerType === 'touch') return;
      pointer = p;
      activeUntil = time + .72;
      hover = nearest(p, 12 / stageScale);
      return;
    }
    if (event.pointerId !== held.id) return;
    pointer = p;
    if (!held.moving) {
      if (Math.hypot(p.x - held.start.x, p.y - held.start.y) * stageScale < 4) return;
      held.moving = true;
      stage.setAttribute('data-dragging', '');
    }
    const limit = Math.min(1, 422 / Math.hypot(p.x - 480, p.y - 480));
    held.x = 480 + (p.x - 480) * limit;
    held.y = 480 + (p.y - 480) * limit;
  }

  function release(cancelled = false) {
    held = pointer = hover = null;
    if (cancelled) network.cancelGesture();
    activeUntil = cancelled ? 0 : Math.max(activeUntil, time + .72);
    stage.removeAttribute('data-dragging');
  }
  stage.addEventListener('pointerdown', pull);
  stage.addEventListener('pointermove', move, { passive: true });
  stage.addEventListener('pointerleave', () => { if (!held && pointer) release(); });
  function cancel(event) {
    if (held?.id === event.pointerId) release(true);
  }
  stage.addEventListener('pointercancel', cancel);
  stage.addEventListener('lostpointercapture', cancel);
  stage.addEventListener('pointerup', event => {
    if (frame === null || event.button !== 0 || !event.isPrimary || (held && held.id !== event.pointerId)) return;
    const source = held ? held.source : nearest(point(event), 20 / stageScale);
    release();
    if (!source) return;
    network.connect(source, true);
    const path = [source];
    for (let p = source.parent; p; p = p.parent) path.push(p);
    // Most signals spread into the local fan. The central router reaches
    // its fans through specialist hubs, so include those paths as well.
    const hub = path[path.length - 1];
    const onward = hub.neighbors.filter(p => p.parent === hub && p.group === p);
    if (onward.length < 3) {
      onward.push(...hub.neighbors.filter(p => !p.parent).slice(0, 3 - onward.length));
    }
    activation = { path, onward, start: time };
  }, { passive: true });

  function sync() {
    const paused = !visible || document.hidden || stillMode() ||
      document.body.dataset.motion === 'paused';
    stage.toggleAttribute('data-still', paused);
    swarm?.toggleAttribute('data-still', !!connection?.saveData);
    if (paused) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      last = 0;
      slowFrames = 0;
      release(true);
      activation = null;
      if (stillMode()) render(true);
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
