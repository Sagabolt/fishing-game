// WebAudio synth: waves, cast, plip, bite, reel clicks, catch arpeggio. No assets.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startWaves();
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
function startWaves() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.028;
  lfo.connect(lfoGain); lfoGain.connect(gain.gain);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(); lfo.start();
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
function noiseHit(dur, freq, vol, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.05);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}
export const sfx = {
  cast() { noiseHit(0.35, 900, 0.12); },
  plip() { tone(620, 0.16, 'sine', 0.18, 180); noiseHit(0.12, 1400, 0.06); },
  nibble() { tone(880, 0.07, 'triangle', 0.1); },
  bite() { tone(1175, 0.12, 'triangle', 0.22); tone(1568, 0.18, 'triangle', 0.22, null, 0.09); },
  hook() { noiseHit(0.15, 2000, 0.14); tone(440, 0.12, 'square', 0.06, 660); },
  reel() { noiseHit(0.05, 2600, 0.05); },
  strain() { tone(140, 0.1, 'sawtooth', 0.05, 110); },
  snap() { noiseHit(0.2, 3000, 0.2); tone(900, 0.25, 'sawtooth', 0.1, 200); },
  splash() { noiseHit(0.3, 700, 0.16); },
  caught(rarity) {
    const base = [523, 587, 659, 784, 880, 1047];
    const n = 3 + Math.min(3, rarity);
    for (let i = 0; i < n; i++) tone(base[i], 0.28, 'triangle', 0.2, null, i * 0.09);
    if (rarity >= 3) { tone(1319, 0.5, 'sine', 0.18, null, n * 0.09); tone(1568, 0.6, 'sine', 0.14, null, n * 0.09 + 0.1); }
  },
  coin() { tone(988, 0.09, 'square', 0.08); tone(1319, 0.16, 'square', 0.08, null, 0.07); },
  buy() { tone(659, 0.12, 'triangle', 0.18); tone(880, 0.2, 'triangle', 0.18, null, 0.1); },
  deny() { tone(196, 0.2, 'square', 0.1, 147); },
  goal() { [784, 988, 1175].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, null, i * 0.1)); },
};
