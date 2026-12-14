// Project the original Fabius network, including its depth coordinates, into
// the same 960 × 660 space used for hit testing, light trails and beetle paths.
const weights = [1.15, 1.65, 2.35];
const opacity = [.42, .64, .84];

function animateGraph(canvas, ctx, data) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const stage = canvas.parentElement;
  const style = getComputedStyle(stage);
  const token = name => style.getPropertyValue('--film-' + name).trim();
  const ink = token('ink'), forest = token('green'), lime = token('lime'), paper = token('paper');
  const leaf = token('leaf');
  const hubRadius = 6.6;
  let activation = null, pointer = null;
  let visible = !('IntersectionObserver' in window), frame = null, last = 0, time = 0;
  let tiltX = 0, tiltY = 0, stageScale = 0;

  // Batch paths once, back to front. Distant connections stay fine enough
  // that the near side remains legible when the two layers cross.
  const groups = new Map();
  const nodes = data.nodes.map(([x, y, z, radius], i) => {
    const phase = x * .021 + y * .014 + z * .026;
    const node = { x, y, z, radius, phase, px: x, py: y, neighbors: [] };
    const color = radius > hubRadius || i % 3 === 0 ? ink : i % 5 === 0 ? leaf : forest;
    const fill = z < -35 && radius < hubRadius ? color + '91' : color;
    if (!groups.has(fill)) groups.set(fill, []);
    groups.get(fill).push(node);
    return node;
  });
  const hubs = nodes.filter(p => p.radius > hubRadius);
  const edges = [];
  for (const [level, , pairs] of data.edges) {
    edges[level] ??= [[], [], []];
    for (let i = 0; i < pairs.length; i += 2) {
      const a = nodes[pairs[i]], b = nodes[pairs[i + 1]];
      a.neighbors.push(b);
      b.neighbors.push(a);
      const depth = (a.z + b.z) / 2;
      edges[level][depth < -22 ? 0 : depth < 28 ? 1 : 2].push(a, b);
    }
  }

  // A multi-source breadth-first walk gives even the finest outer vertices
  // a short route back to a hub. Taps follow the same edges we draw.
  const queue = hubs.slice();
  for (const current of queue) {
    for (const next of current.neighbors) {
      if (next.radius > hubRadius || next.towardHub) continue;
      next.towardHub = current;
      queue.push(next);
    }
  }

  function resize() {
    const width = stage.clientWidth;
    // Two samples per CSS pixel keep fine wires sharp without a full 3× repaint on phones.
    const pixels = Math.min(1440, width * 2);
    if (!width || (width / 960 === stageScale && pixels === canvas.width)) return;
    stageScale = width / 960;
    canvas.width = pixels;
    canvas.height = Math.round(canvas.width * 11 / 16);
    ctx.setTransform(canvas.width / 960, 0, 0, canvas.height / 660, 0, 0);
    render(project(0));
    stage.querySelector('.mind-sketch')?.remove();
  }

  function project(elapsed) {
    const easing = 1 - Math.exp(-5 * elapsed);
    tiltX += ((pointer ? (pointer.x - 480) / 2550 : 0) - tiltX) * easing;
    tiltY += ((pointer ? (330 - pointer.y) / 3000 : 0) - tiltY) * easing;
    const yaw = .17 * Math.sin(time * .47) + tiltX;
    const pitch = .08 * Math.sin(time * .64) + tiltY;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    const breath = Math.sin(time * 1.04);
    for (const p of nodes) {
      const wave = Math.sin(p.phase - time * 1.75);
      const scale = 1.015 + .013 * breath + .009 * wave;
      const x = (p.x - 480) * scale, y = (p.y - 316) * scale;
      const z = p.z * cy - x * sy;
      const perspective = 1750 / (1750 - z * cx - y * sx);
      p.px = 480 + (x * cy + p.z * sy) * perspective + 2 * wave;
      p.py = 330 + (y * cx - z * sx) * perspective + 2 * Math.cos(p.phase + time * 1.1);
      p.size = p.radius * perspective * (1 + .1 * wave);
    }
    return pointer && nearest(hubs, pointer, 56);
  }

  function nearest(points, point, radius) {
    let best = radius ** 2, result = null;
    for (const p of points) {
      const distance = (p.px - point.x) ** 2 + (p.py - point.y) ** 2;
      if (distance < best) { result = p; best = distance; }
    }
    return result;
  }

  function dot(p, size) {
    ctx.moveTo(p.px + size, p.py);
    ctx.arc(p.px, p.py, size, 0, Math.PI * 2);
  }

  // Loop over real edges in the graph. On arrival each signal propagates
  // down the smaller branches around that junction.
  const routes = [
    [23, 7, 14, 17, 20, 9, 3, 25, 22, 8, 16, 24, 21, 13, 4],
    [6, 1, 26, 19, 12, 15, 2, 24, 0, 18, 27, 17],
    [11, 5, 14, 27, 10, 26, 6, 9, 1, 12, 19, 0, 13]
  ];
  const rates = [.94, .79, 1.06];
  const offsets = [2.25, 4.42, 8.1];

  function light(x, y, radius, intensity) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, paper);
    gradient.addColorStop(.075, paper);
    gradient.addColorStop(.15, lime);
    gradient.addColorStop(.38, lime + 'a8');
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
    light(source.px, source.py, source.size * 6, power);
  }

  function signal(a, b, t) {
    const x = a.px + (b.px - a.px) * t, y = a.py + (b.py - a.py) * t;
    const tail = ctx.createLinearGradient(a.px, a.py, x, y);
    tail.addColorStop(0, lime + '00');
    tail.addColorStop(.72, lime);
    tail.addColorStop(1, paper);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(x, y);
    ctx.stroke();
    light(x, y, 30 + 12 * t ** 4, 1);
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = leaf;
    ctx.stroke();
  }

  function pulse(path, index) {
    const phase = time * rates[index] + offsets[index];
    const step = Math.floor(phase);
    const a = nodes[path[step % path.length]], b = nodes[path[(step + 1) % path.length]];
    const t = phase - step;
    branch(a, Math.sqrt(t), (1 - t) ** .85);
    signal(a, b, t);
  }

  function tapWave() {
    const { path, start } = activation;
    const travel = .16; // seconds per link on the way to the hub
    const seconds = time - start;
    const step = Math.floor(seconds / travel);
    const hub = path[path.length - 1];
    if (step < path.length - 1) {
      signal(path[step], path[step + 1], seconds / travel - step);
      return;
    }
    const age = Math.max(0, seconds - (path.length - 1) * travel) / 1.4;
    if (age >= 1) { activation = null; return; }
    branch(hub, Math.min(1, age * 2.5), 1 - age);
    if (age <= .4) return;
    const t = (age - .4) / .6;
    for (const next of hub.neighbors) {
      if (next.radius > hubRadius) branch(next, Math.sqrt(t), .75 * Math.sin(Math.PI * t));
    }
  }

  // Each loop follows actual hub connections. Use distance along the route
  // for a steady gait, and sample both sides of a corner to steer smoothly.
  function walker(path, speed, offset, scale) {
    const bug = document.getElementById('walking-beetle').content.firstElementChild.cloneNode(true);
    bug.classList.add('mind-beetle');
    bug.setAttribute('aria-hidden', 'true');
    bug.style.setProperty('--ld', (24 / speed) + 's');
    stage.appendChild(bug);

    let length = 0;
    const segments = path.map((id, i) => {
      const a = nodes[id], b = nodes[path[(i + 1) % path.length]];
      const span = Math.hypot(b.x - a.x, b.y - a.y);
      length += span;
      return { a, b, span, end: length };
    });
    function sample(distance) {
      const d = (distance + length) % length;
      const { a, b, span, end } = segments.find(segment => d < segment.end);
      const t = 1 - (end - d) / span;
      return { x: a.px + (b.px - a.px) * t, y: a.py + (b.py - a.py) * t };
    }

    return () => {
      const distance = time * speed + offset;
      const before = sample(distance - 18), p = sample(distance), after = sample(distance + 18);
      const x = (before.x + 2 * p.x + after.x) / 4;
      const y = (before.y + 2 * p.y + after.y) / 4;
      const heading = Math.atan2(after.y - before.y, after.x - before.x) + Math.PI / 2;
      bug.style.transform = `translate(${x * stageScale}px, ${y * stageScale}px) translate(-50%, -50%) rotate(${heading}rad) scale(${scale})`;

      // The shell sits just above the wires. Light the edge it has crossed.
      const tail = sample(distance - 72);
      const trail = ctx.createLinearGradient(tail.x, tail.y, x, y);
      trail.addColorStop(0, lime + '00');
      trail.addColorStop(.65, lime);
      ctx.globalAlpha = .96;
      ctx.strokeStyle = trail;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      for (let i = 3; i >= 0; i--) {
        const q = sample(distance - i * 18);
        ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
      const space = ctx.createRadialGradient(x, y, 10, x, y, 52 * scale);
      space.addColorStop(0, paper);
      space.addColorStop(.48, paper + 'ec');
      space.addColorStop(1, paper + '00');
      ctx.fillStyle = space;
      ctx.fillRect(x - 52, y - 52, 104, 104);
    };
  }
  // One route per region keeps the beetles apart even after many laps.
  const walkers = [
    walker([23, 7, 5, 11, 13, 4], 48, 195, .94),
    walker([14, 17, 20, 9, 6, 26, 10, 27], 43, 198, .86),
    walker([1, 25, 12, 15, 2, 24, 19, 12], 52, 265, 1)
  ];
  // Bake opacity into each stroke color. Short batches avoid one very
  // complex antialiased path on high-density screens.
  const depthOpacity = [.50, .82, 1];
  const wires = [leaf, forest, ink].flatMap((color, depth) =>
    edges.map((layers, level) => ({
      color: color + Math.round(255 * opacity[level] * depthOpacity[depth]).toString(16).padStart(2, '0'),
      width: weights[level],
      pairs: layers[depth]
    }))
  );

  function render(focus) {
    ctx.clearRect(0, 0, 960, 660);
    const weight = stageScale < .5 ? 1.15 : 1;
    ctx.lineCap = 'butt'; // Node circles cover both ends of every wire.
    for (const { color, width, pairs } of wires) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * weight;
      const batch = 256 * 2; // two endpoints per connection
      for (let start = 0; start < pairs.length; start += batch) {
        const end = Math.min(start + batch, pairs.length);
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
    for (const [color, points] of groups) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const p of points) dot(p, p.size);
      ctx.fill();
    }
    for (const hub of hubs) {
      const energy = (.5 + .5 * Math.cos(time * 2.1 - hub.phase)) ** 4;
      light(hub.px, hub.py, hub.size * 4.5, .78 * energy);
      ctx.globalAlpha = 1;
      ctx.fillStyle = lime;
      ctx.beginPath();
      dot(hub, hub.size * (.38 + .38 * energy));
      ctx.fill();
      ctx.globalAlpha = energy;
      ctx.fillStyle = paper;
      ctx.fill();
    }
    routes.forEach(pulse);
    if (activation) tapWave();
    if (focus) {
      branch(focus, 1, .98);
      ctx.fillStyle = forest;
      ctx.beginPath();
      for (const p of focus.neighbors) dot(p, p.size + 1);
      ctx.fill();
    }
    walkers.forEach(walk => walk());
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30 - 1) return;
    const elapsed = last ? Math.min((now - last) / 1000, .1) : 0;
    time += elapsed;
    render(project(elapsed));
    last = now;
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * 960 / rect.width,
      y: (event.clientY - rect.top) * 660 / rect.height
    };
  }
  stage.addEventListener('pointermove', event => {
    if (frame !== null && event.pointerType !== 'touch') pointer = point(event);
  }, { passive: true });
  stage.addEventListener('pointerleave', () => { pointer = null; });
  stage.addEventListener('pointercancel', () => { pointer = null; });
  stage.addEventListener('pointerup', event => {
    if (frame === null || event.button !== 0) return;
    const source = nearest(nodes, point(event), 20 / stageScale);
    if (!source) return;
    const path = [source];
    for (let p = source.towardHub; p; p = p.towardHub) path.push(p);
    activation = { path, start: time };
  }, { passive: true });

  function sync() {
    const paused = !visible || document.hidden || reduced.matches || connection?.saveData ||
      document.body.dataset.motion === 'paused';
    stage.toggleAttribute('data-still', paused);
    if (paused) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      last = 0;
      pointer = null;
      activation = null;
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
if (context) {
  fetch('/assets/archivum/archivum-links-v1.json')
    .then(response => {
      if (!response.ok) throw new Error(`Network coordinates: ${response.status}`);
      return response.json();
    })
    .then(data => animateGraph(graph, context, data))
    .catch(error => console.warn('Keeping the inline Fabius network.', error));
}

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
