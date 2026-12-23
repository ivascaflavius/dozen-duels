// finish.js
// The moment a game is won: pieces hop, get swept off the board or fall in a
// row, before the result comes up. Each returns how long it takes, in ms.
// With reduced motion they only fade.

import { reducedMotion } from './canvas.js';

const HOP_MS = 420;
const SPREAD_MS = 800; // a long row goes faster, so it never drags

const gapFor = (count, gap) => Math.min(gap, SPREAD_MS / Math.max(1, count));
const each = (els, gap, animate) => {
  const wait = gapFor(els.length, gap);
  els.forEach((el, i) => animate(el, i * wait, i));
  return els.length ? (els.length - 1) * wait : 0;
};

// One after another, each piece jumps for joy.
export function hop(els, gap = 160) {
  const frames = reducedMotion() ? [{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }]
    : [{ transform: 'none' }, { transform: 'translateY(-22%) scale(1.16)', offset: 0.4 }, { transform: 'translateY(4%) scale(.97)', offset: 0.75 }, { transform: 'none' }];
  return each(els, gap, (el, delay) => el.animate(frames, { duration: HOP_MS, delay, easing: 'ease-out' })) + HOP_MS;
}

// Off the board they go, and they stay off.
export function sweep(els, gap = 90) {
  const last = each(els, gap, (el, delay, i) => {
    const way = i % 2 ? 1 : -1;
    const frames = reducedMotion() ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ transform: 'none', opacity: 1 }, { transform: `translate(${way * 40}%, -45%) rotate(${way * 50}deg)`, opacity: 1, offset: 0.35 }, { transform: `translate(${way * 150}%, 190%) rotate(${way * 260}deg)`, opacity: 0 }];
    el.animate(frames, { duration: 620, delay, easing: 'ease-in', fill: 'forwards' });
  });
  return els.length ? last + 620 : 0;
}

// The losing side steps back.
export function dim(els) {
  els.forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0.35 }], { duration: 400, fill: 'forwards' }));
}

// Two scores race up from nothing, and the winner's jumps.
export function countUp(numbers, winnerEl, ms = 900) {
  if (reducedMotion()) return hop([winnerEl]);
  const start = performance.now();
  const goals = numbers.map((el) => Number(el.textContent));
  const tick = () => {
    const p = Math.min(1, (performance.now() - start) / ms);
    numbers.forEach((el, i) => { el.textContent = Math.round(goals[i] * (1 - (1 - p) ** 2)); });
    if (p < 1 && numbers[0].isConnected) requestAnimationFrame(tick);
    else { numbers.forEach((el, i) => { el.textContent = goals[i]; }); if (winnerEl.isConnected) hop([winnerEl]); }
  };
  tick();
  return ms + HOP_MS;
}
