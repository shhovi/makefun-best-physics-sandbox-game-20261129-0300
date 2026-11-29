// Gizmo Yard world: scene builders, part spawning, challenge tracking.
// A scene is statics (ground, ramps, platforms) plus dynamic parts and
// the ropes and pins that tie them together.

import { WORLD } from './config.js';
import { makeBody, makeConstraint } from './physics.js';

export function makeWorld() {
  return {
    bodies: [],
    constraints: [],
    gravity: WORLD.gravity.earth,
    gravityName: 'earth',
    wind: 0,
    drive: 0,
    mouseSpring: null,
    time: 0,
    challenge: null,
    challengeState: null,
    result: null,
    sceneName: 'castle',
  };
}

function add(world, body) {
  world.bodies.push(body);
  return body;
}

function ground(world) {
  add(world, makeBody('stone', WORLD.width / 2, WORLD.groundY + 36, {
    isStatic: true, w: WORLD.width + 400, h: 72, tag: 'ground',
  }));
  add(world, makeBody('stone', -14, WORLD.height / 2, { isStatic: true, w: 28, h: WORLD.height * 2, tag: 'wall' }));
  add(world, makeBody('stone', WORLD.width + 14, WORLD.height / 2, { isStatic: true, w: 28, h: WORLD.height * 2, tag: 'wall' }));
}

function crate(world, x, y, opts = {}) {
  return add(world, makeBody('crate', x, y, { w: 46, h: 46, ...opts }));
}

function stoneBlock(world, x, y, opts = {}) {
  return add(world, makeBody('stone', x, y, { w: 52, h: 40, ...opts }));
}

export function spawnCart(world, x, y) {
  const chassis = add(world, makeBody('chassis', x, y, { w: 108, h: 26, tag: 'cart' }));
  const wheelL = add(world, makeBody('wheel', x - 38, y + 24, { r: 17, motor: true, tag: 'cart' }));
  const wheelR = add(world, makeBody('wheel', x + 38, y + 24, { r: 17, motor: true, tag: 'cart' }));
  world.constraints.push(makeConstraint('pin', chassis, wheelL, -38, 12, 0, 0));
  world.constraints.push(makeConstraint('pin', chassis, wheelR, 38, 12, 0, 0));
  return chassis;
}

export function spawnPart(world, kind, x, y, angle = 0) {
  if (kind === 'cart') return spawnCart(world, x, y);
  const sizes = {
    crate: { w: 46, h: 46 },
    plank: { w: 150, h: 18 },
    ball: { r: 21 },
    steel: { r: 26 },
    wheel: { r: 20, motor: true },
    barrel: { w: 36, h: 50 },
    balloon: { r: 24 },
  };
  return add(world, makeBody(kind, x, y, { ...sizes[kind], angle }));
}

// ---- scenes --------------------------------------------------------------

function buildCastle(world) {
  ground(world);
  const baseX = 880, g = WORLD.groundY;
  // Two stone feet, crate walls, a plank roof and the golden crown crate.
  stoneBlock(world, baseX - 90, g - 20);
  stoneBlock(world, baseX + 90, g - 20);
  for (let row = 0; row < 4; row++) {
    crate(world, baseX - 90, g - 63 - row * 47);
    crate(world, baseX + 90, g - 63 - row * 47);
  }
  add(world, makeBody('plank', baseX, g - 236, { w: 250, h: 18 }));
  crate(world, baseX - 40, g - 268);
  crate(world, baseX + 40, g - 268);
  const crown = crate(world, baseX, g - 314, { tag: 'crown' });
  add(world, makeBody('ball', baseX - 40, g - 310, { r: 19 }));
  add(world, makeBody('ball', baseX + 40, g - 310, { r: 19 }));
  // A barrel tucked inside and ammunition on the left.
  add(world, makeBody('barrel', baseX, g - 25, { w: 36, h: 50 }));
  add(world, makeBody('steel', 210, g - 27, { r: 26 }));
  add(world, makeBody('steel', 280, g - 27, { r: 26 }));
  crate(world, 150, g - 23);
  crate(world, 150, g - 70);
  add(world, makeBody('plank', 360, g - 60, { w: 190, h: 16, angle: -0.42, isStatic: true, tag: 'ramp' }));
  spawnCart(world, 120, g - 60);
  return crown;
}

function buildRampYard(world) {
  ground(world);
  const g = WORLD.groundY;
  // A long static launch ramp with a lip, then open ground with distance
  // markers and a landing pad far right.
  add(world, makeBody('plank', 300, g - 78, { w: 430, h: 18, angle: 0.30, isStatic: true, tag: 'ramp' }));
  add(world, makeBody('plank', 505, g - 128, { w: 90, h: 16, angle: -0.55, isStatic: true, tag: 'ramp' }));
  stoneBlock(world, 170, g - 20);
  stoneBlock(world, 170, g - 61);
  crate(world, 1080, g - 23);
  crate(world, 1130, g - 23);
  crate(world, 1105, g - 70);
  add(world, makeBody('ball', 980, g - 21, { r: 21 }));
  add(world, makeBody('barrel', 760, g - 25, { w: 36, h: 50 }));
  spawnCart(world, 150, g - 150);
}

function buildBridge(world) {
  ground(world);
  const g = WORLD.groundY;
  // Two stone piers with a gap, a rope-and-plank bridge sagging between.
  stoneBlock(world, 300, g - 20); stoneBlock(world, 300, g - 61); stoneBlock(world, 300, g - 102);
  stoneBlock(world, 980, g - 20); stoneBlock(world, 980, g - 61); stoneBlock(world, 980, g - 102);
  const planks = [];
  for (let i = 0; i < 7; i++) {
    const x = 368 + i * 90;
    const sag = Math.sin((i / 6) * Math.PI) * 26;
    planks.push(add(world, makeBody('plank', x, g - 128 + sag, { w: 86, h: 14 })));
  }
  const pierL = world.bodies.find((b) => b.x === 300 && b.y === g - 102);
  const pierR = world.bodies.find((b) => b.x === 980 && b.y === g - 102);
  world.constraints.push(makeConstraint('rope', pierL, planks[0], 20, -16, -40, 0));
  world.constraints.push(makeConstraint('rope', pierR, planks[6], -20, -16, 40, 0));
  for (let i = 0; i < 6; i++) {
    world.constraints.push(makeConstraint('rope', planks[i], planks[i + 1], 40, 0, -40, 0));
  }
  add(world, makeBody('ball', 240, g - 150, { r: 21, vx: 120 }));
  crate(world, 1060, g - 23);
  add(world, makeBody('balloon', 1120, g - 140, { r: 24 }));
  const liftCrate = crate(world, 1120, g - 60);
  const balloon = world.bodies[world.bodies.length - 2];
  world.constraints.push(makeConstraint('rope', balloon, liftCrate, 0, 20, 0, -23));
  spawnCart(world, 180, g - 60);
}

function buildYard(world) {
  ground(world);
  const g = WORLD.groundY;
  crate(world, 220, g - 23);
  crate(world, 270, g - 23);
  add(world, makeBody('ball', 340, g - 21, { r: 21 }));
  add(world, makeBody('plank', 420, g - 9, { w: 150, h: 18 }));
}

const BUILDERS = { castle: buildCastle, ramp: buildRampYard, bridge: buildBridge, yard: buildYard };

export function loadScene(world, sceneId) {
  world.bodies = [];
  world.constraints = [];
  world.mouseSpring = null;
  world.time = 0;
  world.result = null;
  world.sceneName = sceneId;
  (BUILDERS[sceneId] || buildYard)(world);
}

// ---- challenges ----------------------------------------------------------

export function startChallenge(world, challenge) {
  world.challenge = challenge;
  world.challengeState = { holdTime: 0, best: 0, startTime: world.time, done: false };
  loadScene(world, challenge.scene);
  world.challengeState.startTime = 0;
}

export function updateChallenge(world, dt) {
  const ch = world.challenge;
  if (!ch || world.result) return;
  const st = world.challengeState;
  const g = WORLD.groundY;
  if (ch.id === 'topple') {
    const crown = world.bodies.find((b) => b.tag === 'crown');
    if (!crown || crown.y > g - 40) {
      const seconds = world.time - st.startTime;
      const stars = seconds < 25 ? 3 : seconds < 50 ? 2 : 1;
      world.result = { title: 'Tower toppled!', stars, detail: `Crown down in ${seconds.toFixed(1)} s` };
    }
  } else if (ch.id === 'stack') {
    const lineY = g - 300;
    let highest = g;
    for (const b of world.bodies) {
      if (b.isStatic) continue;
      const top = b.y - (b.shape === 'circle' ? b.r : b.h / 2);
      if (top < highest) highest = top;
    }
    if (highest < lineY) {
      st.holdTime += dt;
      if (st.holdTime >= 3) {
        world.result = { title: 'Stack held!', stars: 3, detail: 'Your tower cleared the line for 3 s' };
      }
    } else {
      st.holdTime = Math.max(0, st.holdTime - dt * 2);
    }
    st.best = Math.max(st.best, Math.round((g - highest) / 10));
  } else if (ch.id === 'flight') {
    const cart = world.bodies.find((b) => b.tag === 'cart' && b.kind === 'chassis');
    if (cart) {
      const metres = Math.max(0, Math.round((cart.x - 540) / 10));
      st.best = Math.max(st.best, metres);
      const settled = Math.abs(cart.vx) < 25 && Math.abs(cart.vy) < 25 && world.time > 4;
      if (settled && st.best > 0) {
        const stars = st.best >= 40 ? 3 : st.best >= 25 ? 2 : 1;
        world.result = { title: st.best >= 40 ? 'Flight cleared!' : 'Cart landed', stars, detail: `Best distance ${st.best} m` };
      }
    }
  }
}

export function challengeProgress(world) {
  const ch = world.challenge;
  if (!ch) return null;
  const st = world.challengeState;
  if (ch.id === 'topple') {
    const crown = world.bodies.find((b) => b.tag === 'crown');
    return crown ? `Crown height ${Math.max(0, Math.round((WORLD.groundY - crown.y) / 10))} m` : 'Crown down!';
  }
  if (ch.id === 'stack') {
    return `Height ${st.best} m · hold ${st.holdTime.toFixed(1)} / 3.0 s`;
  }
  return `Best flight ${st.best} m / 40 m`;
}
