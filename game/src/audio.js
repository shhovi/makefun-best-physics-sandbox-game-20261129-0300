// Gizmo Yard sound: tiny WebAudio synth — thuds pitched by impact speed,
// pops, booms and a success chime. No audio files, no network.

let ctx = null;
let muted = false;
let lastThud = 0;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, gain, lowpass) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

export function playImpact(speed, kind) {
  const now = performance.now();
  if (now - lastThud < 45) return;
  lastThud = now;
  const strength = Math.min(1, speed / 900);
  if (kind === 'ball' || kind === 'balloon') {
    tone(240 + strength * 160, 0.09, 'sine', 0.10 + strength * 0.14, 130);
  } else if (kind === 'steel') {
    tone(620, 0.14, 'triangle', 0.08 + strength * 0.12, 300);
    noiseBurst(0.05, 0.05 * strength, 4000);
  } else {
    noiseBurst(0.09, 0.06 + strength * 0.2, 700 + strength * 500);
    tone(85, 0.1, 'sine', 0.05 + strength * 0.12, 50);
  }
}

export function playPop() {
  tone(520, 0.08, 'square', 0.10, 90);
  noiseBurst(0.06, 0.10, 3000);
}

export function playBoom() {
  noiseBurst(0.55, 0.5, 420);
  tone(60, 0.5, 'sine', 0.4, 32);
}

export function playPlace() {
  tone(330, 0.06, 'triangle', 0.08, 220);
}

export function playSuccess() {
  tone(523, 0.14, 'triangle', 0.14);
  setTimeout(() => tone(659, 0.14, 'triangle', 0.14), 110);
  setTimeout(() => tone(784, 0.22, 'triangle', 0.16), 220);
}
