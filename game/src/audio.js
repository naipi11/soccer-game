// Sunset Strikers — synthesized sound, no audio files.
// One file, one job: every kick, whistle and cheer is built with
// WebAudio oscillators and filtered noise, so the game loads nothing.

let ctx = null;
let master = null;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function noiseBurst(dur, vol, filterFreq) {
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export function playKick(muted) {
  if (muted) return;
  tone(160, 0.12, 'sine', 0.7, 55);
  noiseBurst(0.06, 0.25, 900);
}

export function playPass(muted) {
  if (muted) return;
  tone(220, 0.08, 'triangle', 0.35, 140);
}

export function playWhistle(muted, blasts = 1) {
  if (muted) return;
  for (let i = 0; i < blasts; i++) {
    setTimeout(() => tone(2350, 0.28, 'square', 0.16), i * 340);
  }
}

export function playCheer(muted) {
  if (muted) return;
  noiseBurst(1.4, 0.55, 1100);
  tone(523, 0.5, 'triangle', 0.12, 784);
}

export function playClick(muted) {
  if (muted) return;
  tone(660, 0.05, 'triangle', 0.2);
}

export function playSave(muted) {
  if (muted) return;
  tone(320, 0.15, 'sine', 0.4, 120);
  noiseBurst(0.25, 0.3, 700);
}
