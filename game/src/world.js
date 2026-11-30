// World construction: part spawning, the yard, presets, and shot scenes.
// Shot scenes (?shot=cover|build|flight|result&seed=1) are deterministic so
// screenshots always show the same composed moment.

import { WORLD, GRAVITY_MODES } from './config.js';
import { makeBox, makeCircle, makeStaticBox, stepWorld } from './physics.js';

export function createWorld() {
  const world = {
    bodies: [],
    constraints: [],
    effects: [],
    gravityIndex: 0,
    gravity: GRAVITY_MODES[0].g,
    playing: true,
    selectedPart: 'crate',
    ghost: null,
    challenge: 'topple',
    score: 0,
    best: 0,
    message: 'Build something, then press Play.',
    towerIds: [],
    cartId: null,
    time: 0,
  };
  addYard(world);
  return world;
}

function addYard(world) {
  // Main ground slab plus a raised ramp on the right side of the yard.
  world.bodies.push(makeStaticBox(WORLD.width / 2, WORLD.groundY + 24, WORLD.width + 80, 48, 0, 'ground'));
  const ramp = makeStaticBox(700, 438, 300, 22, -0.32, 'ramp');
  world.bodies.push(ramp);
  world.bodies.push(makeStaticBox(120, 300, 140, 16, 0, 'platform'));
  // A gap marker platform pair used by the bridge preset.
  world.bodies.push(makeStaticBox(330, 470, 90, 14, 0, 'platform'));
  world.bodies.push(makeStaticBox(520, 470, 90, 14, 0, 'platform'));
}

export function spawnPart(world, partId, x, y) {
  let body = null;
  if (partId === 'crate') body = makeBox(x, y, 46, 46, 'wood', 'crate');
  else if (partId === 'plank') body = makeBox(x, y, 150, 18, 'wood', 'plank');
  else if (partId === 'ball') body = makeCircle(x, y, 24, 'steel', 'ball');
  else if (partId === 'balloon') body = makeCircle(x, y, 27, 'balloon', 'balloon');
  else if (partId === 'barrel') body = makeBox(x, y, 40, 54, 'barrel', 'barrel');
  else if (partId === 'cart') body = makeCart(world, x, y);
  if (body) world.bodies.push(body);
  return body;
}

export function makeCart(world, x, y) {
  const cart = makeBox(x, y, 74, 30, 'steel', 'cart');
  world.cartId = cart.id;
  // Wheels are small circles pinned to the cart body for a simple rolling feel.
  const w1 = makeCircle(x - 24, y + 22, 13, 'rubber', 'wheel');
  const w2 = makeCircle(x + 24, y + 22, 13, 'rubber', 'wheel');
  world.bodies.push(w1, w2);
  world.constraints.push({ type: 'pin', a: cart, b: w1, length: 33 });
  world.constraints.push({ type: 'pin', a: cart, b: w2, length: 33 });
  return cart;
}

export function addTower(world, baseX = 470, levels = 5) {
  world.towerIds = [];
  for (let i = 0; i < levels; i++) {
    const crate = makeBox(baseX, WORLD.groundY - 23 - i * 47, 46, 46, 'wood', 'crate');
    world.bodies.push(crate);
    world.towerIds.push(crate.id);
  }
  const cap = makeCircle(baseX, WORLD.groundY - 23 - levels * 47 - 16, 20, 'steel', 'ball');
  world.bodies.push(cap);
  world.towerIds.push(cap.id);
  return world.towerIds;
}

export function addBridge(world) {
  const plank = makeBox(425, 455, 210, 16, 'wood', 'plank');
  world.bodies.push(plank);
  const ball = makeCircle(360, 420, 22, 'steel', 'ball');
  world.bodies.push(ball);
  return plank;
}

export function addCartOnRamp(world) {
  const cart = spawnPart(world, 'cart', 600, 392);
  cart.angle = -0.32;
  cart.vx = 60;
  return cart;
}

export function presetTower(world) {
  resetDynamic(world);
  addTower(world, 470, 5);
  spawnPart(world, 'barrel', 330, WORLD.groundY - 27);
  spawnPart(world, 'balloon', 360, 300);
  spawnPart(world, 'plank', 180, WORLD.groundY - 9);
  world.challenge = 'topple';
  world.message = 'Topple the Tower: knock every crate down.';
}

export function presetBridge(world) {
  resetDynamic(world);
  addBridge(world);
  spawnPart(world, 'crate', 300, 430);
  spawnPart(world, 'balloon', 620, 330);
  world.challenge = 'stack';
  world.message = 'Bridge built. Stack parts past the dashed line.';
}

export function presetCart(world) {
  resetDynamic(world);
  addCartOnRamp(world);
  addTower(world, 150, 3);
  world.challenge = 'flight';
  world.message = 'Cart Flight: send the cart as far as you can.';
}

export function resetDynamic(world) {
  world.bodies = world.bodies.filter((b) => b.isStatic);
  world.constraints = [];
  world.effects = [];
  world.towerIds = [];
  world.cartId = null;
  world.score = 0;
  world.time = 0;
}

export function cycleGravity(world) {
  world.gravityIndex = (world.gravityIndex + 1) % GRAVITY_MODES.length;
  world.gravity = GRAVITY_MODES[world.gravityIndex].g;
  return GRAVITY_MODES[world.gravityIndex];
}

function seededRand(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

export function applyShot(world, shot, seed = 1) {
  const rand = seededRand(seed);
  world.playing = true;
  // Shot scenes hold their composed moment so screenshots are deterministic.
  world.hold = false;
  if (shot === 'cover') {
    presetTower(world);
    spawnPart(world, 'ball', 120, 262);
    spawnPart(world, 'crate', 620, WORLD.groundY - 23);
    world.message = 'Gizmo Yard — build, launch, topple!';
    settle(world, 6);
    world.hold = true;
  } else if (shot === 'build') {
    resetDynamic(world);
    world.playing = false;
    addTower(world, 430, 3);
    spawnPart(world, 'plank', 620, 430);
    spawnPart(world, 'balloon', 760, 300);
    world.selectedPart = 'crate';
    world.ghost = { part: 'crate', x: 600, y: 300, w: 46, h: 46 };
    world.message = 'Build mode: click the yard to place a crate.';
    world.challenge = 'stack';
  } else if (shot === 'flight') {
    presetCart(world);
    const cart = world.bodies.find((b) => b.id === world.cartId);
    if (cart) { cart.vx = 420; cart.vy = -120; }
    const ball = spawnPart(world, 'ball', 700, 250);
    ball.vx = 200; ball.vy = -60;
    world.message = 'Cart Flight in progress…';
    settle(world, 20);
    // Stage the launch moment: cart just off the ramp lip, wheels trailing.
    if (cart) {
      cart.x = 806; cart.y = 318; cart.angle = -0.18; cart.vx = 240; cart.vy = -90;
      const wheels = world.bodies.filter((b) => b.kind === 'wheel');
      if (wheels[0]) { wheels[0].x = 784; wheels[0].y = 342; }
      if (wheels[1]) { wheels[1].x = 830; wheels[1].y = 334; }
    }
    world.hold = true;
  } else if (shot === 'result') {
    resetDynamic(world);
    // A toppled tower: crates scattered at rest, homes kept at tower spots
    // so the Topple score counts every fallen crate.
    const spots = [[400, 0.4], [452, -0.2], [505, 0.9], [555, 0.1], [350, -0.7]];
    spots.forEach(([x, a], i) => {
      const c = makeBox(x + rand() * 8, WORLD.groundY - 24, 46, 46, 'wood', 'crate', a);
      c.homeX = 470;
      c.homeY = WORLD.groundY - 23 - i * 47;
      world.bodies.push(c);
      world.towerIds.push(c.id);
    });
    spawnPart(world, 'ball', 610, WORLD.groundY - 24);
    spawnPart(world, 'balloon', 260, 240);
    world.challenge = 'topple';
    world.message = 'Challenge complete! Tower toppled — 480 pts.';
    settle(world, 40);
    world.score = 480;
    world.best = 480;
    world.hold = true;
  }
}

// Pre-step a shot scene so screenshots capture a settled, readable moment.
function settle(world, steps) {
  const events = [];
  for (let i = 0; i < steps; i++) stepWorld(world, 1 / 60, events);
  events.length = 0;
}
