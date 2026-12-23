// demo.js
// The animation on a quick help card: a finger playing a short script on a
// small copy of the real board, through the game's own rules and view.
//
// A game's demo.js gives { start(rules) -> state, steps }. A step is
//   { tap, event }          the finger goes to `tap` (a selector) and plays it
//   { tap, select: true }   it only picks up a piece
//   { event }               the other player's move

import { h, drawing } from './dom.js';
import { T } from '../text.js';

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

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function stage(rules, scale) {
  const root = h('div', { class: 'demo-board', style: `width:${WIDTH}px;height:${HEIGHT}px;transform:scale(${scale})` });
  const box = h('div', { class: 'demo-stage', style: `width:${WIDTH * scale}px;height:${HEIGHT * scale}px`, 'aria-hidden': 'true', inert: true }, root);
  let view = null;
  return {
    box,
    root,
    reset() {
      view?.destroy();
      view = rules.mount(root, { onMove() {}, playSound() {}, settings: {} });
    },
    show(state) {
      const canAct = !rules.result(state) && rules.activeSeats(state).includes(VIEWER);
      view.update(rules.viewFor(state, VIEWER), { canAct, names, history: [], bans: [], samePhone: false });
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
  const stages = [...new Set([0, Math.floor(states.length / 2), states.length - 1])].map((i) => {
    const s = stage(rules, 0.3);
    s.reset();
    s.show(states[i]);
    return s;
  });
  return { el: h('div', { class: 'demo stills' }, stages.map((s) => s.box)), destroy: () => stages.forEach((s) => s.destroy()) };
}

function film(rules, demo) {
  const scale = Math.min(0.68, (innerHeight * 0.42) / HEIGHT);
  const s = stage(rules, scale);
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

  async function run() {
    while (live) {
      s.reset();
      let state = demo.start(rules);
      s.show(state);
      finger.classList.remove('on');
      await wait(FIRST_MS);
      for (const step of demo.steps) {
        if (!live) return;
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
      await wait(END_MS);
    }
  }
  run();
  return { el, destroy() { live = false; s.destroy(); } };
}
