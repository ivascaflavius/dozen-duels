// reactions.js
// A few faces to send during an online match. They pop up by the sender's
// name, and never touch the game or its clock.

import { h } from './dom.js';
import { T } from '../text.js';

export const FACES = ['👏', '😂', '😱', '😭', '😈', '🤝'];
const REST_MS = 1500; // between two of your own
const SHOW_MS = 2600;

export function createReactions({ send }) {
  const layer = h('div', { class: 'bubbles', role: 'status' });
  document.body.append(layer);
  const bubbles = {};
  let sentAt = 0;

  function drop(seat) {
    clearTimeout(bubbles[seat]?.timer);
    bubbles[seat]?.el.remove();
    delete bubbles[seat];
  }

  function show(seat, n) {
    const plate = document.querySelector(`.plate.${seat}`)?.getBoundingClientRect();
    if (!plate || !FACES[n]) return;
    drop(seat);
    const edge = seat === 'host' ? `left:${plate.left}px` : `right:${document.documentElement.clientWidth - plate.right}px`;
    const el = h('div', { class: `bubble ${seat}`, style: `top:${plate.bottom + 6}px;${edge}` }, h('span', {}, FACES[n]), h('b', {}, T.reactions.names[n]));
    layer.append(el);
    bubbles[seat] = { el, timer: setTimeout(() => drop(seat), SHOW_MS) };
  }

  return {
    show,
    row: (onSent = () => {}) => h('div', { class: 'faces', role: 'group', 'aria-label': T.reactions.title }, FACES.map((face, n) => h('button', {
      type: 'button', class: 'face', 'aria-label': T.reactions.names[n], onclick: () => {
        if (Date.now() - sentAt < REST_MS) return;
        sentAt = Date.now();
        layer.parentNode.classList.add('reacted');
        setTimeout(() => layer.parentNode.classList.remove('reacted'), REST_MS);
        send(n);
        onSent();
      },
    }, face))),
    clear() { Object.keys(bubbles).forEach(drop); },
  };
}
