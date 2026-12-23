import { h } from '../../shell/dom.js';
import { T } from '../../text.js';
import { CARDS, countPairs } from './rules.js';

const text = T.memoryMatch;
const LOOK_MS = 1200; // how long two different cards stay up
const FACES = ['🍎', '🚗', '⭐', '🐟', '🌙', '🎈', '🌵', '⚓', '🔔', '☂️', '🦋', '🔑'];

export function mount(root, { onMove }) {
  let view = null;
  let info = null;
  let looking = null; // timer while a wrong pair is still up
  let seen = 0; // cards turned so far, to notice new ones
  const score = h('p', { class: 'pips big-pips' });
  const cards = Array.from({ length: CARDS }, (_, card) => h('button', { class: 'card', type: 'button', onclick: () => { if (!looking) onMove({ type: 'flip', card }); } }));
  root.append(h('div', { class: 'center-area' }, score, h('div', { class: 'cards' }, cards)));

  function draw() {
    const faces = new Map(view.seen.map(({ card, face }) => [card, face]));
    const up = new Set([view.open, ...(looking ? view.last?.cards || [] : [])]);
    score.textContent = text.score(countPairs(view.owners, 'host'), countPairs(view.owners, 'guest'));
    cards.forEach((el, card) => {
      const owner = view.owners[card];
      const shows = !!owner || up.has(card);
      const face = shows ? FACES[faces.get(card)] : '';
      if (el.textContent !== face) el.textContent = face;
      el.className = `card${shows ? ' up' : ''}${owner ? ` found ${owner}` : ''}`;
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
        if (!first && view.last && !view.last.matched) looking = setTimeout(() => { looking = null; draw(); }, LOOK_MS);
      }
      draw();
    },
    destroy() { clearTimeout(looking); root.replaceChildren(); },
  };
}
