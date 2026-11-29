// Gizmo Yard physics: rigid circles and oriented boxes, impulse solver,
// rope and pin distance constraints, explosions. No library — written for
// this game so every part's weight and bounce is tuned by hand.

import { MATERIALS, WORLD } from './config.js';

let nextId = 1;

export function makeBody(kind, x, y, opts = {}) {
  const mat = MATERIALS[kind] || MATERIALS.crate;
  const shape = opts.shape || (kind === 'ball' || kind === 'steel' || kind === 'wheel' || kind === 'balloon' ? 'circle' : 'box');
  const body = {
    id: nextId++,
    kind,
    shape,
    x, y,
    vx: opts.vx || 0, vy: opts.vy || 0,
    angle: opts.angle || 0,
    av: opts.av || 0,
    w: opts.w || 46, h: opts.h || 46,
    r: opts.r || 22,
    isStatic: !!opts.isStatic,
    friction: mat.friction,
    restitution: mat.restitution,
    buoyant: kind === 'balloon',
    explosive: kind === 'barrel',
    motor: !!opts.motor,
    tag: opts.tag || '',
    bornAt: 0,
    flash: 0,
  };
  const area = shape === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
  body.mass = body.isStatic ? Infinity : Math.max(0.05, (area / 1000) * mat.density);
  body.invMass = body.isStatic ? 0 : 1 / body.mass;
  const inertia = shape === 'circle'
    ? 0.5 * body.mass * body.r * body.r
    : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  body.invInertia = body.isStatic ? 0 : 1 / inertia;
  return body;
}

export function bodyCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [
    { x: b.x + (-hw) * c - (-hh) * s, y: b.y + (-hw) * s + (-hh) * c },
    { x: b.x + ( hw) * c - (-hh) * s, y: b.y + ( hw) * s + (-hh) * c },
    { x: b.x + ( hw) * c - ( hh) * s, y: b.y + ( hw) * s + ( hh) * c },
    { x: b.x + (-hw) * c - ( hh) * s, y: b.y + (-hw) * s + ( hh) * c },
  ];
}

export function pointInBody(b, px, py) {
  if (b.shape === 'circle') {
    const dx = px - b.x, dy = py - b.y;
    return dx * dx + dy * dy <= b.r * b.r;
  }
  const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
  const dx = px - b.x, dy = py - b.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

function supportPoint(b, dx, dy) {
  if (b.shape === 'circle') {
    const len = Math.hypot(dx, dy) || 1;
    return { x: b.x + (dx / len) * b.r, y: b.y + (dy / len) * b.r };
  }
  let best = null, bestDot = -Infinity;
  for (const p of bodyCorners(b)) {
    const d = p.x * dx + p.y * dy;
    if (d > bestDot) { bestDot = d; best = p; }
  }
  return best;
}

// ---- collision detection -------------------------------------------------
// Returns contact list {nx, ny, depth, px, py} with the normal pointing
// from body A toward body B.

function collideCircles(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const rr = a.r + b.r;
  if (dist >= rr || dist === 0) return [];
  const nx = dx / dist, ny = dy / dist;
  return [{ nx, ny, depth: rr - dist, px: a.x + nx * a.r, py: a.y + ny * a.r }];
}

function collideCircleBox(circle, box, flip) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const hw = box.w / 2, hh = box.h / 2;
  const qx = Math.max(-hw, Math.min(hw, lx));
  const qy = Math.max(-hh, Math.min(hh, ly));
  let ddx = lx - qx, ddy = ly - qy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq > circle.r * circle.r) return [];
  let nlx, nly, depth;
  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    nlx = ddx / dist; nly = ddy / dist;
    depth = circle.r - dist;
  } else {
    // Centre inside the box: push out along the shallowest face.
    const px = hw - Math.abs(lx), py = hh - Math.abs(ly);
    if (px < py) { nlx = lx >= 0 ? 1 : -1; nly = 0; depth = circle.r + px; }
    else { nlx = 0; nly = ly >= 0 ? 1 : -1; depth = circle.r + py; }
  }
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  let nx = nlx * wc - nly * ws, ny = nlx * ws + nly * wc;
  const px = box.x + qx * wc - qy * ws, py = box.y + qx * ws + qy * wc;
  if (flip) { nx = -nx; ny = -ny; }
  return [{ nx, ny, depth, px, py }];
}

function projectOnAxis(b, ax, ay) {
  if (b.shape === 'circle') {
    const c = b.x * ax + b.y * ay;
    return [c - b.r, c + b.r];
  }
  let min = Infinity, max = -Infinity;
  for (const p of bodyCorners(b)) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

function clipSegment(points, nx, ny, offset) {
  const out = [];
  if (points.length < 2) return out;
  const d0 = points[0].x * nx + points[0].y * ny - offset;
  const d1 = points[1].x * nx + points[1].y * ny - offset;
  if (d0 <= 0) out.push(points[0]);
  if (d1 <= 0) out.push(points[1]);
  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1);
    out.push({
      x: points[0].x + (points[1].x - points[0].x) * t,
      y: points[0].y + (points[1].y - points[0].y) * t,
    });
  }
  return out;
}

function collideBoxes(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    axes.push([c, s], [-s, c]);
  }
  let bestOverlap = Infinity, bestAxis = null, bestOwner = null;
  for (let i = 0; i < axes.length; i++) {
    const [ax, ay] = axes[i];
    const [minA, maxA] = projectOnAxis(a, ax, ay);
    const [minB, maxB] = projectOnAxis(b, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return [];
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = [ax, ay];
      bestOwner = i < 2 ? a : b;
    }
  }
  let [nx, ny] = bestAxis;
  const dcx = b.x - a.x, dcy = b.y - a.y;
  if (nx * dcx + ny * dcy < 0) { nx = -nx; ny = -ny; }
  // Reference face on the owner, incident face on the other body, clipped.
  const ref = bestOwner;
  const inc = ref === a ? b : a;
  const refNormal = ref === a ? [nx, ny] : [-nx, -ny];
  const refSupport = supportPoint(ref, refNormal[0], refNormal[1]);
  const refOffset = refSupport.x * refNormal[0] + refSupport.y * refNormal[1];
  const incCorners = bodyCorners(inc);
  let incFace = null, incBest = Infinity;
  for (let i = 0; i < 4; i++) {
    const p0 = incCorners[i], p1 = incCorners[(i + 1) % 4];
    const ex = p1.x - p0.x, ey = p1.y - p0.y;
    const len = Math.hypot(ex, ey) || 1;
    const fnx = ey / len, fny = -ex / len;
    const d = fnx * refNormal[0] + fny * refNormal[1];
    if (d < incBest) { incBest = d; incFace = [p0, p1]; }
  }
  if (!incFace) return [];
  const tx = -refNormal[1], ty = refNormal[0];
  const refCorners = bodyCorners(ref);
  let minT = Infinity, maxT = -Infinity;
  for (const p of refCorners) {
    const t = p.x * tx + p.y * ty;
    if (t < minT) minT = t;
    if (t > maxT) maxT = t;
  }
  let clipped = clipSegment(incFace, -tx, -ty, -minT);
  clipped = clipSegment(clipped, tx, ty, maxT);
  const contacts = [];
  for (const p of clipped) {
    const depth = refOffset - (p.x * refNormal[0] + p.y * refNormal[1]);
    if (depth >= -0.5) contacts.push({ nx, ny, depth: Math.max(depth, 0), px: p.x, py: p.y });
  }
  if (contacts.length === 0) {
    const p = supportPoint(inc, refNormal[0], refNormal[1]);
    contacts.push({ nx, ny, depth: bestOverlap, px: p.x, py: p.y });
  }
  return contacts;
}

export function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircles(a, b);
  if (a.shape === 'circle') return collideCircleBox(a, b, true);
  if (b.shape === 'circle') return collideCircleBox(b, a, false);
  return collideBoxes(a, b);
}

// ---- solver --------------------------------------------------------------

function applyImpulse(b, ix, iy, px, py) {
  if (b.asleep) return;
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  b.av += ((px - b.x) * iy - (py - b.y) * ix) * b.invInertia;
}

// Sleeping bodies act static until a real impact wakes them; this keeps
// tall stacks from creeping and toppling on solver noise alone.
function wake(b) {
  b.asleep = false;
  b.sleepTime = 0;
}

function effInvMass(b) { return b.asleep ? 0 : b.invMass; }
function effInvInertia(b) { return b.asleep ? 0 : b.invInertia; }

function solveContact(a, b, c, onImpact) {
  const rax = c.px - a.x, ray = c.py - a.y;
  const rbx = c.px - b.x, rby = c.py - b.y;
  const rvx = (b.vx - b.av * rby) - (a.vx - a.av * ray);
  const rvy = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
  const velAlongNormal = rvx * c.nx + rvy * c.ny;
  if (velAlongNormal < -55) { wake(a); wake(b); }
  const raCrossN = rax * c.ny - ray * c.nx;
  const rbCrossN = rbx * c.ny - rby * c.nx;
  const massNormal = effInvMass(a) + effInvMass(b)
    + raCrossN * raCrossN * effInvInertia(a)
    + rbCrossN * rbCrossN * effInvInertia(b);
  if (massNormal <= 0) return;
  const restitution = Math.min(a.restitution, b.restitution);
  const bounce = velAlongNormal < -90 ? -restitution * velAlongNormal : 0;
  let jn = -(velAlongNormal - bounce) / massNormal;
  const oldAcc = c.accNormal || 0;
  c.accNormal = Math.max(0, oldAcc + jn);
  jn = c.accNormal - oldAcc;
  applyImpulse(a, -jn * c.nx, -jn * c.ny, c.px, c.py);
  applyImpulse(b, jn * c.nx, jn * c.ny, c.px, c.py);
  if (onImpact && velAlongNormal < -160 && !c.reported) {
    c.reported = true;
    onImpact(a, b, c, -velAlongNormal);
  }
  // Friction, clamped by the accumulated normal impulse.
  const rvx2 = (b.vx - b.av * rby) - (a.vx - a.av * ray);
  const rvy2 = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
  const tx = -c.ny, ty = c.nx;
  const velTangent = rvx2 * tx + rvy2 * ty;
  const raCrossT = rax * ty - ray * tx;
  const rbCrossT = rbx * ty - rby * tx;
  const massTangent = effInvMass(a) + effInvMass(b)
    + raCrossT * raCrossT * effInvInertia(a)
    + rbCrossT * rbCrossT * effInvInertia(b);
  if (massTangent <= 0) return;
  let jt = -velTangent / massTangent;
  const mu = Math.sqrt(a.friction * b.friction);
  const maxFriction = mu * c.accNormal;
  const oldAccT = c.accTangent || 0;
  c.accTangent = Math.max(-maxFriction, Math.min(maxFriction, oldAccT + jt));
  jt = c.accTangent - oldAccT;
  applyImpulse(a, -jt * tx, -jt * ty, c.px, c.py);
  applyImpulse(b, jt * tx, jt * ty, c.px, c.py);
}

function correctPositions(a, b, c) {
  const totalInv = effInvMass(a) + effInvMass(b);
  if (totalInv <= 0) return;
  const percent = 0.55, slop = 0.4;
  const magnitude = (Math.max(c.depth - slop, 0) / totalInv) * percent;
  a.x -= c.nx * magnitude * effInvMass(a);
  a.y -= c.ny * magnitude * effInvMass(a);
  b.x += c.nx * magnitude * effInvMass(b);
  b.y += c.ny * magnitude * effInvMass(b);
}

// Distance constraint between two anchor points. `rope` only pulls;
// `pin` holds the exact distance (cart wheels, hinges).
export function makeConstraint(type, a, b, ax, ay, bx, by) {
  const pa = anchorWorld(a, ax, ay), pb = anchorWorld(b, bx, by);
  return {
    type, a, b, ax, ay, bx, by,
    length: Math.hypot(pb.x - pa.x, pb.y - pa.y),
  };
}

export function anchorWorld(b, lx, ly) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function solveConstraint(con) {
  const pa = anchorWorld(con.a, con.ax, con.ay);
  const pb = anchorWorld(con.b, con.bx, con.by);
  let dx = pb.x - pa.x, dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return;
  if (con.type === 'rope' && dist <= con.length) return;
  if (Math.abs(dist - con.length) > 5) { wake(con.a); wake(con.b); }
  if (con.a.asleep && con.b.asleep) return;
  dx /= dist; dy /= dist;
  const rax = pa.x - con.a.x, ray = pa.y - con.a.y;
  const rbx = pb.x - con.b.x, rby = pb.y - con.b.y;
  const rvx = (con.b.vx - con.b.av * rby) - (con.a.vx - con.a.av * ray);
  const rvy = (con.b.vy + con.b.av * rbx) - (con.a.vy + con.a.av * rax);
  const vel = rvx * dx + rvy * dy;
  const raCross = rax * dy - ray * dx;
  const rbCross = rbx * dy - rby * dx;
  const mass = con.a.invMass + con.b.invMass
    + raCross * raCross * con.a.invInertia
    + rbCross * rbCross * con.b.invInertia;
  if (mass <= 0) return;
  const bias = ((dist - con.length) * 0.18) / (1 / 60);
  const j = -(vel + bias * (1 / 60)) / mass;
  applyImpulse(con.a, -j * dx, -j * dy, pa.x, pa.y);
  applyImpulse(con.b, j * dx, j * dy, pb.x, pb.y);
  // Gentle positional pull so ropes do not stretch forever.
  const totalInv = effInvMass(con.a) + effInvMass(con.b);
  if (totalInv > 0 && (con.type === 'pin' || dist > con.length)) {
    const pull = ((dist - con.length) * 0.25) / totalInv;
    con.a.x += dx * pull * effInvMass(con.a);
    con.a.y += dy * pull * effInvMass(con.a);
    con.b.x -= dx * pull * effInvMass(con.b);
    con.b.y -= dy * pull * effInvMass(con.b);
  }
}

// One fixed step of the whole world. `hooks.onImpact(a, b, contact, speed)`
// feeds sound and particles; `hooks.onExplode(body)` handles barrels.
export function stepWorld(world, dt, hooks) {
  const { bodies, constraints, gravity, wind } = world;
  const sub = WORLD.substeps;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of bodies) {
      if (b.isStatic || b.asleep) continue;
      const lift = b.buoyant ? -gravity * 1.9 : 0;
      b.vy += (gravity + lift) * h;
      b.vx += wind * h * (b.buoyant ? 2.2 : 0.25);
      const drag = b.buoyant ? 0.995 : 0.9995;
      b.vx *= drag; b.vy *= drag; b.av *= 0.999;
      if (b.motor && world.drive !== 0) {
        const target = world.drive * 9;
        b.av += (target - b.av) * Math.min(1, h * 6);
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.av * h;
      if (b.y > WORLD.height + 400) b.dead = true;
      if (b.x < -300 || b.x > WORLD.width + 300) b.dead = true;
    }
    // Broad phase is a plain double loop: the yard holds at most a few
    // hundred parts and the cap in config keeps this cheap.
    const contacts = [];
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        if (a.isStatic && b.isStatic) continue;
        const reach = (a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2)
          + (b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2);
        const dx = b.x - a.x, dy = b.y - a.y;
        if (dx * dx + dy * dy > reach * reach) continue;
        for (const c of collide(a, b)) contacts.push({ a, b, c });
      }
    }
    for (let it = 0; it < WORLD.solverIterations; it++) {
      for (const { a, b, c } of contacts) solveContact(a, b, c, it === 0 ? hooks.onImpact : null);
      for (const con of constraints) solveConstraint(con);
      if (world.mouseSpring) solveMouseSpring(world.mouseSpring, h);
    }
    for (const { a, b, c } of contacts) correctPositions(a, b, c);
    for (const b of bodies) {
      if (b.isStatic || b.asleep) continue;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 9 && Math.abs(b.av) < 0.09) {
        b.sleepTime = (b.sleepTime || 0) + h;
        if (b.sleepTime > 0.35) {
          b.asleep = true;
          b.vx = 0; b.vy = 0; b.av = 0;
        }
      } else {
        b.sleepTime = 0;
      }
    }
  }
  world.bodies = bodies.filter((b) => !b.dead);
  const alive = new Set(world.bodies.map((b) => b.id));
  world.constraints = constraints.filter((c) => alive.has(c.a.id) && alive.has(c.b.id));
}

function solveMouseSpring(spring, h) {
  const b = spring.body;
  if (!b || b.isStatic) return;
  wake(b);
  const p = anchorWorld(b, spring.lx, spring.ly);
  const dx = spring.x - p.x, dy = spring.y - p.y;
  const stiffness = 42 * b.mass;
  const ix = (dx * stiffness - b.vx * b.mass * 2.4) * h;
  const iy = (dy * stiffness - b.vy * b.mass * 2.4) * h;
  const maxImpulse = 2600 * b.mass * h;
  const len = Math.hypot(ix, iy);
  const scale = len > maxImpulse ? maxImpulse / len : 1;
  applyImpulse(b, ix * scale, iy * scale, p.x, p.y);
}

// Radial blast: shoves every part away from the point, harder up close.
export function explodeAt(world, x, y, power) {
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    wake(b);
    const dx = b.x - x, dy = b.y - y;
    const dist = Math.max(18, Math.hypot(dx, dy));
    const falloff = Math.max(0, 1 - dist / 330);
    if (falloff <= 0) continue;
    const force = power * falloff * falloff;
    b.vx += (dx / dist) * force;
    b.vy += (dy / dist) * force - force * 0.35;
    b.av += (Math.random() - 0.5) * force * 0.02;
    b.flash = 1;
  }
}

export function topmostBodyAt(bodies, x, y) {
  for (let i = bodies.length - 1; i >= 0; i--) {
    if (pointInBody(bodies[i], x, y)) return bodies[i];
  }
  return null;
}
