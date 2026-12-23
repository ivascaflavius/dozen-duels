import { h, piece } from '../../shell/dom.js';
import { createCanvas, clamp } from '../../shell/canvas.js';
import { T } from '../../text.js';
import { KINDS, COUNTDOWN_MS, RUN_MS, SHOTS, RELOAD_MS, LANES, targetsFor, placeOf, other } from './rules.js';
import { SCALE, REACH, makeStamps, stampAt, drawStall, drawLabel } from './drawing.js';

const text = T.gallery;
const FALL_MS = 420;
const POPUP_MS = 750;
const EXTRA_REACH = 9; // forgiveness around a target, in pixels
const LEAST_MS = 60; // two taps closer than this are one

export function mount(root, { onMove, playSound, settings }) {
  let view = null;
  let info = null;
  let run = null; // { at, targets, down, hits, score, shots, reloadUntil, marks, done }
  let lastShot = -Infinity;
  let endTimer = null;
  let beeped = null;
  let pending = null; // a finished score that couldn't be handed in yet
  let W; let H; let size; let shelves; let stamps; let stall;

  const clock = h('b', { class: 'gallery-clock' });
  const score = h('b', { class: 'gallery-score' }, '0');
  const ammo = h('button', { class: 'ammo', type: 'button', 'aria-label': text.reload, onclick: reload });
  const canvas = h('canvas', { class: 'touch-canvas', role: 'img', 'aria-label': text.stall });
  const cover = h('div', { class: 'gallery-cover' });
  root.append(h('div', { class: 'touch-area' },
    h('div', { class: 'touch-score' }, h('span', {}, h('small', {}, text.score), score), h('span', {}, h('small', {}, text.time), clock)),
    h('div', { class: 'touch-stage gallery-stage' }, canvas, cover), ammo));

  const surface = createCanvas(canvas, {
    draw,
    onResize(width, height) {
      W = width; H = height;
      size = Math.min(W * 0.085, H * 0.085);
      shelves = [0.42, 0.66, 0.9].map((y) => y * H);
      stamps = makeStamps(size);
      stall = document.createElement('canvas');
      stall.width = W * 2; stall.height = H * 2;
      const wall = stall.getContext('2d');
      wall.scale(2, 2);
      drawStall(wall, W, H, shelves);
    },
  });
  const { g } = surface;

  // Its own clock, on real time, so leaving the app doesn't stop it.
  const timeNow = () => (settings.still !== undefined ? 4000 + settings.still * 4000 : Math.max(0, Date.now() - run.at) - COUNTDOWN_MS);

  function spotOf(target, t) {
    const x = placeOf(target, t);
    if (x === null) return null;
    if (target.lane >= 0) return { x: x * W, y: shelves[target.lane] - size * SCALE[target.kind] };
    return { x: x * W, y: H * (0.25 - Math.sin(clamp(x, 0, 1) * Math.PI) * 0.09) }; // stars fly in an arc
  }

  function begin(at) {
    run = { at, targets: targetsFor(view.seed, view.flipped), down: new Map(), hits: { can: 0, bottle: 0, star: 0, duck: 0 }, score: 0, shots: SHOTS, reloadUntil: 0, marks: [], done: false };
    beeped = null;
    lastShot = -Infinity;
    clearTimeout(endTimer);
    if (settings.still === undefined) endTimer = setTimeout(finish, Math.max(0, at + COUNTDOWN_MS + RUN_MS - Date.now()));
    write();
    surface.wake();
  }

  function finish() {
    if (!run || run.done) return;
    run.done = true;
    pending = { type: 'score', score: run.score, hits: run.hits };
    playSound('bank');
    write();
    surface.wake();
    hand();
  }
  // Refused while a dialog is up, so it's tried again on every update.
  function hand() {
    if (pending && info.canAct) { const move = pending; pending = null; onMove(move); }
  }

  function reload() {
    if (!run || run.done || run.shots === SHOTS || run.reloadUntil || timeNow() < 0) return;
    run.reloadUntil = Date.now() + RELOAD_MS;
    playSound('reload');
    writeAmmo();
    surface.wake();
  }

  function shoot(e) {
    if (!run || run.done) return;
    const t = timeNow();
    if (t < 0 || t > RUN_MS || t - lastShot < LEAST_MS) return;
    if (run.reloadUntil) return;
    if (!run.shots) { playSound('empty'); ammo.classList.remove('shake'); void ammo.offsetWidth; ammo.classList.add('shake'); return; }
    lastShot = t;
    run.shots--;
    const p = surface.pointAt(e);
    let best = null;
    for (const target of run.targets) {
      const at = !run.down.has(target.id) && spotOf(target, t);
      if (!at) continue;
      const [rx, ry] = REACH[target.kind].map((n) => n * size * SCALE[target.kind] + EXTRA_REACH);
      const far = Math.hypot((p.x - at.x) / rx, (p.y - at.y) / ry);
      if (far <= 1.1 && (!best || far < best.far)) best = { target, at, far };
    }
    const now = performance.now();
    if (best) {
      const { target, at } = best;
      const { points } = KINDS[target.kind];
      run.down.set(target.id, { at, now });
      run.hits[target.kind]++;
      run.score = Math.max(0, run.score + points);
      run.marks.push({ ...at, now, text: points > 0 ? `+${points}` : `−${-points}`, color: points > 0 ? '#ffe08a' : '#ff8a70' });
      playSound(target.kind === 'duck' ? 'quack' : target.kind === 'star' ? 'star' : 'ping');
    } else {
      run.marks.push({ ...p, now, hole: true });
      playSound('shot');
    }
    write();
    surface.wake();
  }
  canvas.addEventListener('pointerdown', shoot);

  // Returns true while a run is on.
  function draw(now) {
    if (!view) return false;
    g.clearRect(0, 0, W, H);
    g.drawImage(stall, 0, 0, W, H);
    if (!run) return false;
    const t = timeNow();
    for (const target of run.targets) {
      const fallen = run.down.get(target.id);
      if (fallen) {
        const p = (now - fallen.now) / FALL_MS;
        if (p < 1) stampAt(g, stamps[target.kind], fallen.at.x + target.way * p * size, fallen.at.y + p * p * size * 3 - Math.sin(p * Math.PI) * size, { way: target.way, turn: p * 5 * target.way, alpha: 1 - p });
        continue;
      }
      const at = !run.done && t >= 0 && spotOf(target, t);
      if (at) stampAt(g, stamps[target.kind], at.x, at.y + (target.lane < 0 ? 0 : Math.abs(Math.sin(t / 130 + target.id)) * -2), { way: target.way, turn: target.lane < 0 ? t / 300 : 0 });
    }
    run.marks = run.marks.filter((m) => now - m.now < POPUP_MS);
    for (const m of run.marks) {
      const p = (now - m.now) / POPUP_MS;
      if (m.hole) { g.fillStyle = `rgba(0, 0, 0, ${0.6 * (1 - p)})`; g.beginPath(); g.arc(m.x, m.y, 5, 0, 7); g.fill(); g.strokeStyle = `rgba(255, 246, 228, ${0.7 * (1 - p)})`; g.lineWidth = 2; g.beginPath(); g.arc(m.x, m.y, 7 + p * 10, 0, 7); g.stroke(); } else drawLabel(g, m.text, m.x, m.y - size - p * 24, size * 0.8, m.color, 1 - p * p);
    }
    if (settings.still !== undefined) return false;
    if (t < 0) {
      const n = Math.ceil(-t / 1000);
      drawLabel(g, String(n), W / 2, H / 2, H * 0.22, '#ffe08a');
      if (beeped !== n) { beeped = n; playSound('tap'); }
    } else if (beeped !== 0) { beeped = 0; playSound('star'); }
    if (run.reloadUntil && Date.now() >= run.reloadUntil) { run.reloadUntil = 0; run.shots = SHOTS; writeAmmo(); }
    const seconds = String(clamp(Math.ceil((RUN_MS - Math.max(0, t)) / 1000), 0, 30));
    if (clock.textContent !== seconds) { clock.textContent = seconds; clock.classList.toggle('low', seconds <= 5); }
    if (t >= RUN_MS) finish();
    return !run.done || run.marks.length > 0;
  }

  function writeAmmo() {
    const loading = !!run?.reloadUntil;
    ammo.className = `ammo${loading ? ' loading' : ''}${run && !run.shots && !loading ? ' empty' : ''}`;
    ammo.disabled = !run || run.done;
    ammo.replaceChildren(...Array.from({ length: SHOTS }, (_, i) => h('i', { class: i < (run ? run.shots : SHOTS) ? 'full' : '' })), h('span', {}, loading ? text.reloading : text.reload));
  }

  function write() {
    const mine = view.results[view.seat];
    score.textContent = (run || mine)?.score ?? 0;
    if (!run) clock.textContent = mine ? 0 : RUN_MS / 1000;
    writeAmmo();
    const them = other(view.seat);
    const lines = [];
    const theirs = view.results[them];
    if (!run && !mine && theirs) lines.push(h('p', { class: 'gallery-note' }, piece(them), text.beat(info.names[them], theirs.score)));
    if (view.done) lines.push(h('p', { class: 'versus' }, piece('host'), String(view.results.host.score), h('span', {}, '–'), String(view.results.guest.score), piece('guest')));
    else if (mine || run?.done) lines.push(h('p', { class: 'gallery-big' }, text.total((mine || run).score)), h('p', {}, view.rivalDone ? '' : text.waiting(info.names[them])));
    else if (!run && view.ready[view.seat] && !view.ready[them] && !view.inTurn) lines.push(h('p', {}, text.notReady(info.names[them])));
    else if (!run && info.canAct && !info.online && !view.ready[view.seat]) lines.push(h('button', { class: 'btn primary', type: 'button', onclick: () => onMove({ type: 'ready' }) }, text.start));
    cover.replaceChildren(...lines);
    cover.classList.toggle('off', !lines.length);
  }

  // For the quick help: something worth shooting, in canvas pixels.
  canvas.targets = () => (!run || !W || timeNow() < 0 ? [] : run.targets.filter((t) => !run.down.has(t.id)).map((t) => ({ kind: t.kind, way: t.way, now: spotOf(t, timeNow()), soon: (ms) => spotOf(t, timeNow() + ms) })).filter((t) => t.now));

  return {
    update(next, nextInfo) {
      if (view && view.seat !== next.seat) { run = null; clearTimeout(endTimer); } // the next player on a shared phone
      view = next;
      info = nextInfo;
      const started = view.started[view.seat];
      if (started && !view.results[view.seat] && !run) begin(started.at ?? Date.now());
      write();
      surface.wake();
      hand();
      // Online there's nothing to press: it starts as soon as both are here
      // and have read the help. onMove calls update again, so it comes last.
      if (started || !info.canAct) return;
      if (view.ready[view.seat]) onMove({ type: 'start', at: Date.now() });
      else if (info.online) onMove({ type: 'ready' });
    },
    destroy() { clearTimeout(endTimer); surface.destroy(); root.replaceChildren(); },
  };
}
