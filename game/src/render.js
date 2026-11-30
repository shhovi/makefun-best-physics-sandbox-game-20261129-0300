// Canvas rendering for Gizmo Yard: sky, yard, parts, ropes, and effects.
// The HTML toolbar and score readouts live in the page; the canvas draws the
// playfield plus an in-world challenge line and blast flashes.

import { MATERIALS, WORLD } from './config.js';
import { boxCorners } from './physics.js';

// Draw one full frame: backdrop, statics, dynamic parts, then HUD.
export function drawWorld(ctx, world) {
  drawBackdrop(ctx);
  drawStackLine(ctx);
  for (const b of world.bodies) if (b.isStatic) drawStatic(ctx, b);
  drawConstraints(ctx, world);
  for (const b of world.bodies) if (!b.isStatic) drawBody(ctx, b);
  if (world.ghost && !world.playing) drawGhost(ctx, world.ghost);
  drawEffects(ctx, world);
  drawHud(ctx, world);
}

function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  sky.addColorStop(0, '#bfe3f2');
  sky.addColorStop(0.62, '#e8f3e2');
  sky.addColorStop(1, '#d9e8c8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sun and soft clouds.
  ctx.fillStyle = '#ffd970';
  ctx.beginPath(); ctx.arc(856, 64, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [x, y, r] of [[140, 66, 26], [176, 58, 20], [520, 48, 22], [552, 56, 16]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Distant fence and grass band.
  ctx.fillStyle = '#9db98a';
  ctx.fillRect(0, WORLD.groundY - 54, WORLD.width, 54);
  ctx.strokeStyle = 'rgba(90,110,70,0.5)';
  ctx.lineWidth = 3;
  for (let x = 20; x < WORLD.width; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, WORLD.groundY - 54); ctx.lineTo(x, WORLD.groundY - 18); ctx.stroke();
  }
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);
  ctx.fillStyle = '#8f6f45';
  ctx.fillRect(0, WORLD.groundY, WORLD.width, 8);
}

function drawStackLine(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(214,90,90,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(16, WORLD.stackLineY);
  ctx.lineTo(WORLD.width - 16, WORLD.stackLineY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(160,50,50,0.9)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('STACK LINE', 20, WORLD.stackLineY - 8);
  ctx.restore();
}

function drawStatic(ctx, b) {
  const pts = boxCorners(b);
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  if (b.kind === 'ground') { ctx.fillStyle = '#6e5133'; }
  else if (b.kind === 'ramp') { ctx.fillStyle = '#5d7186'; }
  else { ctx.fillStyle = '#a08b62'; }
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,20,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawBody(ctx, b) {
  const mat = MATERIALS[b.material] || MATERIALS.wood;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.type === 'circle') {
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fillStyle = mat.fill; ctx.fill();
    ctx.strokeStyle = mat.edge; ctx.lineWidth = 3; ctx.stroke();
    if (b.kind === 'balloon') {
      ctx.beginPath(); ctx.moveTo(0, b.r); ctx.lineTo(-5, b.r + 9); ctx.lineTo(5, b.r + 9); ctx.closePath();
      ctx.fillStyle = mat.edge; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(-b.r * 0.35, -b.r * 0.35, b.r * 0.28, b.r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
    } else if (b.kind === 'wheel') {
      ctx.strokeStyle = '#33404f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-b.r + 3, 0); ctx.lineTo(b.r - 3, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -b.r + 3); ctx.lineTo(0, b.r - 3); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.arc(-b.r * 0.3, -b.r * 0.3, b.r * 0.22, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.fillStyle = mat.fill;
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 3;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    if (b.kind === 'crate') {
      ctx.strokeStyle = 'rgba(90,55,20,0.65)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, -b.h / 2); ctx.lineTo(b.w / 2, b.h / 2);
      ctx.moveTo(b.w / 2, -b.h / 2); ctx.lineTo(-b.w / 2, b.h / 2);
      ctx.stroke();
    } else if (b.kind === 'plank') {
      ctx.strokeStyle = 'rgba(90,55,20,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-b.w / 2 + 6, 0); ctx.lineTo(b.w / 2 - 6, 0); ctx.stroke();
    } else if (b.kind === 'barrel') {
      ctx.fillStyle = '#fff3c4';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, 7);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-b.w / 2, -6, b.w, 4);
      ctx.fillRect(-b.w / 2, 8, b.w, 4);
    } else if (b.kind === 'cart') {
      ctx.fillStyle = '#e8b34b';
      ctx.fillRect(-b.w / 2 + 4, -b.h / 2 + 4, b.w - 8, 8);
      ctx.fillStyle = '#33404f';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CART', 0, 8);
    }
  }
  ctx.restore();
}

function drawConstraints(ctx, world) {
  ctx.strokeStyle = 'rgba(70,55,35,0.8)';
  ctx.lineWidth = 2;
  for (const c of world.constraints) {
    if (!c.a || !c.b) continue;
    ctx.beginPath();
    ctx.moveTo(c.a.x, c.a.y);
    ctx.lineTo(c.b.x, c.b.y);
    ctx.stroke();
  }
}

function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#1d6fb8';
  ctx.fillStyle = 'rgba(80,160,230,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 5]);
  ctx.fillRect(ghost.x - ghost.w / 2, ghost.y - ghost.h / 2, ghost.w, ghost.h);
  ctx.strokeRect(ghost.x - ghost.w / 2, ghost.y - ghost.h / 2, ghost.w, ghost.h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#14507f';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PLACE HERE', ghost.x, ghost.y - ghost.h / 2 - 10);
  ctx.restore();
}

function drawEffects(ctx, world) {
  for (const fx of world.effects) {
    const p = fx.t / 0.7;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = '#ff9d3c';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(fx.x, fx.y, 20 + p * fx.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,70,0.5)';
    ctx.beginPath(); ctx.arc(fx.x, fx.y, 14 + p * 60, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawHud(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,32,44,0.78)';
  ctx.fillRect(12, 12, 330, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Gizmo Yard', 24, 36);
  ctx.font = '13px system-ui, sans-serif';
  const label = world.challenge === 'topple' ? 'Topple the Tower' : world.challenge === 'stack' ? 'Stack to the Line' : 'Cart Flight';
  ctx.fillText(`${label}  •  Score ${Math.round(world.score)}`, 24, 58);
  ctx.restore();
}
