// Gizmo Yard entry point: wires the world, renderer, input, and audio,
// runs the fixed-step loop, and scores the three yard challenges.

import { WORLD } from './config.js';
import { stepWorld, bodyTop } from './physics.js';
import { createWorld, presetTower, presetBridge, presetCart, applyShot } from './world.js';
import { drawWorld } from './render.js';
import { bindInput } from './input.js';
import { playThud, playBoom, playPop } from './audio.js';

const canvas = document.getElementById('yard');
const ctx = canvas.getContext('2d');

const ui = {
  playBtn: document.getElementById('playBtn'),
  gravityBtn: document.getElementById('gravityBtn'),
  resetBtn: document.getElementById('resetBtn'),
  modeLabel: document.getElementById('modeLabel'),
  scoreLabel: document.getElementById('scoreLabel'),
  messageLabel: document.getElementById('messageLabel'),
  presetBtns: [...document.querySelectorAll('[data-preset]')],
  onPreset: (name) => {
    if (name === 'tower') presetTower(world);
    else if (name === 'bridge') presetBridge(world);
    else if (name === 'cart') presetCart(world);
    world.playing = true;
    world.ghost = null;
    input.refreshButtons();
  },
};

const world = createWorld();
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1');

if (shot) {
  applyShot(world, shot, Number.isFinite(seed) ? seed : 1);
} else {
  presetTower(world);
}

const input = bindInput(canvas, world, ui);
if (shot === 'build') input.refreshButtons();

// Simple, readable scoring: fallen tower parts, stack height, cart distance.
function scoreChallenges() {
  if (world.challenge === 'topple') {
    let fallen = 0;
    for (const id of world.towerIds) {
      const b = world.bodies.find((x) => x.id === id);
      if (!b) { fallen++; continue; }
      const tilt = Math.abs(Math.sin(b.angle));
      const moved = Math.hypot(b.x - b.homeX, b.y - b.homeY);
      if (tilt > 0.45 || moved > 40) fallen++;
    }
    world.score = fallen * 96;
    if (world.towerIds.length > 0 && fallen >= world.towerIds.length) {
      world.message = `Challenge complete! Tower toppled — ${Math.round(world.score)} pts.`;
    }
  } else if (world.challenge === 'stack') {
    let highest = WORLD.groundY;
    for (const b of world.bodies) {
      if (b.isStatic) continue;
      highest = Math.min(highest, bodyTop(b));
    }
    const heightPx = Math.max(0, WORLD.groundY - highest);
    world.score = Math.round(heightPx * 1.4);
    if (highest <= WORLD.stackLineY) world.message = 'Past the stack line — great building!';
  } else if (world.challenge === 'flight') {
    const cart = world.bodies.find((b) => b.id === world.cartId);
    if (cart) {
      const dist = Math.max(0, cart.x - 600);
      world.score = Math.round(dist * 1.8 + Math.max(0, 420 - cart.y));
      if (dist > 180) world.message = `Cart flight ${Math.round(dist)} px — nice launch!`;
    }
  }
  world.best = Math.max(world.best, world.score);
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'hit' && e.impulse > 60) {
      playThud(Math.min(1, e.impulse / 900));
    }
  }
  // Blast flashes appear in world.effects; sound follows the newest flash.
  const fresh = world.effects.some((fx) => fx.t < 0.05);
  if (fresh && handleEvents.lastBoom !== world.effects.length) {
    playBoom();
    handleEvents.lastBoom = world.effects.length;
  }
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  const frameDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (world.playing) {
    if (!world.hold) {
      accumulator += frameDt;
      const events = [];
      const fixed = 1 / 60;
      while (accumulator >= fixed) {
        stepWorld(world, fixed, events);
        world.time += fixed;
        accumulator -= fixed;
      }
      handleEvents(events);
    }
    scoreChallenges();
  }
  // Balloons that drift to the ceiling pop softly and are removed.
  for (const b of [...world.bodies]) {
    if (b.kind === 'balloon' && b.y <= 34 && world.gravity > 0) {
      b.dead = true;
      world.bodies = world.bodies.filter((x) => x !== b);
      if (world.playing) playPop();
    }
  }
  drawWorld(ctx, world);
  ui.scoreLabel.textContent = `Score ${Math.round(world.score)}  •  Best ${Math.round(world.best)}`;
  ui.messageLabel.textContent = world.message;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
