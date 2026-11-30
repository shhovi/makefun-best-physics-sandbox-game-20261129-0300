// Synthesized WebAudio effects — no audio files are loaded.
// A short filtered noise burst makes thuds and booms; a quick pitch drop
// makes the balloon pop.

let ctx = null;
let lastThudAt = 0;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBurst(duration, filterFreq, gainValue, type = 'lowpass') {
  const ac = ensureContext();
  if (!ac) return;
  const now = ac.currentTime;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(now);
}

export function playThud(strength = 0.5) {
  const now = performance.now();
  if (now - lastThudAt < 70) return;
  lastThudAt = now;
  noiseBurst(0.12, 240 + strength * 300, Math.min(0.5, 0.12 + strength * 0.35));
}

export function playPop() {
  const ac = ensureContext();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(720, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
  gain.gain.setValueAtTime(0.32, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain).connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.11);
  noiseBurst(0.06, 2600, 0.14, 'highpass');
}

export function playBoom() {
  noiseBurst(0.55, 130, 0.65);
  noiseBurst(0.3, 700, 0.3);
}

export function playPlace() {
  noiseBurst(0.07, 500, 0.16);
}

// Called from the first user gesture so the browser allows sound.
export function unlockAudio() {
  ensureContext();
}
