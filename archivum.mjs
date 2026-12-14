// Construct a repeatable layout once. All positions are in a 960 × 960 square.
// Each cluster has a stem, an open fan of leaves and a route to a skill hub.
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
  function node(x, y, z, radius, shade, parent, weight) {
    const p = { x, y, z, radius, shade, parent, neighbors: [], phase: x * .016 + y * .011 + z * .008 };
    nodes.push(p);
    if (parent) link(p, parent, weight);
    return p;
  }
  // The router and core sit near the centre, with thirteen specialists around them.
  const locations = [
    [27,-12], [-38,10], [106,-100], [-69,-160], [210,61],
    [-168,-87], [31,189], [-39,102], [-211,105], [156,142],
    [59,-220], [-109,226], [234,-149], [-251,-31], [-8,-84]
  ];
  for (const [i, [x, y]] of locations.entries()) {
    const hub = node(x, y, 85 * (random() - .5), i < 2 ? 14 - i * 2 : 7.5 + random() * 3, i % 5);
    if (i) {
      link(hub, hubs[0], 2);
      if (i > 1) link(hub, hubs[1], 2);
      for (const other of hubs) if (random() < .32) link(hub, other, 1);
    }
    hubs.push(hub);
  }
  // Spread the branch tips across the disc without placing them on concentric rings.
  for (let tries = 0; tries < 2400 && clusters.length < 190; tries++) {
    const angle = random() * tau;
    const size = 16 + random() * 22;
    const r = (442 - size) * Math.sqrt(random());
    const x = r * Math.cos(angle), y = r * Math.sin(angle);
    const distance2 = p => (p.x - x) ** 2 + (p.y - y) ** 2;
    if (clusters.some(p => distance2(p) < (.89 * (p.span + size)) ** 2)) continue;
    const nearby = hubs.slice().sort((a, b) => distance2(a) - distance2(b));
    if (distance2(nearby[0]) < (size * .85) ** 2) continue;
    const hub = nearby[random() < .75 ? 0 : 1];
    const shade = random() < .64 ? hub.shade : Math.floor(random() * 5);
    const direction = angle + (random() - .5) * 1.55;
    const z = (random() - .5) * 145;
    const base = node(x - .42 * size * Math.cos(direction), y - .42 * size * Math.sin(direction),
      z, 3.4 + size * .062, shade, hub, 1);
    base.span = size;
    if (random() < .6) link(base, nearby[2], 0);
    if (random() < .4) link(base, hubs[0], 0);
    for (const other of clusters) {
      if (distance2(other) < 114 ** 2 && random() < .41) link(base, other, 1);
    }
    clusters.push(base);
    const spread = 1.34 + random() * 2.6;
    const count = Math.max(4, Math.round(size * spread / 8.5));
    const rings = size > 29 || random() < .26 ? 2 : 1;
    for (let ring = 0; ring < rings; ring++) {
      const n = ring ? Math.ceil(count * .62) : count;
      for (let i = 0; i < n; i++) {
        const a = direction + spread * ((i + .34 * random()) / (n - .4) - .5);
        const d = size * (ring ? .67 : 1.14) * (.89 + random() * .22);
        const leaf = node(base.x + Math.cos(a) * d, base.y + Math.sin(a) * d,
          z + 12 * (random() - .5), 2.46 + random() * .58, shade, base, 1);
        if (random() < .08) link(leaf, hub, 0);
      }
    }
  }
  // Independent short branches fill the centre, with a few long chords between skills.
  for (let i = 0; i < 730; i++) {
    const hub = hubs[Math.floor(random() * hubs.length)];
    const a = random() * tau, r = 22 + 174 * Math.sqrt(random());
    const p = node(hub.x + Math.cos(a) * r, hub.y + Math.sin(a) * r,
      160 * (random() - .5), 2.2 + random() * 1.1, hub.shade, hub, 0);
    if (random() < .53) link(p, hubs[Math.floor(random() * hubs.length)], 0);
  }
  // The outer leaves trace short arcs with gaps between adjacent fans.
  for (let i = 0; i < 260; i++) {
    const a = i * tau / 260;
    if (Math.sin(a * 8) + .7 * Math.cos(a * 5) < .3 || random() < .17) continue;
    const r = 450 + 6 * Math.sin(a * 5) + 4 * random();
    const x = r * Math.cos(a), y = r * Math.sin(a);
    let best = Infinity, parent;
    for (const p of clusters) {
      const distance = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (distance < best) { best = distance; parent = p; }
    }
    node(x, y, parent.z, 2.4, parent.shade, parent, 0);
  }
  return { nodes, hubs, clusters, wires };
}

function animateGraph(canvas, ctx) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const stage = canvas.parentElement;
  const swarm = document.getElementById('swarm');
  const style = getComputedStyle(stage);
  const token = name => style.getPropertyValue('--' + name).trim();
  const ink = token('film-ink'), lime = token('film-lime'), forest = token('film-green');
  const palette = [ink, token('film-leaf'), forest, token('primary'), token('primary-strong')];
  const { nodes, hubs, clusters, wires } = createNetwork();
  const groups = palette.map((color, i) => ({ color, points: nodes.filter(p => p.shade === i) }));
  const layers = [
    { pairs: wires[0], color: ink + '30', width: .85 },
    { pairs: wires[1], color: ink + '62', width: 1.04 },
    { pairs: wires[2], color: forest + '96', width: 1.65 }
  ];
  let pointer = null, activation = null;
  let visible = !('IntersectionObserver' in window), frame = null, last = 0, time = 0;
  let tiltX = 0, tiltY = 0, stageScale = 0;
  let samples = 2, slowFrames = 0;

  function resize() {
    const width = stage.clientWidth;
    const pixels = Math.min(1152, Math.round(width * samples));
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
      const perspective = 1 + z / 3800 + flow * .009;
      const x = p.x * cy + p.z * sy, y = p.y * cx - z * sx;
      p.px = 480 + (x * ca - y * sa) * perspective + 3 * flow;
      p.py = 480 + (y * ca + x * sa) * perspective + 3 * Math.cos(p.phase - time);
      p.size = p.radius * perspective;
    }
    return pointer && nearest(pointer, 12 / stageScale);
  }

  function nearest(point, radius) {
    let best = radius ** 2, result = null;
    for (const p of nodes) {
      const distance = (p.px - point.x) ** 2 + (p.py - point.y) ** 2;
      if (distance < best) { result = p; best = distance; }
    }
    return result;
  }

  function dot(p, size) {
    ctx.moveTo(p.px + size, p.py);
    ctx.arc(p.px, p.py, size, 0, Math.PI * 2);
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
    light(source.px, source.py, source.size * 5, power);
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
      if (next.parent === hub && next.span) branch(next, Math.sqrt(t), .85 * Math.sin(Math.PI * t));
    }
  }

  function render(focus) {
    ctx.clearRect(0, 0, 960, 960);
    const weight = stageScale < .5 ? 1.27 : 1;
    ctx.lineCap = 'butt';
    for (const { color, width, pairs } of layers) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * weight;
      // Keep each antialiased path to 256 wires.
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
    for (const { color, points } of groups) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const p of points) dot(p, p.size);
      ctx.fill();
    }
    for (const hub of hubs) {
      const energy = (.5 + .5 * Math.cos(time * 1.7 - hub.phase)) ** 5;
      light(hub.px, hub.py, hub.size * 3.6, energy * .82);
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink;
      ctx.beginPath();
      dot(hub, hub.size);
      ctx.fill();
      ctx.fillStyle = lime;
      ctx.beginPath();
      dot(hub, hub.size * (.65 + .18 * energy));
      ctx.fill();
    }
    for (let i = 0; i < 4; i++) pulse(i);
    if (activation) tapWave();
    if (focus) {
      branch(focus.parent || focus, 1, .92);
      light(focus.px, focus.py, 30, .96);
    }
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30 - 1) return;
    const elapsed = last ? Math.min((now - last) / 1000, .1) : 0;
    time += elapsed;
    last = now;
    // Keep all connections on slow devices. Trim supersampling only after
    // sustained missed frames, so a single layout or scroll never changes it.
    if (samples === 2) {
      slowFrames = Math.max(0, slowFrames + (elapsed > .046 ? 1 : -1));
      if (slowFrames >= 12) {
        samples = 1.5;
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
  stage.addEventListener('pointermove', event => {
    if (frame !== null && event.pointerType !== 'touch') pointer = point(event);
  }, { passive: true });
  stage.addEventListener('pointerleave', () => { pointer = null; });
  stage.addEventListener('pointercancel', () => { pointer = null; });
  stage.addEventListener('pointerup', event => {
    if (frame === null || event.button !== 0) return;
    const source = nearest(point(event), 20 / stageScale);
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
