// Hold to aim, flick up to throw. How a flick becomes a landing place was
// tuned by hand in an experiment first, so change the numbers with care.

import { h, piece } from '../../shell/dom.js';
import { createCanvas, capture, reducedMotion, clamp, mix } from '../../shell/canvas.js';
import { hop } from '../../shell/finish.js';
import { T } from '../../text.js';
import { DARTS, VISIT, TURNS, scoreAt, dartAt, isExtra } from './rules.js';
import { DART, COLORS, drawBoard, drawGlow, drawCheer, drawDart, drawGauge, drawArrow, drawSight, drawPopup } from './drawing.js';

const text = T.darts;
// Power is speed in screen heights a second. `ideal` lands level with the aim.
const POWER = { ideal: 2, max: 4, good: 0.35 };
const MIN_FLICK = 0.5;
const HELD = 1.75; // size of the dart in the hand
const STUCK = 0.72; // and in the board
const GRIP = 62; // gap between the finger and the end of the dart
const AIM_GAIN = 1.5; // the sight moves this much more than the finger
const POPUP_MS = 1100;
const CHEER_MS = 1200;
const NUDGE = 0.06; // one press of an arrow key

const quality = (power) => (Math.abs(power - POWER.ideal) <= POWER.good ? 'good' : power < POWER.ideal ? 'soft' : 'hard');

// Everything sways more the longer it's held, so waiting doesn't help.
// `from` starts each hold somewhere else, so it can't be learned by heart.
function sway(held, from) {
  const size = 0.05 + Math.min(0.12, held / 25000);
  const t = held + from;
  return [(Math.sin(t / 310) + Math.sin(t / 173) * 0.4) * size, (Math.cos(t / 270) + Math.sin(t / 141) * 0.4) * size];
}

export function mount(root, { onMove }) {
  const calm = reducedMotion();
  const FLIGHT_MS = calm ? 120 : 430;
  let view = null;
  let canAct = false;
  let names = {};
  let W; let H; let R; let cx; let cy; let k; // k scales the darts with the board
  let shownDarts = []; // { x, y, tilt, at, seat } in board units
  let hold = null; // { start, points, trail, aim }
  let released = null; // { tip, power, angle } of your own throw, left up to learn from
  let flying = null;
  let popup = null;
  let readyAt = 0;
  let lean = 0;
  let keyAim = null; // for a keyboard
  let tense = false;
  let won = 0; // when the game was won, for the rings of light

  const totals = { host: h('b'), guest: h('b') };
  const middle = h('div', { class: 'dart-round' });
  const canvas = h('canvas', { class: 'touch-canvas', tabindex: '0', role: 'img', 'aria-label': text.board });
  const hint = h('p', { class: 'touch-hint', 'aria-live': 'polite' });
  root.append(h('div', { class: 'touch-area' },
    h('div', { class: 'touch-score' }, h('span', {}, piece('host'), totals.host), middle, h('span', {}, totals.guest, piece('guest'))),
    h('div', { class: 'touch-stage' }, canvas, hint)));

  const surface = createCanvas(canvas, {
    draw,
    onResize(width, height) {
      W = width; H = height;
      R = Math.min(W * 0.38, (H - 20) / 3.9);
      k = R / 135;
      cx = W / 2; cy = R * 1.2 + 6;
    },
  });
  const { g } = surface;

  const size = { get held() { return HELD * k; }, get stuck() { return STUCK * k; } };
  const restTip = () => ({ x: W / 2, y: cy + R * 1.05 });
  // With the finger here, the sight is on the bull.
  const neutral = () => H - R / AIM_GAIN - 24;
  const sightFor = ({ x, y }) => ({ x: cx + (x - W / 2) * AIM_GAIN, y: cy + (y - neutral()) * AIM_GAIN });

  // ---- throwing
  // Speed over the last 90 ms.
  function flickNow(now) {
    const recent = hold.points.filter((p) => now - p.t < 90);
    if (recent.length < 2) return null;
    const last = recent.at(-1);
    const span = (Math.max(8, last.t - recent[0].t) / 1000) * innerHeight;
    const vx = (last.x - recent[0].x) / span;
    const vy = (recent[0].y - last.y) / span;
    return vy < MIN_FLICK ? null : { power: vy, angle: vx / vy };
  }

  // The dart sits just above the finger, never under it. During a flick it
  // lags behind, so it leaves from the hand rather than halfway up the board.
  function heldTip(shot, now) {
    let last = hold.points.at(-1);
    if (!shot) hold.grip = last;
    else {
      hold.grip ||= hold.points[0];
      last = { x: mix(hold.grip.x, last.x, 0.2), y: mix(hold.grip.y, last.y, 0.2) };
    }
    const rest = restTip();
    const p = Math.min(1, (now - hold.start) / 120); // glides up to the finger
    return { x: mix(rest.x, last.x, p), y: mix(rest.y, last.y - GRIP * k - DART * size.held, p) };
  }

  // Where the sight was just before the flick began.
  const aimBefore = (now) => (hold.trail.filter((p) => now - p.t > 110).at(-1) || hold.trail[0])?.aim;

  function release() {
    const now = performance.now();
    const shot = flickNow(now);
    const aim = shot && aimBefore(now);
    if (!aim) hint.textContent = text.how;
    else {
      released = { ...shot, tip: heldTip(shot, now) };
      send(aim.x + shot.angle * R * 0.5, aim.y - (Math.min(4, shot.power) - POWER.ideal) * R * 0.09);
    }
    hold = null;
    surface.wake();
  }
  const moveTo = ({ x, y }) => dartAt(((x - cx) / R) * 1000, ((y - cy) / R) * 1000);
  const send = (x, y) => onMove(moveTo({ x, y }));
  const isReady = () => canAct && !flying && !hold;

  canvas.addEventListener('pointerdown', (e) => {
    if (!isReady() || !e.isPrimary) return;
    capture(canvas, e);
    const now = performance.now();
    hold = { start: now, from: Math.random() * 10000, points: [{ ...surface.pointAt(e), t: now }], trail: [], aim: null, grip: null };
    released = null; popup = null; lean = 0; keyAim = null;
    hint.textContent = '';
    surface.wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!hold || !e.isPrimary) return;
    hold.points.push({ ...surface.pointAt(e), t: performance.now() });
    if (hold.points.length > 60) hold.points.shift();
  });
  canvas.addEventListener('pointercancel', () => { hold = null; surface.wake(); });
  canvas.addEventListener('pointerup', () => { if (hold) release(); });
  canvas.addEventListener('keydown', (e) => {
    const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!isReady() || (!step && e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault();
    keyAim ||= { x: 0, y: 0, start: performance.now(), from: Math.random() * 10000 };
    if (step) { keyAim.x = clamp(keyAim.x + step[0] * NUDGE, -1.1, 1.1); keyAim.y = clamp(keyAim.y + step[1] * NUDGE, -1.1, 1.1); surface.wake(); return; }
    const aim = keySight(performance.now());
    keyAim = null; released = null;
    send(aim.x, aim.y);
  });
  function keySight(now) {
    const [sx, sy] = sway(now - keyAim.start + 1500, keyAim.from);
    return { x: cx + (keyAim.x + sx) * R, y: cy + (keyAim.y + sy) * R };
  }

  // ---- drawing
  const gauge = (power) => drawGauge(g, { x: W - 30, top: cy + R * 1.2 + 26, height: Math.max(60, H - cy - R * 1.2 - 60) }, POWER, power, power && quality(power), text.power, getComputedStyle(canvas).color);
  const arrow = (tip, { power, angle }, frozen) => drawArrow(g, tip, angle, (40 + clamp(power / POWER.max, 0, 1) * 160) * k, COLORS[quality(power)], frozen);

  function drawHeld(now) {
    const last = hold.points.at(-1);
    const shot = flickNow(now);
    const tip = heldTip(shot, now);
    if (!shot || !hold.aim) { // it stays put during the flick
      const [sx, sy] = sway(now - hold.start, hold.from);
      const at = sightFor(last);
      hold.aim = { x: at.x + sx * R, y: at.y + sy * R };
    }
    hold.trail.push({ t: now, aim: hold.aim });
    if (hold.trail.length > 90) hold.trail.shift();
    drawSight(g, hold.aim);
    const before = hold.points.find((p) => now - p.t < 70) || last;
    lean = mix(lean, clamp((last.x - before.x) / 60, -0.35, 0.35), 0.25);
    if (shot) arrow(tip, shot);
    gauge(shot?.power || 0);
    drawDart(g, view.seat, tip.x, tip.y, size.held, { tilt: lean, shadow: 12, spin: 0.35 });
  }

  function drawFlight(now) {
    const { from, to, start, turn, seat } = flying;
    const p = clamp((now - start) / FLIGHT_MS, 0, 1);
    const at = (q) => {
      const e = 1 - (1 - q) ** 1.7; // fast out of the hand, slower far away
      return { x: mix(from.x, to.x, e), y: mix(from.y, to.y, e) - Math.sin(q * Math.PI) * R * 0.3, size: mix(size.held, size.stuck, e) };
    };
    if (!calm) {
      for (let i = 7; i > 0; i--) { // the streak behind it
        const q = p - i * 0.035;
        if (q <= 0) continue;
        const t = at(q);
        g.fillStyle = `rgba(255, 240, 200, ${0.24 - i * 0.03})`;
        g.beginPath(); g.arc(t.x, t.y + DART * t.size * 0.6, 7 * t.size, 0, 7); g.fill();
      }
    }
    const d = at(p);
    drawDart(g, seat, d.x, d.y, d.size, { tilt: mix(turn, turn * 0.4 + 0.12, p), squash: 1 - Math.sin(p * Math.PI) * 0.45, spin: p * 9, shadow: 4 + 26 * (1 - p) });
    if (p === 1) land(now);
  }

  function land(now) {
    const { x, y, turn, seat, points, name } = flying;
    shownDarts.push({ x, y, seat, tilt: turn * 0.4 + 0.12, at: now });
    popup = { x: clamp(cx + x * R, 60, W - 60), y: Math.max(56, cy + y * R), text: name, at: now };
    if (seat === view.seat && canVibrate) navigator.vibrate?.(points ? 15 : 40);
    flying = null;
    readyAt = now + 120;
    write();
  }
  let canVibrate = false; // browsers refuse before the first tap

  // Returns true while anything is still moving.
  function draw(now) {
    if (!view) return false;
    g.clearRect(0, 0, W, H);
    const hit = shownDarts.at(-1);
    const since = hit?.at ? now - hit.at : Infinity;
    g.save();
    if (!calm && since < 180) g.translate(Math.sin(since / 9) * 3 * (1 - since / 180), Math.cos(since / 11) * 3 * (1 - since / 180));
    if (tense) drawGlow(g, cx, cy, R);
    drawBoard(g, cx, cy, R);
    for (const d of shownDarts) {
      const age = d.at ? now - d.at : Infinity;
      const quiver = calm || age > 600 ? 0 : Math.sin(age / 16) * 0.16 * Math.exp(-age / 140);
      drawDart(g, d.seat, cx + d.x * R, cy + d.y * R, size.stuck, { tilt: d.tilt + quiver, squash: 0.8, spin: 0.35, shadow: 5 });
    }
    if (!calm && since < 350) {
      g.strokeStyle = `rgba(255, 224, 138, ${1 - since / 350})`; g.lineWidth = 3;
      g.beginPath(); g.arc(cx + hit.x * R, cy + hit.y * R, 6 + since / 9, 0, 7); g.stroke();
    }
    g.restore();

    let moving = since < 600;
    if (won && !calm && now - won < CHEER_MS) { // it may not have begun yet
      drawCheer(g, cx, cy, R, Math.max(0, now - won) / CHEER_MS);
      moving = true;
    }
    if (hold) { drawHeld(now); moving = true; } else {
      if (released) arrow(released.tip, released, true);
      if (canAct || released) gauge(released?.power || 0);
      if (flying) { drawFlight(now); moving = true; } else if (canAct) {
        const slide = calm ? 1 : clamp((now - readyAt) / 260, 0, 1);
        const rest = restTip();
        drawDart(g, view.seat, rest.x, rest.y + (1 - slide) ** 2 * H * 0.35, size.held, { shadow: 6, spin: 0.35 });
        if (slide < 1) moving = true;
        if (keyAim) { drawSight(g, keySight(now)); moving = true; }
      }
    }
    if (popup) {
      const age = now - popup.at;
      if (age > POPUP_MS) popup = null;
      else {
        drawPopup(g, popup.text, popup.x, popup.y - 34 - (calm ? 0 : Math.min(26, age / 8)), R * 0.24, Math.min(1, (POPUP_MS - age) / 300));
        moving = true;
      }
    }
    return moving;
  }

  // ---- words and numbers, which wait for the dart to land
  function write() {
    for (const seat of ['host', 'guest']) totals[seat].textContent = flying?.seat === seat ? flying.before : view.scores[seat];
    const darts = flying ? view.visit.darts.slice(0, -1) : view.visit.darts;
    const isDown = view.mode === 'countdown';
    const round = isDown ? Math.min(TURNS, view.turns[view.visit.seat] + (view.visit.over ? 0 : 1)) : Math.min(DARTS / VISIT, Math.floor(view.thrown[view.visit.seat] ? (view.thrown[view.visit.seat] - 1) / VISIT : 0) + 1);
    const wasExtra = !isDown && view.thrown[view.visit.seat] > DARTS;
    const extra = wasExtra || (isExtra(view) && !view.winner);
    middle.replaceChildren(
      h('small', {}, extra ? text.extra : text.round(round, isDown ? TURNS : DARTS / VISIT)),
      h('span', { class: `dart-visit ${view.visit.seat}` }, Array.from({ length: wasExtra ? 1 : VISIT }, (_, i) => h('i', {}, darts[i] ? String(darts[i].points) : '·'))),
    );
    if (hold) return;
    const last = released && !flying ? text[quality(released.power)] : '';
    const note = !isDown || flying || view.winner ? '' : view.visit.bust ? text.busted(names[view.visit.seat], view.visit.from)
      : view.visit.over && !view.scores[view.visit.seat] ? text.lastTurn(names[view.turn]) : canAct && view.thrown[view.seat] ? text.left(view.scores[view.seat]) : '';
    hint.textContent = note || last || (canAct && !view.thrown[view.seat] ? text.how : '');
  }

  return {
    update(next, info) {
      const before = view;
      view = next;
      const mine = canAct;
      canAct = info.canAct;
      names = info.names;
      tense = !!info.tense;
      if (!canAct) { hold = null; keyAim = null; }
      const thrown = view.thrown.host + view.thrown.guest;
      const seen = before ? before.thrown.host + before.thrown.guest : null;
      const toShown = (d) => ({ x: d.x / 1000, y: d.y / 1000, seat: view.visit.seat, tilt: 0.12, at: 0 });
      if (seen === null || thrown > seen + 1) { flying = null; shownDarts = view.visit.darts.map(toShown); } // opened, or caught up
      else if (thrown === seen + 1) {
        const { seat, darts } = view.visit;
        const { x, y, points } = darts.at(-1);
        const { times, number } = scoreAt(x, y);
        shownDarts = darts.slice(0, -1).map((d, i) => shownDarts[i] || toShown(d));
        if (darts.length === 1) shownDarts = [];
        if (!mine) released = null;
        canVibrate = mine;
        const to = { x: cx + (x / 1000) * R, y: cy + (y / 1000) * R };
        const from = released?.tip || restTip();
        flying = { from, to, x: x / 1000, y: y / 1000, seat, points, before: before.scores[seat], start: performance.now(), turn: clamp(Math.atan2(to.x - from.x, from.y - to.y), -0.6, 0.6), name: view.visit.bust ? text.bust : text.hit(number, times) };
      }
      write();
      surface.wake();
    },
    finish(winner) {
      won = performance.now() + 150; // once the last dart is in
      surface.wake();
      return Math.max(CHEER_MS, hop([totals[winner], totals[winner]], 420));
    },
    // Out of time: it goes where it's being aimed, if it's being aimed.
    lateMove() { const aim = hold?.aim || (keyAim && keySight(performance.now())); return aim ? moveTo(aim) : null; },
    destroy() { surface.destroy(); root.replaceChildren(); },
  };
}
