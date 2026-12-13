// Light follows the links between the main hubs in the Archivum illustration.
// Coordinates and radii use the same 960 × 660 projection as the artwork.
function animateGraph(canvas, image) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const hubs = [
    [382,408,13], [643,283,15], [505,480,9], [831,294,10],
    [161,333,9], [301,188,10], [574,170,10], [230,183,10],
    [664,537,11], [685,180,10], [494,282,9], [283,291,9],
    [577,397,12], [255,376,9], [331,110,12], [588,485,9],
    [551,558,13], [482,152,10], [397,295,9], [466,353,9],
    [587,87,9], [355,491,11], [736,516,10], [168,230,13],
    [428,480,15], [761,357,11], [564,266,11], [437,223,11]
  ].map(([x,y,r]) => ({ x, y, r, neighbors: new Set() }));
  const circuits = [
    [23,7,14,17,20,9,3,25,22,8,16,24,21,13,4],
    [5,11,18,19,12,1,26,6,17,27,14],
    [0,24,2,15,12,19,10,27,18,11,13],
    [9,6,20,26,10,17,6,1,25,12,19,26]
  ];
  const signals = circuits.map((route, index) => {
    let length = 0;
    const steps = route.map((id, i) => {
      const a = hubs[id], b = hubs[route[(i+1) % route.length]];
      const start = length;
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      length += distance;
      a.neighbors.add(b);
      b.neighbors.add(a);
      return { a, b, start, distance };
    });
    return { steps, length, speed: [155,124,141,115][index], offset: length * index / 4,
      color: index % 2 ? '#eafffc' : '#c2ff65' };
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let visible = false, frame = null, last = 0, time = 0, focus = null;
  ctx.lineCap = 'round';

  function line(a, b, width, color) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function glow(point, radius, color, opacity) {
    const light = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(.2, color);
    light.addColorStop(1, color + '00');
    ctx.globalAlpha = opacity;
    ctx.fillStyle = light;
    ctx.fillRect(point.x - radius, point.y - radius, radius * 2, radius * 2);
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30 - 1) return;
    if (last) time += Math.min(now - last, 80) / 1000;
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const { steps, length, speed, offset, color } of signals) {
      const position = (time * speed + offset) % length;
      const { a, b, start, distance } = steps.find(s => position < s.start + s.distance);
      const t = (position - start) / distance;
      const head = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      const trail = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      trail.addColorStop(0, color + '00');
      trail.addColorStop(t, color);
      trail.addColorStop(1, color + '00');
      ctx.globalAlpha = Math.sin(t * Math.PI);
      line(a, b, 3, trail);
      glow(head, 18, color, .82);
      glow(head, 6, '#ffffff', 1);
      const near = t < .5 ? a : b;
      glow(near, near.r * 3, color, .67 * Math.cos(t * Math.PI) ** 4);
    }

    if (focus) {
      for (const neighbor of focus.neighbors) {
        ctx.globalAlpha = .8;
        line(focus, neighbor, 2.5, '#d8ff91');
        glow(neighbor, neighbor.r * 1.8, '#dcff99', .52);
      }
      glow(focus, focus.r * 3.1, '#b4ff52', .83);
    }
    ctx.globalAlpha = 1;
  }

  // Track the nearest hub without changing the page's touch scrolling.
  image.addEventListener('pointermove', event => {
    if (frame === null || event.pointerType === 'touch') return;
    const bounds = image.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * canvas.width / bounds.width;
    const y = (event.clientY - bounds.top) * canvas.height / bounds.height;
    let best = 62;
    focus = null;
    for (const hub of hubs) {
      const distance = Math.hypot(x - hub.x, y - hub.y);
      if (distance < best) { focus = hub; best = distance; }
    }
  }, { passive: true });
  image.addEventListener('pointerleave', () => { focus = null; });

  function sync() {
    const active = visible && image.naturalWidth && !document.hidden &&
      !reduced.matches && !connection?.saveData && document.body.dataset.motion !== 'paused';
    if (active && frame === null) {
      frame = requestAnimationFrame(draw);
    } else if (!active && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
      last = 0;
      focus = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  image.addEventListener('load', sync, { once: true });
  document.addEventListener('fabius:motion', sync);
  connection?.addEventListener?.('change', sync);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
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
