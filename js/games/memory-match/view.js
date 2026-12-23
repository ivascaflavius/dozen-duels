import { h } from '../../shell/dom.js';
import { reducedMotion } from '../../shell/canvas.js';
import { hop, dim } from '../../shell/finish.js';
import { T } from '../../text.js';
import { CARDS, countPairs } from './rules.js';

const text = T.memoryMatch;
const LOOK_MS = 1200; // how long two different cards stay up
const SWAP_MS = 650; // and how long they take to change places, in Shuffle
const FACES = ['🍎', '🚗', '⭐', '🐟', '🌙', '🎈', '🌵', '⚓', '🔔', '☂️', '🦋', '🔑'];

export function mount(root, { onMove }) {
  let view = null;
  let info = null;
  let looking = null; // timer while a wrong pair is still up, or changing places
  let swapping = [];
  let seen = 0; // cards turned so far, to notice new ones
  const score = h('p', { class: 'pips big-pips' });
  const cards = Array.from({ length: CARDS }, (_, card) => h('button', { class: 'card', type: 'button', onclick: () => { if (!looking) onMove({ type: 'flip', card }); } }));
  const note = h('p', { class: 'hint', 'aria-live': 'polite' });
  root.append(h('div', { class: 'center-area' }, score, h('div', { class: 'cards inset' }, cards), note));

  // They're face down by now, and have already changed places in the rules:
  // each one starts from where the other is and slides home.
  function swap([a, b]) {
    const [from, to] = [a, b].map((card) => cards[card].getBoundingClientRect());
    const scale = from.width / cards[a].offsetWidth || 1; // smaller in the quick help
    const dx = (to.left - from.left) / scale;
    const dy = (to.top - from.top) / scale;
    const long = Math.hypot(dx, dy) || 1;
    // Around each other, not through.
    const curve = (x, y, way) => [{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${x / 2 + (dy / long) * 26 * way}px, ${y / 2 - (dx / long) * 26 * way}px) scale(1.1)` }, { transform: 'none' }];
    if (!reducedMotion()) {
      cards[a].animate(curve(dx, dy, 1), { duration: SWAP_MS, easing: 'ease-in-out' });
      cards[b].animate(curve(-dx, -dy, 1), { duration: SWAP_MS, easing: 'ease-in-out' });
    }
    swapping = [a, b];
    looking = setTimeout(() => { looking = null; swapping = []; draw(); }, SWAP_MS);
    draw();
  }

  function draw() {
    const faces = new Map(view.seen.map(({ card, face }) => [card, face]));
    const pair = (looking && !swapping.length && view.last?.cards) || [];
    const up = new Set([view.open, ...pair]);
    // Still shown where they were turned over, though they've already swapped.
    const placeOf = (card) => (view.last?.swapped && pair.includes(card) ? pair[1 - pair.indexOf(card)] : card);
    note.textContent = swapping.length ? text.swapped : '';
    note.hidden = view.mode !== 'shuffle';
    score.textContent = text.score(countPairs(view.owners, 'host'), countPairs(view.owners, 'guest'));
    cards.forEach((el, card) => {
      const owner = view.owners[card];
      const shows = !!owner || up.has(card);
      const face = shows ? FACES[faces.get(placeOf(card))] : '';
      if (el.textContent !== face) el.textContent = face;
      el.className = `card${shows ? ' up' : ''}${owner ? ` found ${owner}` : ''}${swapping.includes(card) ? ' swapping' : ''}`;
      el.disabled = !info.canAct || !!looking || shows;
      el.setAttribute('aria-label', shows ? `${text.card(card + 1)}, ${face}` : text.card(card + 1));
    });
  }

  return {
    update(next, nextInfo) {
      const first = !view;
      view = next;
      info = nextInfo;
      if (view.seen.length !== seen) {
        seen = view.seen.length;
        clearTimeout(looking);
        looking = null;
        swapping = [];
        const { last } = view;
        if (!first && last && !last.matched) looking = setTimeout(() => { looking = null; if (last.swapped) swap(last.cards); else draw(); }, LOOK_MS);
      }
      draw();
    },
    finish(winner) {
      const theirs = (isTheirs) => cards.filter((_, card) => (view.owners[card] === winner) === isTheirs);
      dim(theirs(false));
      return hop(theirs(true), 70);
    },
    destroy() { clearTimeout(looking); root.replaceChildren(); },
  };
}
