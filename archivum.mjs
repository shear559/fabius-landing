import { createNetwork } from './graph-physics.mjs?v=20261214-crossing';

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

  function silhouette(pen, color, detail, phase, fixedLegs) {
    pen.translate(-60, -75);
    pen.lineCap = pen.lineJoin = 'round';
    pen.lineWidth = detail ? 5.2 : 8.2;
    pen.fillStyle = pen.strokeStyle = color === lime ? ink : color;
    if (fixedLegs) pen.stroke(fixedLegs);
    else for (const leg of legs) {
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
  // Six beats reuse three distinct leg poses. Keep the gait and full set
  // of directions, but paint and store each pose only once.
  const tile = 36, directions = 48;
  const swing = .17 * Math.sin(Math.PI / 3);
  const poses = [0, swing, -swing], beats = [0, 1, 1, 0, 2, 2];
  // Reuse the same six joint transforms for every color and heading.
  const footprints = poses.map(phase => {
    const outline = new Path2D();
    for (const leg of legs) {
      const joint = new DOMMatrix().translate(leg.x, leg.y)
        .rotate(phase * leg.side * 180 / Math.PI).translate(-leg.x, -leg.y);
      outline.addPath(leg.path, joint);
    }
    return outline;
  });
  sheet.width = directions * tile;
  sheet.height = palette.length * poses.length * tile;
  const pen = sheet.getContext('2d');
  for (const [row, color] of palette.entries()) {
    for (let step = 0; step < poses.length; step++) {
      for (let i = 0; i < directions; i++) {
        pen.save();
        pen.translate((i + .5) * tile, (row * poses.length + step + .5) * tile);
        pen.rotate(i * Math.PI * 2 / directions);
        pen.scale(tile / 176, tile / 176);
        silhouette(pen, color, false, poses[step], footprints[step]);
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
      const row = p.shade * poses.length + beats[Math.floor(gait * beats.length) % beats.length];
      const side = radius * 176 / 60;
      ctx.drawImage(sheet, column * tile, row * tile, tile, tile,
        p.px - side / 2, p.py - side / 2, side, side);
      return;
    }
    ctx.save();
    ctx.translate(p.px, p.py);
    ctx.rotate(angle);
    ctx.scale(radius / 60, radius / 60);
    silhouette(ctx, palette[p.shade], true, .165 * Math.sin(gait * 2 * Math.PI));
    ctx.restore();
  };
}

// Walk in the same coordinates as the graph. The SVG can cross the bounds
// of the canvas. Hand it to the simulation at exactly the same position,
// then resume the walk wherever the moving network has taken it.
function visitingWalkers(canvas, network) {
  const template = document.getElementById('walking-beetle').content.firstElementChild;
  const lanes = [[215, 265, 1], [740, 562, -1], [295, 756, 1], [650, 188, -1], [175, 478, 1]];
  const visitors = lanes.map(([x, y, direction], i) => {
    const body = template.cloneNode(true);
    body.classList.add('visitor');
    body.setAttribute('aria-hidden', 'true');
    body.setAttribute('hidden', '');
    canvas.before(body);
    return { body, x, y, direction, age: 3.25 - i * 3.25, node: null };
  });
  const ease = n => {
    const t = Math.max(0, Math.min(1, n));
    return t * t * (3 - 2 * t);
  };
  return function walk(dt, scale, held, selected) {
    for (const v of visitors) {
      const { body, direction } = v;
      // A visitor must not detach while it is selected or pulling a branch.
      v.age += dt;
      if (v.node && (held?.source === v.node || selected === v.node)) v.age = Math.min(v.age, 8.55);
      if (v.age >= 16.25) v.age -= 16.25;
      const t = v.age;
      if (t < 0) continue;
      let x, y, size, opacity, turn;
      if (t < 5) {
        const left = 5 - t;
        const bend = direction * 54 * Math.sin(left * .84);
        x = v.x - direction * left * 140;
        y = v.y + bend;
        turn = -.30 * Math.cos(left * .84);
        const approach = ease((t - 3.85) / 1.15);
        size = 94 - 58 * approach;
        opacity = ease(t / .65) * (.47 + .45 * approach);
      } else if (t < 9) {
        if (!v.node) v.node = network.arrive(v.x, v.y, direction);
        const p = v.node;
        p.blend = ease((t - 5) / .36) * ease((9 - t) / .38);
        x = p.px;
        y = p.py;
        size = 36;
        opacity = .92 * (1 - p.blend);
        turn = 0;
      } else {
        if (v.node) {
          v.fromX = v.node.px;
          v.fromY = v.node.py;
          network.depart(v.node);
          v.node = null;
        }
        const out = t - 9;
        x = v.fromX + direction * out * 182;
        y = v.fromY + direction * 49 * Math.sin(out * 1.08);
        turn = .27 * Math.cos(out * 1.08);
        size = 36 + 44 * ease(out / 1.4);
        opacity = (.92 - .54 * ease(out / 1.2)) * ease((16.25 - t) / .72);
      }
      body.toggleAttribute('hidden', !opacity);
      if (!opacity) continue;
      body.style.opacity = opacity.toFixed(3);
      const tilt = direction * Math.PI / 2 + turn + .03 * Math.sin(t * 12);
      body.style.transform = 'translate3d(' + (x * scale - 24) + 'px,' + (y * scale - 30) +
        'px,0) rotate(' + tilt + 'rad) scale(' + size * scale / 48 + ')';
    }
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
  const leaf = token('film-leaf');
  const palette = [ink, leaf, forest, token('primary'), lime];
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
  let selected = null, strength = 0;
  let activeUntil = 0;
  let visible = !('IntersectionObserver' in window), frame = null, last = 0;
  let time = network.time, stageScale = 0, paintedStill = false;
  let samples = Math.max(2, Math.min(2.25, window.devicePixelRatio || 1)), slowFrames = 0;

  function resize() {
    const width = stage.clientWidth;
    const pixels = Math.min(1350, Math.round(width * samples));
    if (!width || (width / 960 === stageScale && pixels === canvas.width)) return;
    stageScale = width / 960;
    canvas.width = canvas.height = pixels;
    ctx.setTransform(pixels / 960, 0, 0, pixels / 960, 0, 0);
    render();
    stage.querySelector('.mind-sketch')?.remove();
    return true;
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
    ctx.beginPath();
    for (const end of source.neighbors) {
      segment(source, end, reach);
    }
    ctx.strokeStyle = forest;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.strokeStyle = lime;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    light(source.px, source.py, source.size * 2.3, power);
  }

  function signal(a, b, t, size = 1, opacity = 1) {
    const x = a.px + (b.px - a.px) * t, y = a.py + (b.py - a.py) * t;
    const tail = ctx.createLinearGradient(a.px, a.py, x, y);
    tail.addColorStop(0, lime + '68');
    tail.addColorStop(1, lime);
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 3.2 * size;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(x, y);
    ctx.stroke();
    light(x, y, 22 * size, .95 * opacity);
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
    for (const { a, b, reach, born, duration, joined, retiring, relay, trace, interactive } of bridges) {
      const t = reach * reach * (3 - 2 * reach);
      const opacity = interactive || trace ? 1 : Math.max(0, 1 - 1.32 * strength);
      if (!opacity) continue;
      if (retiring) {
        ctx.globalAlpha = t * .6 * opacity;
        ctx.lineWidth = 1.7 * weight;
        ctx.strokeStyle = forest;
        ctx.beginPath();
        segment(a, b, t);
        ctx.stroke();
      } else if (!joined) {
        const size = (relay || trace ? .9 : 1.25) * weight;
        ctx.globalAlpha = .86 * opacity;
        ctx.lineWidth = 4.7 * size;
        ctx.strokeStyle = ink;
        ctx.beginPath();
        segment(a, b, t);
        ctx.stroke();
        signal(a, b, t, size, opacity);
      } else {
        const age = (time - born - duration) / .5;
        if (age >= 1) continue;
        ctx.globalAlpha = (1 - age) * opacity;
        ctx.lineWidth = (relay ? 2.6 : 4.2) * weight;
        ctx.strokeStyle = lime;
        ctx.beginPath();
        segment(a, b, 1);
        ctx.stroke();
        light(b.px, b.py, b.size + 32, (1 - age) * opacity);
        if (relay || trace) continue;
        ctx.strokeStyle = forest;
        ctx.globalAlpha = .65 * (1 - age) * opacity;
        ctx.lineWidth = 1.8 * weight;
        ctx.beginPath();
        ctx.arc(b.px, b.py, b.size + 3 + age * 21, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function tapWave() {
    const { path, start, onward } = activation;
    const travel = .29;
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

  // Keep the wake quieter than the selected branch. Fade each link
  // separately as the pointer moves on.
  function trace(weight) {
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 2.65 * weight;
    ctx.lineCap = 'butt';
    for (const a of nodes) {
      if (a.heat < .05) continue;
      for (const b of a.neighbors) {
        if (b.heat >= a.heat || b.heat < .02) continue;
        ctx.globalAlpha = Math.min(.83, b.heat * 2.6);
        ctx.beginPath();
        segment(a, b, 1);
        ctx.stroke();
      }
    }
    ctx.lineCap = 'round';
  }

  function easeFocus(dt) {
    const focused = activation && time - activation.start < (activation.dragged ? .24 : .86);
    const target = held?.source || hover || (focused ? activation.path[0] : null);
    if (target && target !== selected) {
      selected = target;
      strength = Math.min(strength, .14);
    }
    let goal = 0;
    if (held?.source) goal = 1;
    else if (hover) goal = .47;
    else if (focused) goal = activation.dragged ? .55 : .9;
    strength += (goal - strength) * (1 - Math.exp(-dt * (goal > strength ? 18 : 8)));
    if (!target && strength < .008) {
      strength = 0;
      selected = null;
    }
  }

  // The drag itself advances the signal. A leaf always leads back to its
  // parent, and a hub distributes the light across different real links.
  function showPull(grab, weight) {
    const { source, travel, start } = grab;
    const links = source.neighbors;
    const phase = (time - start) * .88 + travel / 330;
    const count = Math.min(3, links.length);
    for (let i = 0; i < count; i++) {
      const step = phase + i / count;
      const t = step % 1;
      const index = (Math.floor(step) + Math.floor(i * links.length / count)) % links.length;
      const end = i === 0 && source.parent ? source.parent : links[index];
      const next = i === 0 && end === source.parent && end.parent;
      const size = (i ? 1.05 : 1.48) * weight;
      const power = strength * Math.sqrt(Math.sin(Math.PI * t));
      if (next && t > .45) signal(end, next, (t - .45) / .55, size, power);
      else signal(source, end, next ? t / .45 : t, size, power);
    }
    const radius = Math.max(39, source.size * 1.35);
    light(source.px, source.py, radius * 1.95, strength * .8);
    ctx.beginPath();
    ctx.arc(source.px, source.py, radius + 8 + 14 * (phase % 1), 0, Math.PI * 2);
    ctx.strokeStyle = forest;
    ctx.lineWidth = 2 * weight;
    ctx.globalAlpha = strength * .64 * Math.sin(Math.PI * (phase % 1));
    ctx.stroke();
  }

  function render(still = stillMode()) {
    paintedStill = still;
    ctx.globalAlpha = 1 - .59 * strength;
    ctx.clearRect(0, 0, 960, 960);
    const weight = stageScale < .5 ? 1.26 : 1;
    ctx.lineCap = 'butt';
    const building = !still && time < 2;
    for (const { color, width, edges } of layers) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * weight;
      // Single segments avoid rasterizing a large intersecting path.
      for (const { a, b, start } of edges) {
        const t = still ? 1 : a.blend ?? (building ? Math.min(1, (time - start) / .62) : 1);
        if (t <= 0) continue;
        ctx.beginPath();
        segment(a, b, t * t * (3 - 2 * t));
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
      for (let i = nodes.length - 1; i >= 0 && nodes[i].blend !== undefined; i--) {
        const p = nodes[i], age = time - p.start;
        if (age >= 1.36) continue;
        const power = (1 - strength * .8) * Math.min(1, (1.36 - age) / .55);
        if (age < .72) signal(p, p.parent, age / .72, 1.45 * weight, power);
        else branch(p, 1, power);
        light(p.px, p.py, 52, power * .85);
      }
      if (pointer || time < activeUntil) trace(weight);
    }
    if (activation) tapWave();
    if (selected) {
      if (selected.parent?.parent) branch(selected.parent, 1, .62 * strength);
      branch(selected, 1, strength);
      if (network.grab?.source === selected && held) showPull(network.grab, weight);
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
      if (!still && p.blend !== undefined) ctx.globalAlpha *= p.blend;
      paintBeetle(p, time, 1 + heat * (p.radius < 11 ? .46 : .11));
      if (p.blend !== undefined) ctx.globalAlpha = 1;
    }
    if (selected) {
      ctx.globalAlpha = 1;
      const gap = Math.min(selected.px, selected.py, 960 - selected.px, 960 - selected.py);
      const zoom = Math.max(1, Math.min(Math.max(1.16, 33 / selected.size), gap / (selected.size * 1.3)));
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
    easeFocus(elapsed);
    walk(elapsed, stageScale, held, selected);
    last = now;
    // Keep all connections on slow devices. Trim supersampling only after
    // sustained missed frames, so a single layout or scroll never changes it.
    if (samples > 1.7) {
      slowFrames = Math.max(0, slowFrames + (elapsed > (rate === 60 ? .029 : .046) ? 1 : -1));
      if (slowFrames >= 12) {
        samples = Math.max(1.7, samples - .3);
        slowFrames = 0;
        if (resize()) return;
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
    held = { id: event.pointerId, source, start, down: performance.now(), moving: false,
      x: source?.px, y: source?.py, offsetX: (source?.px ?? start.x) - start.x,
      offsetY: (source?.py ?? start.y) - start.y };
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
      // A little hysteresis avoids switching the focus between adjacent feet.
      if (!hover || Math.hypot(p.x - hover.px, p.y - hover.py) * stageScale > 13) {
        hover = nearest(p, 9 / stageScale);
      }
      return;
    }
    if (event.pointerId !== held.id) return;
    pointer = p;
    if (!held.moving) {
      if (Math.hypot(p.x - held.start.x, p.y - held.start.y) * stageScale < 4) return;
      held.moving = true;
      stage.setAttribute('data-dragging', '');
    }
    const x = p.x + held.offsetX - 480, y = p.y + held.offsetY - 480;
    const limit = Math.min(1, (469 - (held.source?.radius || 0) * 1.35) / Math.hypot(x, y));
    held.x = 480 + x * limit;
    held.y = 480 + y * limit;
  }

  function release(cancelled = false) {
    held = pointer = hover = null;
    if (cancelled) network.cancelGesture();
    activeUntil = cancelled ? 0 : Math.max(activeUntil, time + .72);
    stage.removeAttribute('data-dragging');
  }
  stage.addEventListener('pointerdown', pull);
  stage.addEventListener('pointermove', move, { passive: true });
  // Reserve vertical drags only after a deliberate hold on a beetle.
  // Ordinary swipes, empty space and multi-touch keep native scrolling/zoom.
  stage.addEventListener('touchmove', event => {
    if (held?.source && event.touches.length === 1 && event.cancelable &&
      performance.now() - held.down >= 220) event.preventDefault();
  }, { passive: false });
  stage.addEventListener('pointerleave', () => { if (!held && pointer) release(); });
  function cancel(event) {
    if (held?.id === event.pointerId) release(true);
  }
  stage.addEventListener('pointercancel', cancel);
  stage.addEventListener('lostpointercapture', cancel);
  stage.addEventListener('pointerup', event => {
    if (frame === null || event.button !== 0 || !event.isPrimary || (held && held.id !== event.pointerId)) return;
    const source = held ? held.source : nearest(point(event), 20 / stageScale);
    const dragged = held?.moving;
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
    activation = { path, onward, dragged, start: time };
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
      selected = null;
      strength = 0;
      if (stillMode() && !paintedStill) render(true);
    } else if (frame === null) {
      frame = requestAnimationFrame(draw);
    }
  }

  resize();
  const walk = visitingWalkers(canvas, network);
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
// An incoming deep link can skip the entire hero. Keep its vector fallback
// until the canvas is nearby and can draw its first frame at the correct size.
function mountGraph() {
  const context = graph?.getContext('2d');
  if (context) animateGraph(graph, context);
}
if (graph && 'IntersectionObserver' in window) {
  const mount = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    mount.disconnect();
    mountGraph();
  }, { rootMargin: '640px 0px' });
  mount.observe(graph);
} else mountGraph();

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
  if ('ResizeObserver' in window) new ResizeObserver(centerRouter).observe(mapViewport);
  else {
    centerRouter();
    window.addEventListener('resize', centerRouter);
  }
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
