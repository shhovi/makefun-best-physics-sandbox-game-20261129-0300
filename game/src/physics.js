// Hand-written 2D rigid-body engine for Gizmo Yard (no external physics library).
// Bodies are circles or oriented boxes. Collisions use closest-point tests
// for circles and a separating-axis test (SAT) for box pairs, resolved with
// sequential impulses that include restitution and Coulomb-style friction.

import { MATERIALS, PHYSICS, WORLD } from './config.js';

let nextId = 1;

export function makeCircle(x, y, r, materialId, kind = 'ball') {
  const m = MATERIALS[materialId];
  const mass = Math.PI * r * r * m.density;
  return {
    id: nextId++, type: 'circle', kind, material: materialId,
    x, y, vx: 0, vy: 0, angle: 0, angVel: 0, r,
    mass, invMass: 1 / mass, inertia: 0.5 * mass * r * r,
    invInertia: 2 / (mass * r * r),
    restitution: m.restitution, friction: m.friction,
    isStatic: false, asleep: false, homeX: x, homeY: y, dead: false,
  };
}

export function makeBox(x, y, w, h, materialId, kind = 'crate', angle = 0) {
  const m = MATERIALS[materialId];
  const mass = w * h * m.density;
  const inertia = (mass * (w * w + h * h)) / 12;
  return {
    id: nextId++, type: 'box', kind, material: materialId,
    x, y, vx: 0, vy: 0, angle, angVel: 0, w, h,
    mass, invMass: 1 / mass, inertia, invInertia: 1 / inertia,
    restitution: m.restitution, friction: m.friction,
    isStatic: false, asleep: false, homeX: x, homeY: y, dead: false,
  };
}

export function makeStaticBox(x, y, w, h, angle = 0, kind = 'ground') {
  return {
    id: nextId++, type: 'box', kind, material: 'steel',
    x, y, vx: 0, vy: 0, angle, angVel: 0, w, h,
    mass: 0, invMass: 0, inertia: 0, invInertia: 0,
    restitution: 0.1, friction: 0.85, isStatic: true, asleep: false,
    homeX: x, homeY: y, dead: false,
  };
}

export function boxCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([lx, ly]) => ({
    x: b.x + lx * c - ly * s,
    y: b.y + lx * s + ly * c,
  }));
}

export function bodyTop(b) {
  if (b.type === 'circle') return b.y - b.r;
  return Math.min(...boxCorners(b).map((p) => p.y));
}

function pointVelocity(b, px, py) {
  const rx = px - b.x, ry = py - b.y;
  return { x: b.vx - b.angVel * ry, y: b.vy + b.angVel * rx };
}

function applyImpulse(b, ix, iy, px, py) {
  if (b.isStatic) return;
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  const rx = px - b.x, ry = py - b.y;
  b.angVel += (rx * iy - ry * ix) * b.invInertia;
  b.asleep = false;
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const pen = a.r + b.r - dist;
  if (pen <= 0) return null;
  const nx = dist > 0.0001 ? dx / dist : 1;
  const ny = dist > 0.0001 ? dy / dist : 0;
  return { nx, ny, pen, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const hw = box.w / 2, hh = box.h / 2;
  const qx = Math.max(-hw, Math.min(hw, lx));
  const qy = Math.max(-hh, Math.min(hh, ly));
  const inside = qx === lx && qy === ly;
  let nlx, nly, pen;
  if (inside) {
    const left = lx + hw, right = hw - lx, top = ly + hh, bottom = hh - ly;
    const min = Math.min(left, right, top, bottom);
    if (min === left) { nlx = -1; nly = 0; pen = circle.r + left; }
    else if (min === right) { nlx = 1; nly = 0; pen = circle.r + right; }
    else if (min === top) { nlx = 0; nly = -1; pen = circle.r + top; }
    else { nlx = 0; nly = 1; pen = circle.r + bottom; }
  } else {
    const ex = lx - qx, ey = ly - qy;
    const dist = Math.hypot(ex, ey);
    if (dist >= circle.r) return null;
    nlx = ex / dist; nly = ey / dist; pen = circle.r - dist;
  }
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  const nx = nlx * wc - nly * ws, ny = nlx * ws + nly * wc;
  const wx = box.x + qx * wc - qy * ws, wy = box.y + qx * ws + qy * wc;
  // Normal points from box toward circle; caller expects a->b direction.
  return { nx: -nx, ny: -ny, pen, px: wx, py: wy };
}

function projectBox(b, ax, ay) {
  const pts = boxCorners(b).map((p) => p.x * ax + p.y * ay);
  return [Math.min(...pts), Math.max(...pts)];
}

function collideBoxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    axes.push([c, s], [-s, c]);
  }
  let best = null;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = projectBox(a, ax, ay);
    const [minB, maxB] = projectBox(b, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (!best || overlap < best.pen) best = { nx: ax, ny: ay, pen: overlap };
  }
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * best.nx + dy * best.ny < 0) { best.nx *= -1; best.ny *= -1; }
  // Contact point: average of corners of each box inside the other, so
  // stacked boxes get support torque instead of jittering around midpoints.
  const inside = (p, body) => {
    const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
    const lx = (p.x - body.x) * c - (p.y - body.y) * s;
    const ly = (p.x - body.x) * s + (p.y - body.y) * c;
    return Math.abs(lx) <= body.w / 2 + 1 && Math.abs(ly) <= body.h / 2 + 1;
  };
  const pts = [
    ...boxCorners(a).filter((p) => inside(p, b)),
    ...boxCorners(b).filter((p) => inside(p, a)),
  ];
  if (pts.length > 0) {
    best.px = pts.reduce((n, p) => n + p.x, 0) / pts.length;
    best.py = pts.reduce((n, p) => n + p.y, 0) / pts.length;
  } else {
    best.px = (a.x + b.x) / 2 + best.nx * best.pen * 0.25;
    best.py = (a.y + b.y) / 2 + best.ny * best.pen * 0.25;
  }
  return best;
}

export function collide(a, b) {
  if (a.type === 'circle' && b.type === 'circle') return collideCircleCircle(a, b);
  if (a.type === 'circle' && b.type === 'box') return collideCircleBox(a, b);
  if (a.type === 'box' && b.type === 'circle') {
    const hit = collideCircleBox(b, a);
    if (hit) { hit.nx *= -1; hit.ny *= -1; }
    return hit;
  }
  return collideBoxBox(a, b);
}

function resolve(a, b, hit, events) {
  const { nx, ny, pen, px, py } = hit;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const corr = (Math.max(pen - 0.4, 0) * 0.7) / totalInv;
  if (!a.isStatic) { a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass; }
  if (!b.isStatic) { b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass; }

  const va = pointVelocity(a, px, py), vb = pointVelocity(b, px, py);
  const rvx = vb.x - va.x, rvy = vb.y - va.y;
  const velN = rvx * nx + rvy * ny;
  if (velN < 0) {
    const e = Math.min(a.restitution, b.restitution);
    const rax = px - a.x, ray = py - a.y, rbx = px - b.x, rby = py - b.y;
    const raCross = rax * ny - ray * nx, rbCross = rbx * ny - rby * nx;
    const denom = totalInv + raCross * raCross * a.invInertia + rbCross * rbCross * b.invInertia;
    const j = (-(1 + e) * velN) / denom;
    applyImpulse(a, -j * nx, -j * ny, px, py);
    applyImpulse(b, j * nx, j * ny, px, py);
    // Friction along the tangent, clamped by the normal impulse.
    const tx = -ny, ty = nx;
    const va2 = pointVelocity(a, px, py), vb2 = pointVelocity(b, px, py);
    const velT = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
    const raT = rax * ty - ray * tx, rbT = rbx * ty - rby * tx;
    const denomT = totalInv + raT * raT * a.invInertia + rbT * rbT * b.invInertia;
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -velT / denomT;
    jt = Math.max(-j * mu, Math.min(j * mu, jt));
    applyImpulse(a, -jt * tx, -jt * ty, px, py);
    applyImpulse(b, jt * tx, jt * ty, px, py);
    events.push({ type: 'hit', impulse: Math.abs(j), x: px, y: py, a, b });
    if (Math.abs(j) > PHYSICS.barrelImpulseThreshold) {
      if (a.kind === 'barrel' && !a.dead) events.push({ type: 'detonate', body: a });
      if (b.kind === 'barrel' && !b.dead) events.push({ type: 'detonate', body: b });
    }
  }
}

export function explode(world, barrel) {
  const m = MATERIALS.barrel;
  barrel.dead = true;
  world.effects.push({ type: 'blast', x: barrel.x, y: barrel.y, t: 0, radius: m.blastRadius });
  for (const b of world.bodies) {
    if (b === barrel || b.isStatic || b.dead) continue;
    const dx = b.x - barrel.x, dy = b.y - barrel.y;
    const dist = Math.max(24, Math.hypot(dx, dy));
    if (dist > m.blastRadius * 1.6) continue;
    const fall = 1 - dist / (m.blastRadius * 1.6);
    const power = m.blastPower * fall;
    b.vx += (dx / dist) * power;
    b.vy += (dy / dist) * power - 140 * fall;
    b.angVel += ((dx * 0.01) - (dy * 0.008)) * fall;
    b.asleep = false;
  }
  world.bodies = world.bodies.filter((b) => b !== barrel);
}

function solveConstraints(world) {
  for (const c of world.constraints) {
    const a = c.a, b = c.b;
    if (!a || !b || a.dead || b.dead) continue;
    if (c.type === 'rope') {
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      if (dist <= c.length) continue;
      const diff = (dist - c.length) / dist;
      const totalInv = a.invMass + b.invMass;
      if (totalInv === 0) continue;
      if (!a.isStatic) { a.x += dx * diff * (a.invMass / totalInv); a.y += dy * diff * (a.invMass / totalInv); }
      if (!b.isStatic) { b.x -= dx * diff * (b.invMass / totalInv); b.y -= dy * diff * (b.invMass / totalInv); }
    } else if (c.type === 'pin') {
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const diff = (dist - c.length) / dist;
      const totalInv = a.invMass + b.invMass;
      if (totalInv === 0) continue;
      if (!a.isStatic) { a.x += dx * diff * (a.invMass / totalInv) * 0.9; a.y += dy * diff * (a.invMass / totalInv) * 0.9; }
      if (!b.isStatic) { b.x -= dx * diff * (b.invMass / totalInv) * 0.9; b.y -= dy * diff * (b.invMass / totalInv) * 0.9; }
    }
  }
}

export function stepWorld(world, dt, events) {
  const sub = PHYSICS.substeps;
  const sdt = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of world.bodies) {
      if (b.isStatic || b.dead) continue;
      b.vy += world.gravity * sdt;
      if (b.kind === 'balloon') {
        b.vy -= MATERIALS.balloon.lift * sdt;
        b.vy = Math.max(b.vy, -170);
        b.vx *= 0.995;
      }
      if (b.kind === 'cart') b.vx *= 0.999;
      b.vx *= PHYSICS.linearDamping;
      b.vy *= PHYSICS.linearDamping;
      b.angVel *= PHYSICS.angularDamping;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > PHYSICS.maxSpeed) { b.vx *= PHYSICS.maxSpeed / speed; b.vy *= PHYSICS.maxSpeed / speed; }
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      b.angle += b.angVel * sdt;
      // Soft yard bounds keep parts in play without extra bodies.
      const rad = b.type === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
      if (b.x < WORLD.wallLeft + rad * 0.4) { b.x = WORLD.wallLeft + rad * 0.4; b.vx = Math.abs(b.vx) * 0.4; }
      if (b.x > WORLD.wallRight - rad * 0.4) { b.x = WORLD.wallRight - rad * 0.4; b.vx = -Math.abs(b.vx) * 0.4; }
      if (b.y < 30) { b.y = 30; b.vy = Math.abs(b.vy) * 0.3; }
    }
    solveConstraints(world);
    for (let iter = 0; iter < PHYSICS.iterations; iter++) {
      const bodies = world.bodies;
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i], b = bodies[j];
          if (a.isStatic && b.isStatic) continue;
          if (a.dead || b.dead) continue;
          const hit = collide(a, b);
          if (hit) resolve(a, b, hit, events);
        }
      }
    }
    // Detonations are processed after contacts so impulses stay consistent.
    const pending = events.filter((e) => e.type === 'detonate');
    for (const e of pending) if (!e.body.dead) explode(world, e.body);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].type === 'detonate') events.splice(i, 1);
  }
  for (const fx of world.effects) fx.t += dt;
  world.effects = world.effects.filter((fx) => fx.t < 0.7);
}
