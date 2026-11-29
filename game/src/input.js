// Gizmo Yard input: mouse tools (drag, spawn, rope, bomb, erase),
// keyboard shortcuts, cart driving and gravity/wind controls.

import { TOOLS, WORLD } from './config.js';
import { makeConstraint, topmostBodyAt } from './physics.js';
import { spawnPart } from './world.js';

export function makeInputState() {
  return {
    tool: 'drag',
    pointer: { x: 640, y: 360, down: false },
    ghostAngle: 0,
    ropeFirst: null,
    keys: new Set(),
  };
}

const GHOST_SIZES = {
  crate: { w: 46, h: 46 },
  plank: { w: 150, h: 18 },
  ball: { r: 21 },
  steel: { r: 26 },
  wheel: { r: 20 },
  cart: { w: 108, h: 44 },
  barrel: { w: 36, h: 50 },
  balloon: { r: 24 },
};

export function ghostFor(input) {
  const tool = TOOLS.find((t) => t.id === input.tool);
  if (!tool || !tool.spawn) return null;
  return { x: input.pointer.x, y: input.pointer.y, angle: input.ghostAngle, ...GHOST_SIZES[tool.spawn] };
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD.width,
    y: ((event.clientY - rect.top) / rect.height) * WORLD.height,
  };
}

export function attachInput(canvas, world, input, hooks) {
  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(canvas, event);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    if (world.mouseSpring) {
      world.mouseSpring.x = p.x;
      world.mouseSpring.y = p.y;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(canvas, event);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.down = true;
    canvas.setPointerCapture(event.pointerId);
    if (event.button === 2) {
      eraseAt(world, p.x, p.y, hooks);
      return;
    }
    const tool = TOOLS.find((t) => t.id === input.tool);
    if (!tool) return;
    if (tool.spawn) {
      if (world.bodies.length < WORLD.maxBodies) {
        const body = spawnPart(world, tool.spawn, p.x, p.y, input.ghostAngle);
        hooks.onPlace(body);
        if (input.tool === 'drag') return;
        // Keep placing while held: drag tool takes over after one spawn
        // only when the player picks it; spawn tools stay active.
      }
      return;
    }
    if (tool.id === 'drag') {
      const body = topmostBodyAt(world.bodies, p.x, p.y);
      if (body && !body.isStatic) {
        const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
        const dx = p.x - body.x, dy = p.y - body.y;
        world.mouseSpring = {
          body,
          lx: dx * c - dy * s,
          ly: dx * s + dy * c,
          x: p.x, y: p.y,
        };
      }
    } else if (tool.id === 'rope') {
      const body = topmostBodyAt(world.bodies, p.x, p.y);
      if (!body) { input.ropeFirst = null; return; }
      if (!input.ropeFirst) {
        input.ropeFirst = body;
        hooks.onHint('Rope: now click the second part');
      } else if (input.ropeFirst !== body) {
        const a = input.ropeFirst;
        world.constraints.push(makeConstraint('rope', a, body, p.x - a.x > 0 ? 8 : -8, 0, 0, -4));
        input.ropeFirst = null;
        hooks.onPlace(body);
      }
    } else if (tool.id === 'bomb') {
      hooks.onBomb(p.x, p.y);
    } else if (tool.id === 'erase') {
      eraseAt(world, p.x, p.y, hooks);
    }
  });

  const release = () => {
    input.pointer.down = false;
    world.mouseSpring = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.ghostAngle += (event.deltaY > 0 ? 1 : -1) * (Math.PI / 24);
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    input.keys.add(key);
    const tool = TOOLS.find((t) => t.key.toLowerCase() === key);
    if (tool) hooks.onTool(tool.id);
    if (key === 'r') input.ghostAngle += Math.PI / 12;
    if (key === ' ') { event.preventDefault(); hooks.onTogglePlay(); }
    if (key === 'g') hooks.onGravityCycle();
    if (key === 'c') hooks.onClear();
    if (key === 'm') hooks.onMute();
    if (key === 'e') hooks.onBomb(input.pointer.x, input.pointer.y);
    world.drive = (input.keys.has('d') || input.keys.has('arrowright') ? 1 : 0)
      - (input.keys.has('a') || input.keys.has('arrowleft') ? 1 : 0);
    if (key === 'arrowup') world.wind = Math.min(220, world.wind + 40);
    if (key === 'arrowdown') world.wind = Math.max(-220, world.wind - 40);
  });

  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
    world.drive = (input.keys.has('d') || input.keys.has('arrowright') ? 1 : 0)
      - (input.keys.has('a') || input.keys.has('arrowleft') ? 1 : 0);
  });
}

function eraseAt(world, x, y, hooks) {
  const body = topmostBodyAt(world.bodies, x, y);
  if (!body || body.isStatic) return;
  body.dead = true;
  world.bodies = world.bodies.filter((b) => !b.dead);
  world.constraints = world.constraints.filter((c) => c.a !== body && c.b !== body);
  hooks.onErase(body);
}
