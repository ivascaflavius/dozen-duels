// music.js
// Quiet background tunes on a wooden marimba, made in the browser as they
// play. A tune is a loop of chords with a few written phrases to choose from,
// so it stays familiar without repeating exactly.

const LOOK_AHEAD = 0.6; // seconds
const TICK_MS = 200;
const FADE = 0.8;
const STEPS = 8; // eighth notes in a bar

// chords: one a bar, as [root, ...notes above it] in semitones from the key.
// phrases: two bars of melody each, as scale steps, with '.' for a rest.
// bass and arp: which of the eight steps play. shake: a soft shaker.
export const TRACKS = {
  menu: {
    bpm: 84, key: 48, scale: [0, 2, 4, 7, 9], bass: '1...1...', arp: '.1.1.1.1',
    chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]],
    phrases: ['4...5.7.5...4...', '2.4.5...4.2.1...', '7...5.4.5.......', '................'],
  },
  quick: {
    bpm: 104, key: 50, scale: [0, 2, 4, 7, 9], bass: '1..1..1.', arp: '..1..1.1',
    chords: [[0, 4, 7], [5, 9, 12], [0, 4, 7], [7, 11, 14]],
    phrases: ['5.5.7.5.4.2.4...', '4.5.4.2.1...2...', '7.5.7.9.7...5...', '................'],
  },
  strategy: {
    bpm: 72, key: 45, scale: [0, 3, 5, 7, 10], bass: '1.......', arp: '..1.1.1.',
    chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]],
    phrases: ['5.....4.3.......', '3...4...5...7...', '7.....5.4...3...', '................', '................'],
  },
  luck: {
    bpm: 108, key: 53, scale: [0, 2, 4, 7, 9], bass: '1...1.1.', arp: '.1..1..1',
    chords: [[0, 4, 7], [2, 5, 9], [7, 11, 14], [0, 4, 7]],
    phrases: ['5..5..5.7...5...', '2..4..5.4...2...', '9..7..5.7.5.4...', '................'],
  },
  hidden: {
    bpm: 80, key: 47, scale: [0, 2, 3, 7, 8], bass: '1.....1.', arp: '...1..1.',
    chords: [[0, 3, 7], [5, 8, 12], [0, 3, 7], [7, 10, 14]],
    phrases: ['3...4...3...2...', '5.......4.3.....', '7...6...5...3...', '................', '................'],
  },
  skill: {
    bpm: 112, key: 52, scale: [0, 2, 4, 7, 9], bass: '1.1.1.1.', arp: '..1...1.', shake: true,
    chords: [[0, 4, 7], [0, 4, 7], [5, 9, 12], [7, 11, 14]],
    phrases: ['4.4.5...7.7.5...', '5.4.2...4...2...', '7.9.7.5.4...5...', '................'],
  },
};

// Everything one bar plays: [{ step, note, gain, voice }]. Pure, for the tests.
// When it's `tense` little is left but a heartbeat and a high note now and then.
export function barNotes(track, bar, phrase, lively = false, tense = false) {
  const chord = track.chords[bar % track.chords.length];
  if (tense) {
    const beats = [0, 1, 4, 5].map((step) => ({ step, note: track.key + chord[0], gain: step % 4 ? 0.14 : 0.26, voice: 'low' }));
    const high = { step: 2, note: track.key + 24 + chord[bar % 4 ? 1 : 2], gain: 0.09, voice: 'mid' };
    return bar % 2 ? beats : [...beats, high];
  }
  const notes = [];
  [...track.bass].forEach((on, step) => { if (on === '1') notes.push({ step, note: track.key + chord[0], gain: 0.3, voice: 'low' }); });
  [...track.arp].forEach((on, step) => { if (on === '1') notes.push({ step, note: track.key + 12 + chord[(step + bar) % 3], gain: 0.13, voice: 'mid' }); });
  const half = (bar % 2) * STEPS;
  [...phrase.slice(half, half + STEPS)].forEach((sign, step) => {
    if (sign === '.') return;
    const n = Number(sign) - 1;
    const note = track.key + 12 + track.scale[n % track.scale.length] + 12 * Math.floor(n / track.scale.length);
    notes.push({ step, note, gain: 0.24, voice: 'mid' });
    if (lively) notes.push({ step, note: note + 12, gain: 0.08, voice: 'mid' });
  });
  if (track.shake || lively) for (let step = lively ? 0 : 2; step < STEPS; step += lively ? 1 : 4) notes.push({ step, gain: step % 2 ? 0.02 : 0.04, voice: 'shake' });
  return notes;
}

export function createMusic(ctx, output) {
  let playing = null; // { name, lively, gain, timer, bar, at, phrase }

  function strike({ note, gain, voice }, at, bus) {
    const level = ctx.createGain();
    level.connect(bus);
    const ring = voice === 'low' ? 0.9 : 0.5;
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(gain, at + 0.006);
    level.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    const freq = 440 * 2 ** ((note - 69) / 12);
    // A marimba bar: the note, and a short tap of its overtone.
    [[1, 1, ring], [3.93, 0.18, 0.08]].forEach(([times, share, length]) => {
      const osc = ctx.createOscillator();
      const part = ctx.createGain();
      osc.frequency.value = freq * times;
      part.gain.setValueAtTime(share, at);
      part.gain.exponentialRampToValueAtTime(0.0001, at + length);
      osc.connect(part).connect(level);
      osc.start(at);
      osc.stop(at + length + 0.05);
    });
  }

  let hiss = null;
  function shake({ gain }, at, bus) {
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate / 10, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    }
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const level = ctx.createGain();
    source.buffer = hiss;
    filter.type = 'highpass';
    filter.frequency.value = 5000;
    level.gain.value = gain;
    source.connect(filter).connect(level).connect(bus);
    source.start(at);
  }

  function schedule() {
    const p = playing;
    if (!p || ctx.state !== 'running') return;
    const track = TRACKS[p.name];
    const beat = 30 / (track.bpm * (p.lively ? 1.12 : 1)); // one eighth note
    if (p.at < ctx.currentTime) p.at = ctx.currentTime + 0.1; // after a pause
    while (p.at < ctx.currentTime + LOOK_AHEAD) {
      if (p.bar % 2 === 0) p.phrase = p.bar === 0 ? track.phrases[0] : track.phrases[Math.floor(Math.random() * track.phrases.length)];
      for (const note of barNotes(track, p.bar, p.phrase, p.lively, p.tense)) (note.voice === 'shake' ? shake : strike)(note, p.at + note.step * beat, p.gain);
      p.at += STEPS * beat;
      p.bar++;
    }
  }

  function stop() {
    if (!playing) return;
    const { gain, timer } = playing;
    playing = null;
    clearInterval(timer);
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
    setTimeout(() => gain.disconnect(), FADE * 1000 + 200); // drops the notes already lined up
  }

  // Turning tense takes effect at the next bar, without starting again.
  function play(name, lively, volume, tense = false) {
    if (playing?.name === name && playing.lively === lively) {
      playing.tense = tense;
      playing.gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.1);
      return;
    }
    stop();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.setTargetAtTime(volume, ctx.currentTime, FADE / 2);
    gain.connect(output);
    playing = { name, lively, tense, gain, bar: 0, at: ctx.currentTime + 0.3, phrase: '', timer: setInterval(schedule, TICK_MS) };
    schedule();
  }

  return { play, stop };
}
