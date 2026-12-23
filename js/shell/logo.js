// logo.js
// The X and O on the main menu. They drop in when the game opens, then do
// something small every few seconds, and jump when they're tapped. One logo is
// kept for good, so redrawing the menu never starts it over.

import { h, piece } from './dom.js';
import { reducedMotion } from './canvas.js';
import { playSound } from './audio.js';

const EVERY_MS = [6000, 10000];
const APART = 72; // from the middle of one to the middle of the other
const JUMP = [{ transform: 'none' }, { transform: 'scale(1.12, .84)', offset: 0.18 }, { transform: 'translateY(-26px) scale(.95, 1.07)', offset: 0.48 }, { transform: 'scale(1.1, .88)', offset: 0.8 }, { transform: 'none' }];

const hop = (el) => el.animate(JUMP, { duration: 520, easing: 'ease-in-out' });
const slide = (x, turn = 0) => `translateX(${x}px) rotate(${turn}deg)`;

// Each one ends where it began.
const MOMENTS = [
  ({ host, guest }) => { hop(host); guest.animate(JUMP, { duration: 520, delay: 180, easing: 'ease-in-out' }); },
  ({ host }) => host.animate([{ transform: 'none' }, { transform: 'rotate(-20deg)', offset: 0.2 }, { transform: 'rotate(380deg)', offset: 0.85 }, { transform: 'rotate(360deg)' }], { duration: 1000, easing: 'ease-in-out' }),
  // The O rolls off and comes back.
  ({ guest }) => guest.animate([{ transform: slide(0) }, { transform: slide(58, 190), offset: 0.45 }, { transform: slide(58, 190), offset: 0.55 }, { transform: slide(0) }], { duration: 1700, easing: 'ease-in-out' }),
  // They step back and bump into each other.
  ({ host, guest }) => [[host, 1], [guest, -1]].forEach(([el, way]) => el.animate([{ transform: 'none' }, { transform: slide(-20 * way, -10 * way), offset: 0.4 }, { transform: slide(6 * way, 5 * way), offset: 0.58 }, { transform: slide(-9 * way, -4 * way), offset: 0.75 }, { transform: 'none' }], { duration: 1100, easing: 'ease-in-out' })),
  // The O rolls over the X to the other side, and back again.
  ({ host, guest }) => {
    const over = Array.from({ length: 9 }, (_, i) => { const a = (Math.PI * i) / 8; return { transform: `translate(${((Math.cos(a) - 1) * APART) / 2}px, ${-Math.sin(a) * 50}px) rotate(${-45 * i}deg)`, offset: (i / 8) * 0.38 }; });
    const back = over.map(({ transform, offset }) => ({ transform, offset: 1 - offset })).reverse();
    guest.animate([...over, ...back], { duration: 2600, easing: 'linear' });
    host.animate([{ transform: slide(0) }, { transform: slide(APART), offset: 0.38 }, { transform: slide(APART), offset: 0.62 }, { transform: slide(0) }], { duration: 2600, easing: 'ease-in-out' });
  },
];

export function createLogo() {
  const pieces = { host: piece('host'), guest: piece('guest') };
  const el = h('div', { class: 'logo-pieces' }, pieces.host, pieces.guest);
  let last = -1;
  let begun = false;

  Object.values(pieces).forEach((p) => p.addEventListener('pointerdown', () => { playSound('place'); if (!reducedMotion()) hop(p); }));

  const busy = () => Object.values(pieces).some((p) => p.getAnimations().length);
  function moment() {
    // Not while it's out of sight or behind a dialog.
    if (el.isConnected && !document.hidden && !el.closest('[inert]') && !reducedMotion() && !busy()) {
      let next = Math.floor(Math.random() * (MOMENTS.length - 1));
      if (next >= last) next++; // never the same twice in a row
      if (last < 0) next = Math.min(next, MOMENTS.length - 1);
      last = next;
      MOMENTS[next](pieces);
    }
    wait();
  }
  const wait = () => setTimeout(moment, EVERY_MS[0] + Math.random() * (EVERY_MS[1] - EVERY_MS[0]));

  return {
    el,
    // The first time it's on screen.
    begin() {
      if (begun) return;
      begun = true;
      if (!reducedMotion()) {
        Object.values(pieces).forEach((p, i) => p.animate([
          { transform: `translateY(-130px) rotate(${i ? 70 : -70}deg)`, opacity: 0 }, { opacity: 1, offset: 0.3 },
          { transform: 'scale(1.14, .82)', offset: 0.6 }, { transform: 'translateY(-14px)', offset: 0.78 }, { transform: 'none' },
        ], { duration: 750, delay: 150 + i * 170, easing: 'ease-in', fill: 'backwards' }));
      }
      wait();
    },
  };
}
