// Stable coordinates in a 960 × 960 field. The radius includes the feet,
// so the small beetles can still be picked individually on a phone.
function layout() {
  let seed = 0xfab1;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const nodes = [], hubs = [], clusters = [], wires = [[], [], []];
  const tau = 2 * Math.PI;
  function link(a, b, weight) {
    if (a === b || a.neighbors.includes(b)) return;
    // Leave space between fans for the links discovered as the layout moves.
    if (!weight && a.parent !== b && a.radius < 11 && nodes.length % 3) return;
    wires[weight].push({ a, b });
    a.neighbors.push(b);
    b.neighbors.push(a);
  }
  function beetle(x, y, radius, shade, heading, parent, weight = 1) {
    const speed = .68 + .48 * random();
    const p = { x, y, speed, radius, shade, heading, parent, neighbors: [], phase: random() * tau,
      vx: 0, vy: 0, fx: 0, fy: 0, size: radius };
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

// The seed gives each group a home. Springs and collisions determine where
// its members actually move, including while a beetle is pinned to a finger.
export function createNetwork(still = false) {
  const { nodes, hubs, clusters, wires } = layout();
  const bridges = [];
  let time = still ? 2 : 0, nextJoin = time + 1, cursor = 0, nextGrab = 0;
  let wave = null, previous = null, lastBeetle = null, nextTrace = 0;
  let grab = null;
  for (const p of nodes) {
    const distance = Math.hypot(p.x, p.y);
    p.start = p.parent ? distance / 460 + p.phase * .045 + (p.parent.parent ? .19 : 0) : distance / 720;
    p.px = 480 + p.x * (still ? 1 : .79);
    p.py = 480 + p.y * (still ? 1 : .79);
    p.size = p.radius * (still ? 1 : p.parent ? .72 : 1);
    p.mass = Math.sqrt(p.neighbors.length) * (p.parent ? 1 : 1.5);
    p.group = p.radius < 11 ? p.parent : p;
    p.heat = 0;
  }
  for (const layer of wires) {
    for (const wire of layer) {
      if (wire.a.start > wire.b.start) [wire.a, wire.b] = [wire.b, wire.a];
      const { a, b } = wire;
      wire.rest = Math.hypot(a.x - b.x, a.y - b.y);
      wire.start = Math.max(0, b.start - .27);
      wire.stiffness = b.parent === a || a.parent === b ? 12 : 2.3;
    }
  }

  function pending(a, b) {
    return bridges.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));
  }

  // Only look for a partner when a new connection can grow. Prefer closing
  // distances across communities. Use a wider break radius to avoid flicker.
  function connect(a, interactive = false, relay = false) {
    if (interactive && bridges.filter(w => w.interactive && !w.retiring).length >= 10) return;
    const range = interactive ? 135 : relay ? 120 : a.radius < 11 ? 158 : 218;
    let target, best = Infinity, distance;
    for (const b of nodes) {
      if (a.group === b.group || a.neighbors.includes(b)) continue;
      const x = b.px - a.px, y = b.py - a.py, d2 = x * x + y * y;
      const min = interactive ? a.radius + b.radius + 9 : range * .52;
      if (d2 > range * range || d2 < min * min) continue;
      const d = Math.sqrt(d2);
      const speed = ((b.vx - a.vx) * x + (b.vy - a.vy) * y) / d;
      const score = d + Math.max(-42, Math.min(42, speed)) * .85;
      if (score >= best || pending(a, b)) continue;
      best = score;
      target = b;
      distance = d;
    }
    if (target) grow(a, target, distance, { interactive, relay });
  }

  function grow(a, b, distance, { interactive = false, relay = false, trace = false }) {
    const duration = trace ? .22 : interactive ? .32 : relay ? .5 : .86;
    const lifetime = trace ? 1.65 : interactive ? 4 : 7 + b.phase;
    bridges.push({ a, b, born: time, duration, expires: time + lifetime,
      reach: 0, joined: false, retiring: false, interactive, relay, trace, rest: distance * .82,
      limit: distance + (interactive || trace ? 66 : 35), stiffness: interactive ? 12 : 6 });
  }

  // A walker entering the web becomes a normal, draggable leaf. Choose
  // the parent from the live layout, which may have moved under a finger.
  function arrive(px, py, direction) {
    let parent, best = Infinity;
    for (const p of clusters) {
      const distance = Math.hypot(px - p.px, py - p.py);
      const score = Math.abs(distance - 78);
      if (score < best) { parent = p; best = score; }
    }
    const angle = .115 * Math.sin(time * .33);
    const c = Math.cos(angle), s = Math.sin(angle);
    const p = {
      x: (px - 480) * c + (py - 480) * s, y: (py - 480) * c - (px - 480) * s,
      px, py, radius: 18, size: 18, shade: 4, heading: direction * Math.PI / 2,
      phase: time, speed: .82, vx: direction * 48, vy: 0, fx: 0, fy: 0, mass: 1.4,
      parent, group: parent, neighbors: [parent], start: time, heat: 0, blend: 0
    };
    nodes.push(p);
    parent.neighbors.push(p);
    wires[1].push({ a: p, b: parent, rest: 70, stiffness: 12, start: time });
    connect(p, true);
    return p;
  }

  function depart(p) {
    // Remove both ends of every connection, including links created by
    // the user's gestures. Retiring links no longer appear in neighbors.
    const index = nodes.indexOf(p);
    if (p.blend === undefined || index < 0) return;
    for (const peer of p.neighbors) peer.neighbors.splice(peer.neighbors.indexOf(p), 1);
    p.neighbors.length = 0;
    for (let i = bridges.length - 1; i >= 0; i--) {
      if (bridges[i].a === p || bridges[i].b === p) bridges.splice(i, 1);
    }
    wires[1].splice(wires[1].findIndex(w => w.a === p), 1);
    nodes.splice(index, 1);
    if (grab) {
      grab.fan.delete(p);
      grab.near = grab.near.filter(peer => peer !== p);
    }
    if (lastBeetle === p) lastBeetle = null;
  }

  function press(point) {
    wave = { x: point.x, y: point.y, start: time };
    previous = point;
    lastBeetle = null;
  }

  // Follow actual links, even on a leaf with just one connection. Limit the
  // second hop to a local fan so pulling a hub never moves the whole disc.
  function pick(source) {
    const near = source.neighbors.slice(), fan = new Set();
    for (const a of near) {
      for (const b of a.neighbors) {
        if (b === source || near.includes(b) || b.parent !== a) continue;
        if ((source.px - b.px) ** 2 + (source.py - b.py) ** 2 < 230 ** 2) fan.add(b);
      }
    }
    return { source, near, fan, start: time, x: source.px, y: source.py, travel: 0 };
  }

  function carry(pin, held, dt) {
    if (grab?.source !== pin) grab = pick(pin);
    const x = held.x - pin.px, y = held.y - pin.py;
    const distance = Math.hypot(x, y);
    // Filter noisy pointer samples, with a hard limit on how far a fast
    // gesture can get ahead of the beetle. Retain bounded release velocity.
    const follow = distance < .05 ? 1 : 1 - Math.min(Math.exp(-54 * dt), 24 / distance);
    const momentum = Math.min(follow / dt, 235 / (distance || 1));
    const blend = 1 - Math.exp(-19 * dt);
    pin.vx += (x * momentum - pin.vx) * blend;
    pin.vy += (y * momentum - pin.vy) * blend;
    pin.px = follow === 1 ? held.x : pin.px + follow * x;
    pin.py = follow === 1 ? held.y : pin.py + follow * y;
    grab.travel += distance * follow;
  }

  function tug(group, strength, delay) {
    const x = grab.source.px - grab.x, y = grab.source.py - grab.y;
    const ramp = Math.min(1, Math.max(0, (time - grab.start - delay) / .19));
    const force = strength * ramp * Math.min(1, 255 / (Math.hypot(x, y) || 1));
    for (const p of group) {
      p.fx += x * force * p.mass;
      p.fy += y * force * p.mass;
    }
  }

  // A moving pointer sweeps a short segment, even when a fast swipe crosses
  // several beetles between two frames. Never pull on the rest of the graph.
  function interact(dt, point, held) {
    const radius = held ? 185 : 132;
    const dx = point && previous ? point.x - previous.x : 0;
    const dy = point && previous ? point.y - previous.y : 0;
    const span = dx * dx + dy * dy;
    const drag = Math.min(2.85, 155 / (Math.sqrt(span) || 1));
    const front = wave ? (time - wave.start) * 575 : 0;
    const fade = Math.exp(-4.4 * dt);
    let tip = null, best = 68 ** 2;
    for (const p of nodes) {
      p.heat = p.heat < .01 ? 0 : p.heat * fade;
      if (p === held?.source) continue;
      if (wave) {
        const x = p.px - wave.x, y = p.py - wave.y;
        const d = Math.sqrt(x * x + y * y) || 1;
        const crest = Math.max(0, 1 - Math.abs(d - front) / 62) * (1 - front / 315);
        const push = crest * dt * 2300 / d;
        p.vx += x * push;
        p.vy += y * push;
        p.heat = Math.max(p.heat, crest);
      }
      if (!point) continue;
      const x = p.px - point.x, y = p.py - point.y;
      const t = span ? Math.min(1, Math.max(0, -(x * dx + y * dy) / span)) : 0;
      const d2 = (x + t * dx) ** 2 + (y + t * dy) ** 2;
      if (d2 >= radius * radius) continue;
      const influence = (1 - d2 / (radius * radius)) ** 2;
      // Leave space under a finger. A mouse gently attracts the nearest group.
      const force = held ? 13 : -7;
      p.vx += (dx * drag + (x + t * dx) * dt * force) * influence;
      p.vy += (dy * drag + (y + t * dy) * dt * force) * influence;
      p.heat = Math.max(p.heat, influence);
      const distance = x * x + y * y;
      if (distance < best) { best = distance; tip = p; }
    }
    if (front >= 310) wave = null;
    // Join successive beetles on the gesture, separate from the pinned
    // beetle's own neighbours. These short-lived links are real springs.
    if (!point) lastBeetle = null;
    else if (tip && !lastBeetle) lastBeetle = tip;
    else if (tip && tip !== lastBeetle && span > 2 && time >= nextTrace) {
      const d = Math.hypot(tip.px - lastBeetle.px, tip.py - lastBeetle.py);
      if (d > 42) {
        if (d < 175 && !tip.neighbors.includes(lastBeetle) && !pending(lastBeetle, tip)) {
          grow(lastBeetle, tip, d, { trace: true });
          nextTrace = time + .12;
        }
        lastBeetle = tip;
      }
    }
    previous = point;
  }

  function rewire(dt, pin) {
    if (time >= nextJoin) {
      const pool = cursor % 2 ? clusters : nodes;
      connect(pool[(cursor * 151) % pool.length]);
      cursor++;
      nextJoin = time + (pin ? .46 : .24);
    }
    if (pin && time >= nextGrab) {
      const count = bridges.filter(w => w.interactive && w.a === pin && !w.retiring).length;
      if (count < 5) connect(pin, true);
      nextGrab = time + .085;
    }
    for (let i = bridges.length - 1; i >= 0; i--) {
      const w = bridges[i], { a, b } = w;
      if (!w.retiring && (time > w.expires || (a.px - b.px) ** 2 + (a.py - b.py) ** 2 > w.limit ** 2)) {
        w.retiring = true;
        if (w.joined) {
          a.neighbors.splice(a.neighbors.indexOf(b), 1);
          b.neighbors.splice(b.neighbors.indexOf(a), 1);
          w.joined = false;
        }
      }
      if (w.retiring) {
        w.reach -= dt * 2.1;
        if (w.reach <= 0) bridges.splice(i, 1);
      } else if (!w.joined) {
        w.reach = Math.min(1, (time - w.born) / w.duration);
        if (w.reach === 1) {
          a.neighbors.push(b);
          b.neighbors.push(a);
          w.joined = true;
          // Continue the route one hop through the receiving group.
          if (!w.relay && !w.trace) connect(b, false, true);
        }
      }
    }
  }

  function spring({ a, b, rest, stiffness }) {
    const x = b.px - a.px, y = b.py - a.py;
    const distance = Math.sqrt(x * x + y * y) || 1;
    const tension = stiffness * Math.min(265, distance - rest) / distance;
    a.fx += x * tension;
    a.fy += y * tension;
    b.fx -= x * tension;
    b.fy -= y * tension;
  }

  // A 96-unit cell covers the widest pair of shells. Check each pair once.
  const cells = Array.from({ length: 12 * 12 }, () => []);
  function separate(pin) {
    for (const cell of cells) cell.length = 0;
    const clearance = pin ? Math.max(0, 34 - pin.size) * Math.min(1, (time - grab.start) / .13) : 0;
    for (const a of nodes) {
      const index = Math.floor(a.px / 96) + 12 * Math.floor(a.py / 96) + 13;
      for (let row = index - 12; row <= index + 12; row += 12) {
        for (let col = row - 1; col <= row + 1; col++) {
          for (const b of cells[col]) {
            const dx = b.px - a.px, dy = b.py - a.py;
            const gap = 1.09 * (a.size + b.size) + 3 + 4 * (a.heat + b.heat) +
              (pin === a || pin === b ? clearance : 0);
            const d2 = dx * dx + dy * dy;
            if (d2 >= gap * gap || !d2) continue;
            const share = a === pin ? 0 : b === pin ? 1 : b.mass / (a.mass + b.mass);
            const shift = .72 * (gap / Math.sqrt(d2) - 1);
            a.px -= dx * shift * share;
            a.py -= dy * shift * share;
            b.px += dx * shift * (1 - share);
            b.py += dy * shift * (1 - share);
          }
        }
      }
      cells[index].push(a);
    }
    for (const p of nodes) {
      const x = p.px - 480, y = p.py - 480, bound = 469 - p.radius * 1.35;
      if (x * x + y * y <= bound * bound) continue;
      const scale = bound / Math.sqrt(x * x + y * y);
      p.px = 480 + x * scale;
      p.py = 480 + y * scale;
    }
  }

  function step(dt, held, point) {
    time += dt;
    const pin = held?.source;
    if (pin) carry(pin, held, dt);
    else grab = null;
    interact(dt, point, held);
    rewire(dt, held?.moving && pin);
    const angle = .115 * Math.sin(time * .33);
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const p of nodes) {
      const g = p.group, phase = time * g.speed + g.phase;
      const flow = p.phase + time * p.speed * 1.4;
      const drift = g.parent ? 26 : 18;
      const x = 480 + p.x * c - p.y * s + drift * Math.sin(phase) + 14 * Math.cos(flow);
      const y = 480 + p.x * s + p.y * c + drift * Math.cos(phase * 1.15) + 14 * Math.sin(flow);
      p.fx = (x - p.px) * 12 * p.mass;
      p.fy = (y - p.py) * 12 * p.mass;
      if (p.size < p.radius) p.size = p.radius * (.72 + .28 * Math.max(0, Math.min(1, (time - p.start + .25) * 2)));
    }
    for (const layer of wires) for (const w of layer) spring(w);
    for (const w of bridges) if (w.joined) spring(w);
    if (pin && held.moving) {
      tug(grab.near, 3.35, 0);
      tug(grab.fan, 1.25, .09);
    }
    const damping = Math.exp(-5.1 * dt);
    for (const p of nodes) {
      if (p === pin) continue;
      p.vx = (p.vx + p.fx * dt / p.mass) * damping;
      p.vy = (p.vy + p.fy * dt / p.mass) * damping;
      // Ease only outward motion near the rim. Beetles can still slide
      // around the edge instead of piling up against the circular limit.
      if (p.heat) {
        const x = p.px - 480, y = p.py - 480, r2 = x * x + y * y;
        if (r2 > 340 ** 2) {
          const outward = Math.max(0, x * p.vx + y * p.vy) / r2;
          const brake = Math.min(1, (r2 - 340 ** 2) / 83000 * dt * 48 * p.heat);
          p.vx -= outward * brake * x;
          p.vy -= outward * brake * y;
        }
      }
      p.px += p.vx * dt;
      p.py += p.vy * dt;
    }
    separate(pin);
  }

  return { nodes, hubs, clusters, wires, bridges, connect, press, arrive, depart, get time() { return time; },
    get grab() { return grab; },
    cancelGesture() {
      previous = lastBeetle = wave = grab = null;
      for (const p of nodes) p.heat = 0;
    },
    advance(seconds, held, point) {
      // A suspended tab must never produce a large integration step.
      const elapsed = Math.min(.1, seconds);
      const steps = Math.ceil(elapsed * (held?.moving ? 56 : 30));
      for (let i = 0; i < steps; i++) step(elapsed / steps, held, point);
    }
  };
}
