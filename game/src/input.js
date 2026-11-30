// Mouse and keyboard input for Gizmo Yard.
// Build mode: pick a part in the toolbar, click the yard to place it.
// Play mode: drag a part to throw it. Keys: Space play/pause, 1-6 parts,
// G cycles gravity, R resets to the tower preset.

import { PARTS } from './config.js';
import { spawnPart, cycleGravity, presetTower } from './world.js';
import { playPlace, unlockAudio } from './audio.js';

export function bindInput(canvas, world, ui) {
  let drag = null;

  const toWorld = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const refreshButtons = () => {
    document.querySelectorAll('[data-part]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.part === world.selectedPart);
    });
    ui.playBtn.textContent = world.playing ? 'Pause' : 'Play';
    ui.modeLabel.textContent = world.playing ? 'Play mode — drag parts to throw' : 'Build mode — click to place';
  };

  document.querySelectorAll('[data-part]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudio();
      world.selectedPart = btn.dataset.part;
      refreshButtons();
    });
  });

  ui.playBtn.addEventListener('click', () => {
    unlockAudio();
    world.playing = !world.playing;
    if (world.playing) world.ghost = null;
    refreshButtons();
  });

  ui.gravityBtn.addEventListener('click', () => {
    const mode = cycleGravity(world);
    ui.gravityBtn.textContent = `Gravity: ${mode.label}`;
    world.message = `Gravity set to ${mode.label}.`;
  });

  ui.resetBtn.addEventListener('click', () => {
    presetTower(world);
    world.playing = true;
    world.ghost = null;
    refreshButtons();
  });

  ui.presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => ui.onPreset(btn.dataset.preset));
  });

  canvas.addEventListener('pointerdown', (event) => {
    unlockAudio();
    const p = toWorld(event);
    if (!world.playing) {
      const body = spawnPart(world, world.selectedPart, clampX(p.x), clampY(p.y));
      if (body) playPlace();
      world.ghost = null;
      return;
    }
    const hit = pickBody(world, p.x, p.y);
    if (hit) drag = { body: hit, lastX: p.x, lastY: p.y, vx: 0, vy: 0, t: performance.now() };
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = toWorld(event);
    if (!world.playing) {
      world.ghost = ghostFor(world.selectedPart, clampX(p.x), clampY(p.y));
      return;
    }
    if (!drag) return;
    const now = performance.now();
    const dt = Math.max(8, now - drag.t) / 1000;
    drag.vx = (p.x - drag.lastX) / dt;
    drag.vy = (p.y - drag.lastY) / dt;
    drag.body.x = p.x;
    drag.body.y = p.y;
    drag.body.vx = drag.vx * 0.4;
    drag.body.vy = drag.vy * 0.4;
    drag.lastX = p.x; drag.lastY = p.y; drag.t = now;
  });

  const endDrag = () => {
    if (!drag) return;
    drag.body.vx = Math.max(-900, Math.min(900, drag.vx));
    drag.body.vy = Math.max(-900, Math.min(900, drag.vy));
    drag = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointerleave', endDrag);

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      world.playing = !world.playing;
      if (world.playing) world.ghost = null;
      refreshButtons();
    } else if (event.key >= '1' && event.key <= '6') {
      const part = PARTS[Number(event.key) - 1];
      if (part) { world.selectedPart = part.id; refreshButtons(); }
    } else if (event.key.toLowerCase() === 'g') {
      const mode = cycleGravity(world);
      ui.gravityBtn.textContent = `Gravity: ${mode.label}`;
    } else if (event.key.toLowerCase() === 'r') {
      presetTower(world);
      world.playing = true;
      world.ghost = null;
      refreshButtons();
    }
  });

  refreshButtons();
  return { refreshButtons };
}

function clampX(x) { return Math.max(40, Math.min(920, x)); }
function clampY(y) { return Math.max(50, Math.min(470, y)); }

function ghostFor(part, x, y) {
  const sizes = { crate: [46, 46], plank: [150, 18], ball: [48, 48], balloon: [54, 54], barrel: [40, 54], cart: [74, 30] };
  const [w, h] = sizes[part] || [46, 46];
  return { part, x, y, w, h };
}

// Nearest dynamic body within grab range of the pointer.
function pickBody(world, x, y) {
  let best = null;
  let bestDist = 90;
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestDist) { best = b; bestDist = d; }
  }
  return best;
}
