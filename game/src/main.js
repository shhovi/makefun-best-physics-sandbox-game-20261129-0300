// Gizmo Yard — a physics sandbox: build towers, bridges and carts, then
// knock them down. Entry point: wires the world, input, rendering and HUD,
// and stages the deterministic scenes the screenshots are taken from.

import { CHALLENGES, SCENES, TOOLS, WORLD } from './config.js';
import { explodeAt, stepWorld } from './physics.js';
import { challengeProgress, loadScene, spawnCart, spawnPart, startChallenge, updateChallenge, makeWorld } from './world.js';
import { attachInput, ghostFor, makeInputState } from './input.js';
import { blastParticles, burst, drawWorld, makeParticles, stepParticles } from './render.js';
import { isMuted, playBoom, playImpact, playPlace, playPop, playSuccess, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = makeWorld();
const input = makeInputState();
let particles = makeParticles();
let playing = true;
let shake = 0;
let hintTimer = 0;
let resultShown = false;

const el = (id) => document.getElementById(id);

function setHint(text) {
  el('hint').textContent = text;
  hintTimer = 4;
}

function setTool(toolId) {
  input.tool = toolId;
  input.ropeFirst = null;
  const tool = TOOLS.find((t) => t.id === toolId);
  if (tool) setHint(`${tool.label}: ${tool.hint}`);
  document.querySelectorAll('#tools button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === toolId);
  });
}

function buildToolbar() {
  const bar = el('tools');
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.dataset.tool = tool.id;
    btn.innerHTML = `<span class="tool-name">${tool.label}</span><span class="tool-key">${tool.key}</span>`;
    btn.title = tool.hint;
    btn.addEventListener('click', () => setTool(tool.id));
    bar.appendChild(btn);
  }
}

function buildMenus() {
  const sceneSelect = el('scene');
  for (const scene of SCENES) {
    const opt = document.createElement('option');
    opt.value = scene.id;
    opt.textContent = scene.name;
    sceneSelect.appendChild(opt);
  }
  sceneSelect.addEventListener('change', () => {
    world.challenge = null;
    loadScene(world, sceneSelect.value);
    resultShown = false;
    el('result').classList.add('hidden');
    setHint(`Scene: ${sceneSelect.selectedOptions[0].textContent} — build something!`);
  });
  const challengeSelect = el('challenge');
  const free = document.createElement('option');
  free.value = '';
  free.textContent = 'Free play';
  challengeSelect.appendChild(free);
  for (const ch of CHALLENGES) {
    const opt = document.createElement('option');
    opt.value = ch.id;
    opt.textContent = ch.name;
    challengeSelect.appendChild(opt);
  }
  challengeSelect.addEventListener('change', () => {
    const ch = CHALLENGES.find((c) => c.id === challengeSelect.value);
    resultShown = false;
    el('result').classList.add('hidden');
    if (ch) {
      startChallenge(world, ch);
      el('scene').value = ch.scene;
      setHint(`${ch.name}: ${ch.goal}`);
    } else {
      world.challenge = null;
      loadScene(world, el('scene').value);
    }
  });
  el('play-toggle').addEventListener('click', togglePlay);
  el('gravity').addEventListener('click', cycleGravity);
  el('clear').addEventListener('click', clearParts);
  el('mute').addEventListener('click', toggleMute);
  el('again').addEventListener('click', () => {
    el('result').classList.add('hidden');
    resultShown = false;
    if (world.challenge) startChallenge(world, world.challenge);
    else loadScene(world, world.sceneName);
  });
}

function togglePlay() {
  playing = !playing;
  el('play-toggle').textContent = playing ? '❚❚ Pause (build)' : '▶ Play';
  setHint(playing ? 'Physics running' : 'Build mode: physics paused — place parts, then press Play');
}

function cycleGravity() {
  const order = ['earth', 'moon', 'zero'];
  const next = order[(order.indexOf(world.gravityName) + 1) % order.length];
  world.gravityName = next;
  world.gravity = WORLD.gravity[next];
  el('gravity').textContent = `Gravity: ${next[0].toUpperCase()}${next.slice(1)}`;
  setHint(`Gravity: ${next}`);
}

function clearParts() {
  world.bodies = world.bodies.filter((b) => b.isStatic);
  world.constraints = [];
  world.mouseSpring = null;
  setHint('Yard cleared — statics stay, parts are gone');
}

function toggleMute() {
  setMuted(!isMuted());
  el('mute').textContent = isMuted() ? 'Sound: off' : 'Sound: on';
}

function detonate(x, y, power = 620) {
  explodeAt(world, x, y, power);
  blastParticles(particles, x, y);
  shake = Math.min(16, shake + 9);
  playBoom();
  // Chain: nearby barrels light their fuse.
  for (const b of world.bodies) {
    if (b.explosive && !b.fuse && Math.hypot(b.x - x, b.y - y) < 190) {
      b.fuse = 0.25 + Math.random() * 0.3;
    }
  }
}

const hooks = {
  onTool: setTool,
  onTogglePlay: togglePlay,
  onGravityCycle: cycleGravity,
  onClear: clearParts,
  onMute: toggleMute,
  onHint: setHint,
  onPlace(body) {
    playPlace();
    burst(particles, body.x, body.y, 'dust', 60);
  },
  onErase(body) {
    burst(particles, body.x, body.y, 'dust', 90);
  },
  onBomb(x, y) {
    detonate(x, y);
  },
};

const physicsHooks = {
  onImpact(a, b, contact, speed) {
    burst(particles, contact.px, contact.py, speed > 420 ? 'splinter' : 'dust', speed);
    playImpact(speed, a.kind === 'ball' || b.kind === 'ball' ? 'ball' : (a.kind === 'steel' || b.kind === 'steel' ? 'steel' : 'wood'));
    for (const body of [a, b]) {
      if (body.explosive && speed > 300 && !body.fuse) body.fuse = 0.18;
      if (body.kind === 'balloon' && speed > 520) {
        body.dead = true;
        burst(particles, body.x, body.y, 'spark', 160);
        playPop();
      }
      body.flash = Math.min(1, speed / 700);
    }
    if (speed > 500) shake = Math.min(10, shake + 3);
  },
};

function stepFuses(dt) {
  for (const b of [...world.bodies]) {
    if (b.fuse) {
      b.fuse -= dt;
      if (b.fuse <= 0) {
        b.dead = true;
        world.bodies = world.bodies.filter((x) => !x.dead);
        world.constraints = world.constraints.filter((c) => c.a !== b && c.b !== b);
        detonate(b.x, b.y, 680);
      }
    }
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 4);
  }
}

function updateHud() {
  const parts = world.bodies.filter((b) => !b.isStatic).length;
  el('parts').textContent = `Parts: ${parts}`;
  el('wind').textContent = `Wind: ${world.wind === 0 ? 'calm' : `${world.wind > 0 ? '→' : '←'} ${Math.abs(world.wind)}`}`;
  const goal = el('goal');
  if (world.challenge) {
    goal.textContent = `${world.challenge.name} — ${challengeProgress(world) || ''}`;
  } else {
    goal.textContent = 'Free play — pick a challenge for a goal';
  }
  if (world.result && !resultShown) {
    resultShown = true;
    playSuccess();
    el('result-title').textContent = world.result.title;
    el('result-stars').textContent = '★'.repeat(world.result.stars) + '☆'.repeat(3 - world.result.stars);
    el('result-detail').textContent = world.result.detail;
    el('result').classList.remove('hidden');
  }
}

// ---- deterministic screenshot scenes -------------------------------------
// ?shot=<name>&seed=1 stages a scene, steps it a fixed number of frames
// and freezes it, so screenshots are real renders of this code mid-action.

function seededRandom(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function stageShot(name) {
  Math.random = seededRandom(7);
  loadScene(world, 'castle');
  if (name === 'cover') {
    // Castle mid-collapse: a steel ball has just smashed the left wall,
    // the crown tips, the cart flies off the ramp, a barrel is lit.
    const ball = spawnPart(world, 'steel', 560, 330);
    ball.vx = 640; ball.vy = -60;
    const cart = spawnCart(world, 300, 400);
    cart.vx = 400; cart.vy = -280; cart.av = -0.25;
    for (const b of world.bodies) {
      if (b.explosive) b.fuse = 0.5;
      if (b.tag === 'cart' && b.id >= cart.id) { b.vx = 400; b.vy = -280; }
    }
    setTool('crate');
    input.pointer.x = 470; input.pointer.y = 250;
    stepFrames(40);
    burst(particles, 760, 380, 'splinter', 300);
    blastParticles(particles, 880, 600);
    shake = 4;
  } else if (name === 'build') {
    // Build mode: a half-built tower, plank bridge, ghost crate at cursor.
    loadScene(world, 'yard');
    el('scene').value = 'yard';
    const g = WORLD.groundY;
    for (let i = 0; i < 5; i++) spawnPart(world, 'crate', 640, g - 23 - i * 47);
    spawnPart(world, 'plank', 640, g - 243);
    spawnPart(world, 'ball', 585, g - 275);
    spawnPart(world, 'balloon', 760, g - 330);
    const crateTop = world.bodies[world.bodies.length - 3];
    spawnPart(world, 'crate', 760, g - 220);
    const lifted = world.bodies[world.bodies.length - 1];
    const balloon = world.bodies.find((b) => b.kind === 'balloon');
    world.constraints.push({ type: 'rope', a: balloon, b: lifted, ax: 0, ay: 20, bx: 0, by: -23, length: 90 });
    spawnPart(world, 'barrel', 420, g - 25);
    spawnPart(world, 'wheel', 300, g - 20);
    playing = false;
    el('play-toggle').textContent = '▶ Play';
    setTool('plank');
    input.pointer.x = 800; input.pointer.y = 240;
    input.ghostAngle = -0.35;
    setHint('Build mode: physics paused — place parts, then press Play');
    stepFrames(2);
  } else if (name === 'flight') {
    loadScene(world, 'ramp');
    el('scene').value = 'ramp';
    el('challenge').value = 'flight';
    const ch = CHALLENGES.find((c) => c.id === 'flight');
    world.challenge = ch;
    world.challengeState = { holdTime: 0, best: 0, startTime: 0, done: false };
    const cart = world.bodies.find((b) => b.kind === 'chassis');
    cart.x = 620; cart.y = 360; cart.vx = 520; cart.vy = -240; cart.av = 0.5;
    for (const b of world.bodies) {
      if (b.tag === 'cart' && b !== cart) {
        b.x = cart.x + (b.x < 200 ? -38 : 38); b.y = cart.y + 24;
        b.vx = 520; b.vy = -240; b.av = 6;
      }
    }
    setTool('drag');
    stepFrames(20);
  } else if (name === 'result') {
    // The tower is down, debris settled, result banner shows.
    const ch = CHALLENGES.find((c) => c.id === 'topple');
    el('challenge').value = 'topple';
    world.challenge = ch;
    world.challengeState = { holdTime: 0, best: 0, startTime: 0, done: false };
    const ball = spawnPart(world, 'steel', 520, 300);
    ball.vx = 700; ball.vy = 40;
    setTool('bomb');
    stepFrames(300);
    world.time = 18.4;
    updateChallenge(world, 0.016);
    if (!world.result) {
      const crown = world.bodies.find((b) => b.tag === 'crown');
      if (crown) { crown.y = WORLD.groundY - 24; crown.x = 1050; crown.angle = 0.7; }
      updateChallenge(world, 0.016);
    }
  }
  updateHud();
  drawWorld(ctx, world, particles, ghostFor(input), shake);
}

function stepFrames(frames) {
  for (let i = 0; i < frames; i++) {
    world.time += 1 / 60;
    stepWorld(world, 1 / 60, physicsHooks);
    stepFuses(1 / 60);
    particles = stepParticles(particles, 1 / 60);
    updateChallenge(world, 1 / 60);
  }
}

// ---- boot and loop ---------------------------------------------------------

buildToolbar();
buildMenus();
attachInput(canvas, world, input, hooks);
setTool('drag');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot);
} else {
  loadScene(world, 'castle');
  setHint('Drag parts to throw them — or pick Crate and start stacking');
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (playing) {
      accumulator += dt;
      while (accumulator >= 1 / 60) {
        world.time += 1 / 60;
        stepWorld(world, 1 / 60, physicsHooks);
        stepFuses(1 / 60);
        updateChallenge(world, 1 / 60);
        accumulator -= 1 / 60;
      }
    }
    particles = stepParticles(particles, dt);
    shake = Math.max(0, shake - dt * 26);
    if (hintTimer > 0) hintTimer -= dt;
    drawWorld(ctx, world, particles, ghostFor(input), shake);
    updateHud();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
