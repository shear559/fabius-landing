// The network is the entire illustration. Nodes are [x,y,z,radius,hue] in a
// 960 × 660 projection. Each edge batch holds a weight, hue and endpoint pairs.
const colors = ['#6342dc','#384fe0','#0477ef','#00a9c2','#0874f0','#4944de','#7933dd','#9f32dc','#cc22a9','#e52381','#f03a5c','#f97435'];
const ink = ['#3e2498','#212eab','#004acf','#007f98','#0855c7','#241da3','#531bb2','#7016af','#a20884','#ba106a','#d21c48','#ee4828'];
const weights = [1.15, 1.6, 2.04];
const opacity = [.5, .71, .76];

function animateGraph(canvas, image) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const stage = canvas.parentElement;
  const groups = new Map();
  let nodes, edges, pointer = null;
  let visible = false, loading = false, frame = null, last = 0, time = 0;
  let tiltX = 0, tiltY = 0;

  function prepare(data) {
    nodes = data.nodes.map(([x, y, z, radius, hue], i) => {
      const color = (i % 3 === 2 ? ink : colors)[hue];
      const node = { x, y, z, radius, hue, px: x, py: y, neighbors: [] };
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

  function project(elapsed) {
    const easing = 1 - Math.exp(-5 * elapsed);
    tiltX += ((pointer ? (pointer.x - 480) / 6500 : 0) - tiltX) * easing;
    tiltY += ((pointer ? (pointer.y - 330) / 5900 : 0) - tiltY) * easing;
    const yaw = .087 * Math.sin(time * .52) + tiltX;
    const pitch = .052 * Math.sin(time * .71) + tiltY;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    let nearest = null, best = 44 ** 2;
    for (const p of nodes) {
      const x = p.x - 480, y = p.y - 330;
      p.px = 480 + x * cy + p.z * sy;
      p.py = 330 + y * cx + (p.z * cy - x * sy) * sx;
      if (pointer && p.radius > 6) {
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

  function render(focus) {
    ctx.clearRect(0, 0, 960, 660);
    const weight = canvas.width < 800 ? 1.1 : 1;
    // Batch by style so thousands of links need only a few dozen strokes.
    for (const [level, hue, pairs] of edges) {
      ctx.strokeStyle = colors[hue];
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
      for (const p of points) dot(p, p.radius);
      ctx.fill();
    }
    if (!focus) return;
    ctx.strokeStyle = ink[focus.hue];
    ctx.lineWidth = 2.55;
    ctx.beginPath();
    for (const p of focus.neighbors) {
      ctx.moveTo(focus.px, focus.py);
      ctx.lineTo(p.px, p.py);
    }
    ctx.stroke();
    ctx.fillStyle = ink[focus.hue];
    ctx.beginPath();
    for (const p of focus.neighbors) dot(p, p.radius + 1.25);
    dot(focus, focus.radius * 1.32);
    ctx.fill();
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 24 - 1) return;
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

  async function sync() {
    if (!visible || document.hidden || reduced.matches || connection?.saveData ||
        document.body.dataset.motion === 'paused') {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      last = 0;
      pointer = null;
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
