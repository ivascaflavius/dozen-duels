// demo.js
// The animation on a quick help card: a finger playing a short script on a
// small copy of the real board, through the game's own rules and view.
//
// A game's demo.js gives { start(rules) -> state, steps }. A step is
//   { tap, event }          the finger goes to `tap` (a selector) and plays it
//   { tap, select: true }   it only picks up a piece
//   { event }               the other player's move
//   { act, event? }         act({ root, touch, wait }) moves the finger itself

import { h, drawing } from './dom.js';
import { T } from '../text.js';
import { reducedMotion } from './canvas.js';

const WIDTH = 340; // the board is laid out at this size, then shrunk to fit
const HEIGHT = 430;
const FIRST_MS = 700;
const MOVE_MS = 650;
const PRESS_MS = 260;
const REST_MS = 550;
const END_MS = 1700;
const VIEWER = 'host';
const names = { host: T.you, guest: T.setup.rivalDefault };

const FINGER = '<svg viewBox="0 0 40 52"><path d="M15 5a4.500 4.500 0 0 1 9 0v17l9.500 2.500c3 .8 4.500 3 4 6L35 44c-.6 4-3 6-7 6H18c-3 0-5-1-6.500-3.500L3 33c-1.500-2.500 1.500-5.500 4.500-4L15 34z" fill="#fff6e4" stroke="#3f2614" stroke-width="2.500" stroke-linejoin="round"/></svg>';

function stage(rules, scale, settings = {}, onMove = () => {}) {
  const root = h('div', { class: 'demo-board', style: `width:${WIDTH}px;height:${HEIGHT}px;transform:scale(${scale})` });
  const box = h('div', { class: 'demo-stage', style: `width:${WIDTH * scale}px;height:${HEIGHT * scale}px`, 'aria-hidden': 'true', inert: true }, root);
  let view = null;
  return {
    box,
    root,
    reset() {
      view?.destroy();
      view = rules.mount(root, { onMove, playSound() {}, settings });
    },
    show(state) {
      const canAct = !rules.result(state) && rules.activeSeats(state).includes(VIEWER);
      view.update(rules.viewFor(state, VIEWER), { canAct, names, history: [], bans: [], samePhone: false, online: false });
    },
    destroy() { view?.destroy(); },
  };
}

const play = (rules, state, { event }) => (event ? rules.reduce(state, event) : state);

// -> { el, destroy() }
export function createDemo(rules, demo) {
  return reducedMotion() ? stills(rules, demo) : film(rules, demo);
}

// Before, half way and after, side by side.
function stills(rules, demo) {
  const states = [demo.start(rules)];
  demo.steps.filter((step) => step.event).forEach((step) => states.push(play(rules, states.at(-1), step)));
  // A game with nothing to replay shows three moments of its own.
  const stages = (states.length > 1 ? [...new Set([0, Math.floor(states.length / 2), states.length - 1])] : [0, 0, 0]).map((i, n) => {
    const s = stage(rules, Math.min(0.3, (innerWidth - 60) / 1050), { still: n });
    s.reset();
    s.show(states[i]);
    return s;
  });
  return { el: h('div', { class: 'demo stills' }, stages.map((s) => s.box)), destroy: () => stages.forEach((s) => s.destroy()) };
}

function film(rules, demo) {
  const scale = Math.min(0.68, (innerHeight * 0.42) / HEIGHT);
  let state = null;
  // A game played for real, not from a script, makes its own moves.
  const s = stage(rules, scale, {}, (move) => {
    if (!demo.live || !live) return;
    state = rules.reduce(state, { ...move, seat: VIEWER });
    s.show(state);
  });
  const finger = drawing(FINGER, 'finger');
  s.box.append(finger);
  const el = h('div', { class: 'demo' }, s.box);
  let live = true;
  const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

  function pointAt(target) {
    const box = s.box.getBoundingClientRect();
    const spot = target.getBoundingClientRect();
    finger.style.left = `${spot.left - box.left + spot.width / 2}px`;
    finger.style.top = `${spot.top - box.top + spot.height / 2}px`;
  }

  // A finger that can hold and drag, for touch games.
  let held = null; // the element it's pressing
  let place = { x: 0, y: 0 }; // on the screen
  const send = (type) => held.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX: place.x, clientY: place.y }));
  const put = () => {
    const box = s.box.getBoundingClientRect();
    finger.style.left = `${place.x - box.left}px`;
    finger.style.top = `${place.y - box.top}px`;
  };
  const touch = {
    over: null,
    async move(el, x, y, ms) {
      finger.classList.add('on', 'steady');
      touch.over = el;
      const from = { ...place };
      const began = performance.now();
      for (let p = 0; p < 1 && live;) {
        p = Math.min(1, (performance.now() - began) / ms);
        const box = el.getBoundingClientRect();
        const to = { x: box.left + x * box.width, y: box.top + y * box.height };
        const eased = held ? p : p * p * (3 - 2 * p);
        place = { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased };
        put();
        if (held) send('pointermove');
        if (p < 1) await wait(16);
      }
    },
    down() { finger.classList.add('down'); held = touch.over; send('pointerdown'); },
    up() { finger.classList.remove('down'); if (held) send('pointerup'); held = null; },
  };

  async function run() {
    while (live) {
      s.reset();
      state = demo.start(rules);
      s.show(state);
      finger.classList.remove('on');
      const start = s.box.getBoundingClientRect();
      place = { x: start.left + start.width / 2, y: start.top + start.height * 0.9 };
      await wait(FIRST_MS);
      for (const step of demo.steps) {
        if (!live) return;
        if (step.act) {
          await step.act({ root: s.root, touch, wait });
          if (!live) return;
          state = play(rules, state, step);
          if (step.event) s.show(state);
          await wait(demo.restMs);
          continue;
        }
        const target = step.tap && s.root.querySelector(step.tap);
        if (target) {
          pointAt(target);
          finger.classList.add('on');
          await wait(MOVE_MS);
          finger.classList.add('down');
          await wait(PRESS_MS / 2);
          if (!live) return;
          if (step.select) target.click();
        } else {
          finger.classList.remove('on');
          await wait(REST_MS);
          if (!live) return;
        }
        state = play(rules, state, step);
        if (step.event) s.show(state);
        await wait(PRESS_MS / 2);
        finger.classList.remove('down');
        await wait(step.select ? 100 : REST_MS);
      }
      finger.classList.remove('on');
      await wait(demo.endMs ?? END_MS);
    }
  }
  run();
  return { el, destroy() { live = false; s.destroy(); } };
}
