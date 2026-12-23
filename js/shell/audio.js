// audio.js
// Every sound is made in the browser, so there's nothing to download. The
// wooden voices come from Ladders & Fangs.

import { getSettings } from './save.js';
import { createMusic } from './music.js';

const LEVEL = 2;
const FADE_OUT_MS = 1500;
let ctx = null;
let out = null;
let hiss = null;
let music = null;
let wantedTrack = null; // { name, lively }

function start() {
  if (!ctx) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    ctx = new Context();
    // Where the browser allows it, play alongside the player's own music.
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    const limiter = ctx.createDynamicsCompressor(); // stacked sounds never clip
    limiter.threshold.value = -14;
    out = ctx.createGain();
    out.connect(limiter).connect(ctx.destination);
    music = createMusic(ctx, limiter);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  out.gain.value = (getSettings().volume / 100) * LEVEL;
  return true;
}

function envelope(at, peak, attack, decay) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  gain.connect(out);
  return gain;
}

function tone(freq, { to, at = 0, type = 'sine', gain = 0.2, attack = 0.004, decay = 0.2 } = {}) {
  const from = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, from);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, from + attack + decay);
  osc.connect(envelope(from, gain, attack, decay));
  osc.start(from);
  osc.stop(from + attack + decay + 0.05);
}

function noise(freq, { to, q = 1, at = 0, gain = 0.2, attack = 0.003, decay = 0.1 } = {}) {
  const from = ctx.currentTime + at;
  const source = ctx.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, from);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, from + attack + decay);
  source.connect(filter).connect(envelope(from, gain, attack, decay));
  source.start(from, Math.random() * 0.5);
  source.stop(from + attack + decay + 0.05);
}

// Struck wood: a short fundamental, its overtone, and a tick.
function wood(freq, gain = 0.3, at = 0) {
  tone(freq, { at, gain, attack: 0.002, decay: 0.12 });
  tone(freq * 2.76, { at, gain: gain * 0.35, attack: 0.001, decay: 0.05 });
  noise(2600, { at, q: 1.5, gain: gain * 0.35, decay: 0.02 });
}

const chime = (freq, gain, at) => { tone(freq, { at, type: 'triangle', gain, decay: 0.45 }); wood(freq, gain * 0.5, at); };

const SOUNDS = {
  tap: () => wood(520, 0.1),
  place: () => wood(262, 0.3),
  drop: () => { wood(200, 0.32, 0.16); wood(230, 0.12, 0.25); },
  pop: () => { wood(420, 0.3); noise(700, { to: 300, q: 0.8, gain: 0.16, attack: 0.02, decay: 0.12 }); wood(200, 0.3, 0.2); wood(230, 0.1, 0.28); },
  flip: () => { noise(1400, { to: 3800, q: 0.8, gain: 0.14, attack: 0.02, decay: 0.07 }); wood(392, 0.12, 0.06); },
  capture: () => { wood(330, 0.3); wood(440, 0.3, 0.09); chime(587, 0.16, 0.18); },
  dice: () => [0, 0.07, 0.13].forEach((at, i) => { noise(1500 - i * 250, { at, q: 0.8, gain: 0.45 - i * 0.12, decay: 0.05 }); wood(190 + i * 30, 0.2 - i * 0.05, at); }),
  bank: () => [392, 494, 659].forEach((freq, i) => chime(freq, 0.16, i * 0.07)),
  bust: () => { tone(300, { to: 90, type: 'triangle', gain: 0.28, decay: 0.4 }); wood(110, 0.3, 0.3); },
  splash: () => { noise(900, { to: 380, q: 0.6, gain: 0.3, attack: 0.02, decay: 0.32 }); tone(240, { to: 90, gain: 0.12, decay: 0.16 }); },
  hit: () => { noise(700, { to: 160, q: 0.6, gain: 0.55, decay: 0.24 }); tone(150, { to: 45, gain: 0.45, decay: 0.3 }); wood(300, 0.25, 0.03); },
  sunk: () => { SOUNDS.hit(); [330, 262, 196].forEach((freq, i) => wood(freq, 0.28, 0.2 + i * 0.12)); },
  dart: () => { noise(500, { to: 2200, q: 0.7, gain: 0.12, attack: 0.05, decay: 0.3 }); noise(900, { at: 0.42, q: 0.7, gain: 0.4, decay: 0.05 }); wood(150, 0.42, 0.42); },
  dartGood: () => { SOUNDS.dart(); [523, 659].forEach((freq, i) => chime(freq, 0.18, 0.5 + i * 0.09)); },
  dartMiss: () => { noise(500, { to: 2200, q: 0.7, gain: 0.12, attack: 0.05, decay: 0.3 }); wood(95, 0.3, 0.42); tone(180, { to: 90, at: 0.46, gain: 0.12, decay: 0.2 }); },
  shot: () => { noise(1200, { to: 300, q: 0.6, gain: 0.32, decay: 0.09 }); wood(170, 0.16); },
  ping: () => { noise(1200, { to: 300, q: 0.6, gain: 0.26, decay: 0.08 }); chime(988, 0.2, 0.02); },
  star: () => [784, 988, 1175].forEach((freq, i) => chime(freq, 0.15, i * 0.05)),
  quack: () => { tone(330, { to: 210, type: 'sawtooth', gain: 0.14, decay: 0.12 }); tone(310, { to: 190, at: 0.15, type: 'sawtooth', gain: 0.12, decay: 0.14 }); },
  load: () => { wood(480, 0.1); wood(640, 0.07, 0.07); },
  go: () => [587, 880].forEach((freq, i) => chime(freq, 0.18, i * 0.09)),
  turn: () => { wood(392, 0.18, 0.25); wood(523, 0.18, 0.36); },
  // For the finish of a game, in time with finish.js.
  cheer: () => [523, 659, 784, 1047].forEach((freq, i) => chime(freq, 0.15, i * 0.16)),
  sweep: () => [0, 0.09, 0.18, 0.27, 0.36].forEach((at, i) => { wood(300 - i * 28, 0.24, at); noise(1500, { at: at + 0.18, to: 500, q: 0.7, gain: 0.07, attack: 0.03, decay: 0.16 }); }),
  cascade: () => Array.from({ length: 9 }, (_, i) => i).forEach((i) => wood(360 + i * 34, 0.2, i * 0.09)),
  sink: () => { noise(420, { to: 130, q: 0.7, gain: 0.3, attack: 0.25, decay: 0.95 }); [0.3, 0.55, 0.75, 1].forEach((at, i) => tone(210 + i * 45, { at, to: 420 + i * 60, gain: 0.09, attack: 0.02, decay: 0.1 })); },
  win: () => [392, 494, 587, 784, 587, 784].forEach((freq, i) => chime(freq, 0.2, [0, 0.12, 0.24, 0.36, 0.52, 0.64][i])),
  lose: () => [392, 349, 311, 262].forEach((freq, i) => tone(freq, { to: freq * 0.97, at: i * 0.18, type: 'triangle', gain: 0.17, attack: 0.02, decay: 0.32 })),
  draw: () => [392, 392].forEach((freq, i) => chime(freq, 0.18, i * 0.2)),
};

export function playSound(name) {
  const { muted, volume } = getSettings();
  if (muted || !volume || document.hidden || !SOUNDS[name] || !start()) return;
  SOUNDS[name]();
}

// Browsers only allow sound after a tap, and nothing should play while away.
document.addEventListener('pointerdown', () => { if (!getSettings().muted && start()) updateMusic(); });
document.addEventListener('visibilitychange', updateMusic);

// The sound system itself sleeps while there's nothing to hear. After muting
// the music fades out first.
let sleepTimer = null;
function rest() {
  const { muted, volume, music: musicVolume } = getSettings();
  const isSilent = muted || (!volume && !musicVolume);
  clearTimeout(sleepTimer);
  sleepTimer = null;
  if (document.hidden) ctx.suspend().catch(() => {});
  else if (!isSilent) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); } else if (ctx.state === 'running') sleepTimer = setTimeout(() => ctx.suspend().catch(() => {}), FADE_OUT_MS);
}

// ---- music. Called whenever the screen or a setting changes; asking for what
// is already playing does nothing.
export function playMusic(name, lively = false, tense = false) {
  wantedTrack = { name, lively, tense };
  updateMusic();
}

function updateMusic() {
  const { muted, music: volume } = getSettings();
  if (!music) return; // nothing until the first tap
  rest();
  if (muted || !volume || document.hidden) music.stop();
  else if (wantedTrack) music.play(wantedTrack.name, wantedTrack.lively, volume / 100, wantedTrack.tense);
}
