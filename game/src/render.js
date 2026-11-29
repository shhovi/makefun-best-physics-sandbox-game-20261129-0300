// Gizmo Yard rendering: sky, yard, parts with material texture, ropes,
// particles and impact flashes. Everything is drawn in code — no images.

import { WORLD } from './config.js';
import { anchorWorld, bodyCorners } from './physics.js';

export function makeParticles() {
  return [];
}

export function burst(particles, x, y, kind, strength) {
  const count = Math.min(26, 6 + Math.round(strength / 40));
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * (120 + strength * 0.4);
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.5 + Math.random() * 0.7,
      age: 0,
      kind,
      size: 2 + Math.random() * 4,
    });
  }
}

export function blastParticles(particles, x, y) {
  for (let i = 0; i < 46; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 520;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      life: 0.5 + Math.random() * 0.9,
      age: 0,
      kind: i % 3 === 0 ? 'smoke' : 'spark',
      size: 3 + Math.random() * 6,
    });
  }
}

export function stepParticles(particles, dt) {
  for (const p of particles) {
    p.age += dt;
    p.vy += (p.kind === 'smoke' ? -160 : 700) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
  }
  return particles.filter((p) => p.age < p.life);
}

function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.groundY);
  grad.addColorStop(0, '#7ec8f7');
  grad.addColorStop(0.65, '#bfe6fb');
  grad.addColorStop(1, '#e8f7e9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sun with a soft halo.
  const sunGrad = ctx.createRadialGradient(1130, 92, 8, 1130, 92, 90);
  sunGrad.addColorStop(0, 'rgba(255,236,160,0.95)');
  sunGrad.addColorStop(0.35, 'rgba(255,226,120,0.55)');
  sunGrad.addColorStop(1, 'rgba(255,226,120,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(1020, 0, 230, 200);
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath(); ctx.arc(1130, 92, 34, 0, Math.PI * 2); ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 300 + time * (6 + i * 2)) % (WORLD.width + 220)) - 110;
    const cy = 54 + (i % 3) * 34;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.arc(cx + 30, cy + 4, 20, 0, Math.PI * 2);
    ctx.arc(cx - 30, cy + 6, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far hills.
  ctx.fillStyle = '#a8d8a8';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundY);
  for (let x = 0; x <= WORLD.width; x += 40) {
    ctx.lineTo(x, WORLD.groundY - 46 - Math.sin(x * 0.008 + 1.2) * 30 - Math.sin(x * 0.02) * 10);
  }
  ctx.lineTo(WORLD.width, WORLD.groundY);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, world) {
  const g = WORLD.groundY;
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(0, g, WORLD.width, WORLD.height - g);
  ctx.fillStyle = '#6f4525';
  for (let x = 14; x < WORLD.width; x += 64) {
    ctx.beginPath(); ctx.arc(x, g + 30 + ((x * 7) % 22), 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#58b368';
  ctx.fillRect(0, g, WORLD.width, 12);
  ctx.fillStyle = '#3f9e52';
  for (let x = 6; x < WORLD.width; x += 26) {
    ctx.fillRect(x, g - 4 - ((x * 13) % 5), 3, 6);
  }
  if (world.sceneName === 'ramp') {
    // Distance markers every 10 m from the launch lip.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let m = 10; m <= 60; m += 10) {
      const x = 540 + m * 10;
      if (x > WORLD.width - 20) break;
      ctx.fillStyle = m === 40 ? '#e8452c' : '#ffffff';
      ctx.fillRect(x - 2, g - 16, 4, 16);
      ctx.fillText(`${m} m`, x, g - 22);
    }
  }
  if (world.challenge && world.challenge.id === 'stack') {
    const lineY = g - 300;
    ctx.strokeStyle = '#e8452c';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(0, lineY); ctx.lineTo(WORLD.width, lineY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e8452c';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STACK LINE — hold above it for 3 s', 16, lineY - 10);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrate(ctx, b) {
  const w = b.w, h = b.h;
  const crown = b.tag === 'crown';
  ctx.fillStyle = crown ? '#f2b234' : '#c98a4b';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = crown ? '#9a6a10' : '#8a5a2b';
  ctx.lineWidth = 3;
  ctx.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, -h / 2 + 3); ctx.lineTo(w / 2 - 3, h / 2 - 3);
  ctx.moveTo(w / 2 - 3, -h / 2 + 3); ctx.lineTo(-w / 2 + 3, h / 2 - 3);
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,72,30,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 6, -h / 6); ctx.lineTo(w / 2 - 6, -h / 6 + 2);
  ctx.moveTo(-w / 2 + 6, h / 5); ctx.lineTo(w / 2 - 6, h / 5 - 2);
  ctx.stroke();
  if (crown) {
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', 0, 5);
  }
}

function drawPlank(ctx, b) {
  ctx.fillStyle = b.isStatic ? '#a06a38' : '#d9a05b';
  ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 2;
  ctx.strokeRect(-b.w / 2 + 1, -b.h / 2 + 1, b.w - 2, b.h - 2);
  ctx.strokeStyle = 'rgba(120,72,30,0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-b.w / 2 + 8, -2); ctx.lineTo(b.w / 2 - 8, 1);
  ctx.moveTo(-b.w / 2 + 8, 3); ctx.lineTo(b.w / 2 - 8, 4);
  ctx.stroke();
  ctx.fillStyle = '#6f4525';
  for (const x of [-b.w / 2 + 10, b.w / 2 - 10]) {
    ctx.beginPath(); ctx.arc(x, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStone(ctx, b) {
  if (b.tag === 'ground' || b.tag === 'wall') return;
  ctx.fillStyle = '#9aa3ad';
  roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 5);
  ctx.fill();
  ctx.strokeStyle = '#6e777f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,98,106,0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-b.w / 4, -b.h / 2 + 6); ctx.lineTo(-b.w / 6, b.h / 2 - 8);
  ctx.moveTo(b.w / 5, -b.h / 2 + 8); ctx.lineTo(b.w / 3, 2);
  ctx.stroke();
}

function drawBarrel(ctx, b, time) {
  ctx.fillStyle = '#d23b2a';
  roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 6);
  ctx.fill();
  ctx.fillStyle = '#f7c948';
  ctx.fillRect(-b.w / 2, -6, b.w, 12);
  ctx.fillStyle = '#7a1d12';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BOOM', 0, 3);
  ctx.strokeStyle = '#7a1d12';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-b.w / 2, -b.h / 2 + 8); ctx.lineTo(b.w / 2, -b.h / 2 + 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-b.w / 2, b.h / 2 - 8); ctx.lineTo(b.w / 2, b.h / 2 - 8); ctx.stroke();
  if (b.fuse) {
    const spark = 2 + Math.sin(time * 40) * 1.4;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(0, -b.h / 2 - 4, spark + 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5b3a1e';
    ctx.beginPath(); ctx.moveTo(0, -b.h / 2); ctx.lineTo(3, -b.h / 2 - 6); ctx.stroke();
  }
}

function drawChassis(ctx, b) {
  ctx.fillStyle = '#3e7cb1';
  roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 7);
  ctx.fill();
  ctx.fillStyle = '#2c5f88';
  ctx.fillRect(-b.w / 2 + 6, -b.h / 2 + 5, b.w - 12, 6);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(b.w / 2 - 8, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GIZMO-1', 0, 4);
}

function drawCircle(ctx, b) {
  const r = b.r;
  if (b.kind === 'ball') {
    ctx.fillStyle = '#e8452c';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r - 4, 0.4, 2.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r - 4, 3.4, 5.2); ctx.stroke();
  } else if (b.kind === 'steel') {
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 2, 0, 0, r);
    grad.addColorStop(0, '#e8edf2');
    grad.addColorStop(0.55, '#9aa3ad');
    grad.addColorStop(1, '#5d666f');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#454d55';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (b.kind === 'wheel') {
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c7ccd1';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6e777f';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8452c';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else if (b.kind === 'balloon') {
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 2, 0, 0, r);
    grad.addColorStop(0, '#ff9db1');
    grad.addColorStop(0.6, '#f25c84');
    grad.addColorStop(1, '#c73e63');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c73e63';
    ctx.beginPath();
    ctx.moveTo(-4, r - 2); ctx.lineTo(4, r - 2); ctx.lineTo(0, r + 6);
    ctx.closePath(); ctx.fill();
  }
}

function drawBody(ctx, b, time) {
  // Soft shadow on the ground, tighter and darker when the part is low.
  const heightAbove = Math.max(0, WORLD.groundY - b.y);
  const shadowW = (b.shape === 'circle' ? b.r * 2 : b.w) * (1 + heightAbove / 900);
  ctx.fillStyle = `rgba(40,60,40,${Math.max(0.08, 0.3 - heightAbove / 1600)})`;
  ctx.beginPath();
  ctx.ellipse(b.x + heightAbove * 0.08, WORLD.groundY + 8, shadowW / 2, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion streak for fast parts.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 380 && !b.isStatic) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.shape === 'circle') drawCircle(ctx, b);
  else if (b.kind === 'crate') drawCrate(ctx, b);
  else if (b.kind === 'plank') drawPlank(ctx, b);
  else if (b.kind === 'barrel') drawBarrel(ctx, b, time);
  else if (b.kind === 'chassis') drawChassis(ctx, b);
  else drawStone(ctx, b);
  if (b.flash > 0) {
    ctx.fillStyle = `rgba(255,210,90,${b.flash * 0.55})`;
    if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
  }
  ctx.restore();
}

function drawConstraints(ctx, world) {
  for (const con of world.constraints) {
    const pa = anchorWorld(con.a, con.ax, con.ay);
    const pb = anchorWorld(con.b, con.bx, con.by);
    if (con.type === 'pin') {
      ctx.strokeStyle = 'rgba(60,60,60,0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      ctx.fillStyle = '#454d55';
      ctx.beginPath(); ctx.arc(pb.x, pb.y, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      const sag = Math.max(0, con.length - dist) * 0.45;
      ctx.strokeStyle = '#7a5a33';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag, pb.x, pb.y);
      ctx.stroke();
      ctx.fillStyle = '#5b3a1e';
      ctx.beginPath(); ctx.arc(pa.x, pa.y, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(pb.x, pb.y, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(ghost.angle || 0);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  if (ghost.r) { ctx.beginPath(); ctx.arc(0, 0, ghost.r, 0, Math.PI * 2); ctx.stroke(); }
  else ctx.strokeRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const fade = 1 - p.age / p.life;
    if (p.kind === 'spark') ctx.fillStyle = `rgba(255,${170 + Math.round(fade * 60)},60,${fade})`;
    else if (p.kind === 'smoke') ctx.fillStyle = `rgba(110,110,110,${fade * 0.5})`;
    else if (p.kind === 'splinter') ctx.fillStyle = `rgba(160,106,56,${fade})`;
    else ctx.fillStyle = `rgba(210,190,160,${fade * 0.8})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1 + p.age * 2.4 : 1), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawWorld(ctx, world, particles, ghost, shake) {
  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  drawSky(ctx, world.time);
  drawGround(ctx, world);
  drawConstraints(ctx, world);
  for (const b of world.bodies) {
    if (b.tag === 'ground' || b.tag === 'wall') continue;
    drawBody(ctx, b, world.time);
  }
  if (world.mouseSpring) {
    const b = world.mouseSpring.body;
    const p = anchorWorld(b, world.mouseSpring.lx, world.mouseSpring.ly);
    ctx.strokeStyle = 'rgba(232,69,44,0.85)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(world.mouseSpring.x, world.mouseSpring.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  drawGhost(ctx, ghost);
  drawParticles(ctx, particles);
  ctx.restore();
}

export { bodyCorners };
