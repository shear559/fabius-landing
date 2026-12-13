// The network is the entire illustration. Nodes are [x,y,z,radius,hue] in a
// 960 × 660 projection. Each edge batch holds a weight, hue and endpoint pairs.
const weights = [1.15, 1.68, 2.3];
const opacity = [.46, .68, .85];

function animateGraph(canvas, image) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const stage = canvas.parentElement;
  const groups = new Map();
  const style = getComputedStyle(stage);
  const token = name => style.getPropertyValue('--film-' + name).trim();
  const ink = token('ink'), forest = token('green'), lime = token('lime'), paper = token('paper');
  const leaf = token('leaf');
  const wires = [ink, forest, leaf, forest, ink, forest, leaf, forest, ink, forest, leaf, ink];
  const hubs = [];
  const hubRadius = 6.6;
  let activation = null;
  let nodes, edges, pointer = null;
  let visible = false, loading = false, frame = null, last = 0, time = 0;
  let tiltX = 0, tiltY = 0;

  function prepare(data) {
    nodes = data.nodes.map(([x, y, z, radius], i) => {
      const hub = radius > hubRadius;
      const color = hub || i % 3 === 0 ? ink : i % 5 === 0 ? leaf : forest;
      const phase = x * .021 + y * .014 + z * .026;
      const node = { x, y, z, radius, phase, px: x, py: y, neighbors: [] };
      if (hub) hubs.push(node);
      if (!groups.has(color)) groups.set(color, []);
      groups.get(color).push(node);
      return node;
    });
    edges = data.edges;
    for (const [, , pairs] of edges) {
      for (let i = 0; i < pairs.length; i += 2) {
        const a = nodes[pairs[i]], b = nodes[pairs[i + 1]];
        a.neighbors.push(b);
        b.neighbors.push(a);
      }
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
    else window.addEventListener('resize', resize);
  }

  // Oversample thin lines on standard displays and cap the frame size on retina screens.
  function resize() {
    const width = Math.min(1440, Math.round(stage.clientWidth * Math.max(2, window.devicePixelRatio)));
    if (!width) return;
    canvas.width = width;
    canvas.height = Math.round(width * 11 / 16);
    ctx.setTransform(canvas.width / 960, 0, 0, canvas.height / 660, 0, 0);
    ctx.lineCap = 'round';
  }

  // A single wave crosses the web, with a smaller drift at each vertex.
  function project(elapsed) {
    const easing = 1 - Math.exp(-5 * elapsed);
    tiltX += ((pointer ? (pointer.x - 480) / 6500 : 0) - tiltX) * easing;
    tiltY += ((pointer ? (pointer.y - 330) / 5900 : 0) - tiltY) * easing;
    const yaw = .098 * Math.sin(time * .46) + tiltX;
    const pitch = .065 * Math.sin(time * .69) + tiltY;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    const breath = Math.sin(time * 1.04);
    let nearest = null, best = 44 ** 2;
    for (const p of nodes) {
      const wave = Math.sin(p.phase - time * 1.75);
      const scale = 1 + .017 * breath + .008 * wave;
      const x = (p.x - 480) * scale, y = (p.y - 330) * scale;
      p.px = 480 + x * cy + p.z * sy + 2 * wave;
      p.py = 330 + y * cx + (p.z * cy - x * sy) * sx + 1.9 * Math.cos(p.phase + time * 1.1);
      p.size = p.radius * (1 + .13 * wave);
      if (pointer && p.radius > hubRadius) {
        const distance = (p.px - pointer.x) ** 2 + (p.py - pointer.y) ** 2;
        if (distance < best) { nearest = p; best = distance; }
      }
    }
    return nearest;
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

  function pulse(path, index) {
    const phase = time * rates[index] + offsets[index];
    const step = Math.floor(phase);
    const a = nodes[path[step % path.length]], b = nodes[path[(step + 1) % path.length]];
    const t = phase - step;
    const x = a.px + (b.px - a.px) * t, y = a.py + (b.py - a.py) * t;
    branch(a, Math.sqrt(t), (1 - t) ** .85);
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

  function render(focus) {
    ctx.clearRect(0, 0, 960, 660);
    const weight = canvas.width < 800 ? 1.1 : 1;
    for (const [level, hue, pairs] of edges) {
      ctx.strokeStyle = wires[hue];
      ctx.lineWidth = weights[level] * weight;
      ctx.globalAlpha = opacity[level];
      ctx.beginPath();
      for (let i = 0; i < pairs.length; i += 2) {
        const a = nodes[pairs[i]], b = nodes[pairs[i + 1]];
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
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
    if (activation) {
      const { hub, start } = activation;
      const age = (time - start) / 1.4;
      if (age >= 1) activation = null;
      else {
        branch(hub, Math.min(1, age * 2.5), 1 - age);
        if (age > .4) {
          const t = (age - .4) / .6;
          for (const next of hub.neighbors) {
            if (next.radius > hubRadius) branch(next, Math.sqrt(t), .75 * Math.sin(Math.PI * t));
          }
        }
      }
    }
    if (focus) {
      branch(focus, 1, .98);
      ctx.fillStyle = forest;
      ctx.beginPath();
      for (const p of focus.neighbors) dot(p, p.size + 1);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30 - 1) return;
    const elapsed = last ? Math.min((now - last) / 1000, .1) : 0;
    time += elapsed;
    render(project(elapsed));
    if (!last) image.style.opacity = '0';
    last = now;
  }

  stage.addEventListener('pointermove', event => {
    if (frame === null || event.pointerType === 'touch') return;
    const rect = stage.getBoundingClientRect();
    pointer = {
      x: (event.clientX - rect.left) * 960 / rect.width,
      y: (event.clientY - rect.top) * 660 / rect.height
    };
  }, { passive: true });
  stage.addEventListener('pointerleave', () => { pointer = null; });

  // A tap on a junction sends a brief wave out along the same branches.
  stage.addEventListener('pointerup', event => {
    if (frame === null || event.pointerType !== 'touch') return;
    const bounds = stage.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * 960 / bounds.width;
    const y = (event.clientY - bounds.top) * 660 / bounds.height;
    let best = 68 ** 2;
    for (const hub of hubs) {
      const distance = (hub.px - x) ** 2 + (hub.py - y) ** 2;
      if (distance < best) { activation = { hub, start: time }; best = distance; }
    }
  }, { passive: true });

  async function sync() {
    if (!visible || document.hidden || reduced.matches || connection?.saveData ||
        document.body.dataset.motion === 'paused') {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      last = 0;
      pointer = null;
      activation = null;
      ctx.clearRect(0, 0, 960, 660);
      image.style.opacity = '';
      return;
    }
    if (loading || frame !== null) return;
    if (!nodes) {
      loading = true;
      try {
        const response = await fetch('/assets/archivum/archivum-links-v1.json');
        if (!response.ok) return;
        prepare(await response.json());
      } catch {
        // The transparent static network stays visible if data is unavailable.
        return;
      } finally {
        loading = false;
      }
      return sync();
    }
    frame = requestAnimationFrame(draw);
  }
  document.addEventListener('fabius:motion', sync);
  connection?.addEventListener?.('change', sync);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(stage);
}

const graph = document.querySelector('.mind-graph');
if (graph && 'IntersectionObserver' in window) animateGraph(graph, graph.previousElementSibling);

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
