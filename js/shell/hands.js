// hands.js
// Rock Paper Scissors on screen, for Tic-Tac-Toe and for the match: both
// fists face each other, shake three times, open together and show who won.

import { h, drawing } from './dom.js';
import { labeled, styleSign } from './icons.js';
import { stylesOf } from '../games/index.js';
import { reducedMotion } from './canvas.js';
import { PICKS, FACE_OFF_MS } from './throw.js';
import { T } from '../text.js';

const SHAPES = { rock: '✊', paper: '✋', scissors: '✌️' };
const SHAKE_MS = 420;
const SHAKES = 3;
const SEATS = ['host', 'guest'];

// update({ title, score, throw, last, key, over, seat, names, canAct, covered })
//   throw:   one player's view of it        last: { picks, winner } or null
//   key:     changes with every finished throw, which is what plays the reveal
//   over:    nothing left to throw, so the result stays on screen
//   won:     (name) => what winning means, if not just that
//   covered: never show a pick before the reveal, on a shared phone
export function createThrowPanel({ onPick, playSound, onDone = () => {} }) {
  let now = null;
  let shown = null; // the key already played
  let timers = [];
  let busy = false;

  const title = h('p', { class: 'throw-title' });
  const score = h('p', { class: 'pips big-pips' });
  const sides = Object.fromEntries(SEATS.map((seat) => {
    const hand = h('div', { class: 'fist' });
    const name = h('b', {});
    const note = h('small', {});
    return [seat, { hand, name, note, el: h('div', { class: `side ${seat}` }, name, hand, note) }];
  }));
  const arena = h('div', { class: 'face-off' }, sides.host.el, h('span', { class: 'versus' }, T.throw.versus), sides.guest.el);
  const verdict = h('p', { class: 'verdict', 'aria-live': 'polite' });
  const buttons = PICKS.map((choice) => h('button', { class: 'hand', type: 'button', onclick: () => { if (!busy) onPick(choice); } }, drawing(SHAPES[choice]), T.throw.picks[choice]));
  const el = h('div', { class: 'throw' }, title, score, arena, verdict, h('div', { class: 'hands' }, buttons));

  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const stop = () => { timers.forEach(clearTimeout); timers = []; busy = false; };
  const setHand = (seat, choice) => { sides[seat].hand.replaceChildren(drawing(SHAPES[choice])); };
  const setState = (state) => { arena.className = `face-off ${state}`; };
  const allowPicks = (on) => buttons.forEach((b) => { b.disabled = !on; b.parentNode.classList.toggle('away', !on); });

  function reveal({ picks, winner }) {
    score.textContent = now.score || '';
    SEATS.forEach((seat) => {
      setHand(seat, picks[seat]);
      sides[seat].note.textContent = T.throw.picks[picks[seat]];
      sides[seat].el.classList.toggle('won', winner === seat);
      sides[seat].el.classList.toggle('lost', !!winner && winner !== seat);
    });
    setState(winner ? 'open' : 'open level');
    verdict.replaceChildren(h('b', {}, winner ? (now.won || T.throw.won)(now.names[winner]) : T.throw.level), ' ', winner ? T.throw.beats[picks[winner]] : T.throw.both(T.throw.picks[picks.host]));
  }

  function play(last) {
    stop();
    busy = true;
    allowPicks(false);
    SEATS.forEach((seat) => { setHand(seat, 'rock'); sides[seat].note.textContent = ''; sides[seat].el.classList.remove('won', 'lost', 'thinking'); });
    const shakes = reducedMotion() ? 0 : SHAKES;
    if (shakes) setState('shaking');
    for (let i = 0; i < shakes; i++) later(i * SHAKE_MS, () => { verdict.textContent = T.throw.count[i]; playSound('tap'); });
    later(shakes * SHAKE_MS, () => { reveal(last); playSound(last.winner ? 'capture' : 'draw'); });
    later(FACE_OFF_MS, () => { busy = false; rest(); onDone(); });
  }

  // Between throws: who has picked, and what happened last.
  function rest() {
    const { throw: t, last, seat, canAct, covered, over } = now;
    if (over && last) { allowPicks(false); reveal(last); return; }
    score.textContent = now.score || '';
    setState('');
    SEATS.forEach((side) => {
      const mine = side === seat;
      const ready = mine ? !!t.picks[side] : t.otherReady;
      setHand(side, mine && ready && !covered ? t.picks[side] : 'rock');
      sides[side].note.textContent = ready ? T.throw.ready : T.throw.choosing;
      sides[side].el.classList.remove('won', 'lost');
      sides[side].el.classList.toggle('thinking', !ready);
    });
    allowPicks(canAct);
    const waiting = !canAct && t.picks[seat];
    verdict.replaceChildren(waiting ? T.throw.picked : !last ? T.throw.pick : last.winner ? `${T.throw.beats[last.picks[last.winner]]} ${T.throw.won(now.names[last.winner])}` : T.throw.again(T.throw.picks[last.picks.host]));
  }

  return {
    el,
    get busy() { return busy; },
    update(next) {
      now = next;
      title.textContent = next.title;
      SEATS.forEach((seat) => { sides[seat].name.textContent = next.names[seat]; });
      const isNew = shown !== null && shown !== next.key;
      shown = next.key;
      if (isNew && next.last) play(next.last);
      else if (!busy) rest();
    },
    destroy: stop,
  };
}

// Asked of whoever picks a game with more than one style.
export const styleButtons = (gameId, onPick) => h('div', { class: 'styles' }, stylesOf(gameId).map((mode) => h('button', { class: 'btn', type: 'button', onclick: () => onPick(mode) },
  h('span', { class: 'style-name' }, labeled(styleSign(mode), T.styles[gameId][mode].name)), h('small', {}, T.styles[gameId][mode].hint))));
