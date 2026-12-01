"use client";
// Theatre sound, generated in the browser with Web Audio: no files to download, nothing to
// license. Muted by default. The AudioContext is only created when the visitor turns sound on
// (a user gesture), and nothing plays under automation.
//
//   murmur  - a crowd hum (band-passed noise with a slow wobble); its level follows the house
//             lights, so it hushes as they go down
//   curtain - a soft cloth sweep (filtered noise swelling and falling)
//   clunk   - a lamp striking (a low thump with a short click on top)
//   tick    - a quiet tick for room changes
//   fly     - a short rope-and-air swish when a scene flies in

const KEY = "gt-sound";
const listeners = new Set();
let ctx = null;
let master = null;
let murmurGain = null;
let noiseBuffer = null;
let on = false;

const read = () => {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
};

export const soundOn = () => on;
export const subscribeSound = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

function noise() {
  if (noiseBuffer) return noiseBuffer;
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < d.length; i++) {
    // cheap pink-ish noise: warmer than white, closer to a room
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029591;
    b1 = 0.985 * b1 + w * 0.032534;
    b2 = 0.95 * b2 + w * 0.048056;
    d[i] = b0 + b1 + b2 + w * 0.05;
  }
  // normalise to a 0.9 peak: the raw filter output is very quiet
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < d.length; i++) d[i] = (d[i] / peak) * 0.9;
  return noiseBuffer;
}

function start() {
  if (ctx) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);

  // murmur: looping noise -> band-pass -> slow random-ish wobble -> level
  const src = ctx.createBufferSource();
  src.buffer = noise();
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 700; // voices sit here, and small speakers can play it
  band.Q.value = 0.5;
  const wobble = ctx.createGain();
  wobble.gain.value = 0.8;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.23;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 0.25;
  lfo.connect(lfoDepth).connect(wobble.gain);
  murmurGain = ctx.createGain();
  murmurGain.gain.value = 0;
  src.connect(band).connect(wobble).connect(murmurGain).connect(master);
  src.start();
  lfo.start();
}

export function setSound(next) {
  if (typeof navigator !== "undefined" && navigator.webdriver) next = false;
  on = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {}
  if (next) {
    start();
    ctx.resume();
    master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.1);
    applied = -1;
    applyMurmur();
    play("tick"); // so you know sound is on
  } else if (ctx) {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  }
  listeners.forEach((cb) => cb());
}

// Restore the visitor's choice. Browsers only allow audio after a gesture, so a remembered "on"
// waits for the first click/key/touch before it starts.
export function restoreSound() {
  if (!read() || navigator.webdriver) return;
  const go = () => {
    setSound(true);
    ["pointerdown", "keydown"].forEach((e) => removeEventListener(e, go));
  };
  ["pointerdown", "keydown"].forEach((e) => addEventListener(e, go, { once: true }));
}

let wanted = 0.5; // the murmur level the page currently asks for (kept even while muted)
let applied = -1;
function applyMurmur() {
  if (!on || !ctx || Math.abs(wanted - applied) < 0.01) return;
  applied = wanted;
  murmurGain.gain.setTargetAtTime(wanted * 0.55, ctx.currentTime, 0.25);
}
export function setMurmur(level) {
  wanted = level;
  applyMurmur();
}

function burst({ dur, from, to, q = 0.8, gain = 0.3, attack = 0.2 }) {
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise();
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

function thump(freq, dur, gain) {
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function ring(freq, dur, gain) {
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = "triangle";
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function play(name) {
  if (!on || !ctx) return;
  // Pitched for laptop and phone speakers: nothing important below ~150 Hz.
  if (name === "curtain") burst({ dur: 2.2, from: 400, to: 1800, q: 0.5, gain: 0.7, attack: 0.35 });
  else if (name === "clunk") {
    thump(180, 0.3, 0.7);
    burst({ dur: 0.08, from: 2400, to: 1400, q: 1.5, gain: 0.9, attack: 0.08 });
    ring(950, 0.25, 0.12);
  } else if (name === "tick") burst({ dur: 0.05, from: 2800, to: 2400, q: 3, gain: 0.35, attack: 0.1 });
  else if (name === "fly") burst({ dur: 0.55, from: 350, to: 900, q: 0.7, gain: 0.3, attack: 0.4 }); // a piece flying in on its lines
}
