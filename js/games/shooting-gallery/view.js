// One stall for both: whoever's turn it is shoots, and the other watches the
// same targets fall.

import { h, piece } from '../../shell/dom.js';
import { labeled } from '../../shell/icons.js';
import { createCanvas, clamp } from '../../shell/canvas.js';
import { T } from '../../text.js';
import { KINDS, COUNTDOWN_MS, RUN_MS, SHOTS, ROUNDS, MISS, listFor, placeOf, result, runsOn, other } from './rules.js';
import { SCALE, REACH, makeStamps, stampAt, drawStall, drawLabel } from './drawing.js';

const text = T.gallery;
const FALL_MS = 420;
const POPUP_MS = 750;
const EXTRA_REACH = 9; // forgiveness around a target, in pixels
const LEAST_MS = 60; // two taps closer than this are one

export function mount(root, { onMove, playSound, settings }) {
  let view = null;
  let info = null;
  let run = null; // { key, seat, at, targets, down, marks, shown, over }: what's on the stall
  let lastShot = -Infinity;
  let endTimer = null;
  let covered = null;
  let W; let H; let size; let shelves; let stamps; let stall;

  const scores = { host: h('b'), guest: h('b') };
  const round = h('small');
  const clock = h('b', { class: 'gallery-clock' });
  const canvas = h('canvas', { class: 'touch-canvas', role: 'img', 'aria-label': text.stall });
  const cover = h('div', { class: 'gallery-cover' });
  const ammo = h('div', { class: 'ammo' });
  root.append(h('div', { class: 'touch-area' },
    h('div', { class: 'touch-score' }, h('span', {}, piece('host'), scores.host), h('div', { class: 'gallery-time' }, round, clock), h('span', {}, scores.guest, piece('guest'))),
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

  // Real time, so leaving the app doesn't stop it.
  const timeNow = () => (settings.still !== undefined ? 1000 + settings.still * 2500 : Math.max(0, Date.now() - run.at) - COUNTDOWN_MS);

  function spotOf(target, t) {
    const x = placeOf(target, t);
    if (x === null) return null;
    if (target.lane >= 0) return { x: x * W, y: shelves[target.lane] - size * SCALE[target.kind] };
    return { x: x * W, y: H * (0.25 - Math.sin(clamp(x, 0, 1) * Math.PI) * 0.09) }; // stars fly in an arc
  }

  const isMine = () => runsOn(view, view.seat);

  // Takes up a round, whether it's just starting or already under way.
  function begin(key) {
    const { seat, at, shots } = view.run;
    const elsewhere = info.online && seat !== view.seat; // that phone's clock isn't this one's
    const since = COUNTDOWN_MS + (shots.at(-1)?.t ?? -COUNTDOWN_MS);
    run = { key, seat, at: at === null || elsewhere ? Date.now() - since : at, targets: listFor(view, view.run), down: new Map(shots.map(({ id }) => [id, null])), marks: [], shown: shots.length, over: false };
    lastShot = -Infinity;
    clearTimeout(endTimer);
    if (settings.still === undefined && isMine()) endTimer = setTimeout(() => { if (isMine()) onMove({ type: 'done' }); }, Math.max(0, run.at + COUNTDOWN_MS + RUN_MS - Date.now()));
  }

  // Shots show the same way whoever fired them.
  function showShots() {
    const now = performance.now();
    for (const { id, t, x, y } of view.run.shots.slice(run.shown)) {
      // Their clock may be a little ahead of this one.
      if (info.online && run.seat !== view.seat) run.at = Math.min(run.at, Date.now() - COUNTDOWN_MS - t);
      const target = run.targets[id];
      const at = W && target && spotOf(target, t);
      if (target) run.down.set(id, at ? { at, now } : null);
      if (!W) continue;
      if (id === MISS) run.marks.push({ x: (x / 1000) * W, y: (y / 1000) * H, now, hole: true });
      else if (at) {
        const { points } = KINDS[target.kind];
        run.marks.push({ ...at, now, text: points > 0 ? `+${points}` : `−${-points}`, color: points > 0 ? '#ffe08a' : '#ff8a70' });
      }
    }
    run.shown = view.run.shots.length;
  }

  function shoot(e) {
    if (!W || !run || run.over || !info.canAct || !isMine()) return;
    const t = Math.round(timeNow());
    if (t < 0 || t > RUN_MS || t - lastShot < LEAST_MS) return;
    lastShot = t;
    const p = surface.pointAt(e);
    let best = null;
    for (const target of run.targets) {
      const at = !run.down.has(target.id) && spotOf(target, t);
      if (!at) continue;
      const [rx, ry] = REACH[target.kind].map((n) => n * size * SCALE[target.kind] + EXTRA_REACH);
      const far = Math.hypot((p.x - at.x) / rx, (p.y - at.y) / ry);
      if (far <= 1.1 && (!best || far < best.far)) best = { target, far };
    }
    const part = (v, all) => clamp(Math.round((v / all) * 1000), 0, 1000);
    onMove({ type: 'shot', id: best ? best.target.id : MISS, t, x: part(p.x, W), y: part(p.y, H) });
  }
  canvas.addEventListener('pointerdown', shoot);

  // Returns true while anything is moving.
  function draw(now) {
    if (!view) return false;
    g.clearRect(0, 0, W, H);
    g.drawImage(stall, 0, 0, W, H);
    if (!run) return false;
    const t = run.over ? run.over : Math.min(timeNow(), RUN_MS);
    for (const target of run.targets) {
      const fallen = run.down.get(target.id);
      if (fallen === null) continue; // shot down before a reload
      if (fallen) {
        const p = (now - fallen.now) / FALL_MS;
        if (p < 1) stampAt(g, stamps[target.kind], fallen.at.x + target.way * p * size, fallen.at.y + p * p * size * 3 - Math.sin(p * Math.PI) * size, { way: target.way, turn: p * 5 * target.way, alpha: 1 - p });
        continue;
      }
      const at = spotOf(target, t);
      if (at) stampAt(g, stamps[target.kind], at.x, at.y + (target.lane < 0 ? 0 : Math.abs(Math.sin(t / 130 + target.id)) * -2), { way: target.way, turn: target.lane < 0 ? t / 300 : 0 });
    }
    run.marks = run.marks.filter((m) => now - m.now < POPUP_MS);
    for (const m of run.marks) {
      const p = (now - m.now) / POPUP_MS;
      if (m.hole) {
        g.fillStyle = `rgba(0, 0, 0, ${0.6 * (1 - p)})`; g.beginPath(); g.arc(m.x, m.y, 5, 0, 7); g.fill();
        g.strokeStyle = `rgba(255, 246, 228, ${0.7 * (1 - p)})`; g.lineWidth = 2; g.beginPath(); g.arc(m.x, m.y, 7 + p * 10, 0, 7); g.stroke();
      } else drawLabel(g, m.text, m.x, m.y - size - p * 24, size * 0.8, m.color, 1 - p * p);
    }
    if (settings.still !== undefined) return false;
    if (t < 0 && !run.over) drawLabel(g, text.ready, W / 2, H * 0.52, W * 0.13, '#ffe08a');
    if (!run.over) writeClock(t);
    return !run.over || run.marks.length > 0;
  }

  function writeClock(t) {
    const seconds = String(clamp(Math.ceil((RUN_MS - Math.max(0, t)) / 1000), 0, RUN_MS / 1000));
    if (clock.textContent !== seconds) clock.textContent = seconds;
    clock.classList.toggle('low', !run?.over && seconds <= 3);
  }

  // Your own shots; while the other shoots, yours are being loaded again.
  function writeAmmo() {
    const running = !!view.run && !view.run.over;
    const loading = running && view.run.seat !== view.seat;
    const left = running && !loading ? SHOTS - view.run.shots.length : SHOTS;
    const state = `${left}${loading}`;
    if (ammo.dataset.state === state) return; // or the loading would start over
    ammo.dataset.state = state;
    ammo.classList.toggle('loading', loading);
    ammo.replaceChildren(...Array.from({ length: SHOTS }, (_, i) => h('i', { class: i < left ? 'full' : '', style: `animation-delay:${i * 0.5}s` })), h('span', {}, loading ? text.reloading : text.left(left)));
  }

  function writeCover() {
    const over = result(view);
    const { run: latest, turn, seat } = view;
    const waiting = !latest || latest.over;
    const key = !waiting ? 'off' : over ? 'over' : `${turn}${info.canAct}${view.rounds.host.length}${view.rounds.guest.length}`;
    if (covered === key) return;
    covered = key;
    const lines = [];
    if (waiting && !over) {
      if (latest) lines.push(h('p', { class: 'gallery-note' }, piece(latest.seat), text.got(info.names[latest.seat], view.rounds[latest.seat].at(-1))));
      if (turn === seat) lines.push(h('button', { class: 'btn primary', type: 'button', disabled: !info.canAct, onclick: () => { if (info.canAct) onMove({ type: 'start', at: Date.now() }); } }, labeled('play', text.start)));
      else lines.push(h('p', {}, text.waiting(info.names[turn])));
    }
    if (over) lines.push(h('p', { class: 'versus' }, piece('host'), String(view.scores.host), h('span', {}, '–'), String(view.scores.guest), piece('guest')));
    cover.replaceChildren(...lines);
    cover.className = `gallery-cover${lines.length ? '' : ' off'}${latest ? ' late' : ''}`;
  }

  function write() {
    for (const seat of ['host', 'guest']) {
      const points = String(view.scores[seat]);
      if (scores[seat].textContent === points) continue;
      const isFirst = !scores[seat].textContent;
      scores[seat].textContent = points;
      if (isFirst) continue;
      scores[seat].classList.remove('bump'); void scores[seat].offsetWidth; scores[seat].classList.add('bump');
    }
    const seat = view.run && !view.run.over ? view.run.seat : result(view) ? other(view.starter) : view.turn;
    round.textContent = text.round(Math.min(ROUNDS, view.rounds[seat].length + 1), ROUNDS);
    if (!run || run.over) writeClock(result(view) ? RUN_MS : 0);
    writeAmmo();
    writeCover();
  }

  // For the quick help: something worth shooting, in canvas pixels.
  canvas.targets = () => (!run || run.over || !W || timeNow() < 0 ? [] : run.targets.filter((t) => !run.down.has(t.id)).map((t) => ({ kind: t.kind, now: spotOf(t, timeNow()), soon: (ms) => spotOf(t, timeNow() + ms) })).filter((t) => t.now));

  return {
    update(next, nextInfo) {
      view = next;
      info = nextInfo;
      if (view.run) {
        const key = `${view.run.seat}${view.run.round}`;
        const isOld = run?.key !== key && view.run.over; // finished before this was opened
        if (run?.key !== key && !isOld) begin(key);
        if (!isOld) {
          showShots();
          if (view.run.over && !run.over) {
            run.over = clamp(timeNow(), 1, RUN_MS);
            clearTimeout(endTimer);
            if (run.seat === view.seat && !result(view)) playSound('reload');
          }
        }
      }
      write();
      surface.wake();
    },
    // Out of time to begin: the round starts by itself.
    lateMove: () => ({ type: 'start', at: Date.now() }),
    destroy() { clearTimeout(endTimer); surface.destroy(); root.replaceChildren(); },
  };
}
