// Rock Paper Scissors between games: one throw for who starts the final game,
// or first to two for a match that ends level (SPEC 3.6).

import { createThrow, pick, waitingFor, throwViewFor, PICKS } from '../../throw.js';
import { pickOne } from '../../rng.js';
import { mount } from './view.js';

const SEATS = ['host', 'guest'];

const createState = ({ starter, options }) => ({ starter, target: options.target, wins: { host: 0, guest: 0 }, throw: createThrow(), last: null });
const isWon = (s) => Math.max(s.wins.host, s.wins.guest) >= s.target;
const activeSeats = (s) => (isWon(s) ? [] : waitingFor(s.throw).sort((a) => (a === s.starter ? -1 : 1)));

export default {
  id: 'throw',
  hasSecrets: true,
  passDelay: 350, // don't leave the pick on screen for long
  createState,
  isValidState: (s) => !!s && SEATS.includes(s.starter) && [1, 2].includes(s.target)
    && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter, options: { target: s.target } })),
  activeSeats,
  legalMoves: (s, seat) => (activeSeats(s).includes(seat) ? PICKS.map((choice) => ({ type: 'throw', choice })) : []),
  prepare: (s, seat, move) => ({ ...move, seat }),
  reduce(s, event) {
    if (event?.type !== 'throw' || !activeSeats(s).includes(event.seat)) return s;
    const t = pick(s.throw, event.seat, event.choice);
    if (t === s.throw) return s;
    if (t.winner) return { ...s, throw: createThrow(), wins: { ...s.wins, [t.winner]: s.wins[t.winner] + 1 }, last: { picks: t.picks, winner: t.winner } };
    return { ...s, throw: t, last: t.attempt > s.throw.attempt ? { picks: t.last, winner: null } : s.last };
  },
  result: (s) => (isWon(s) ? { winner: s.wins.host > s.wins.guest ? 'host' : 'guest', detail: '' } : null),
  viewFor: (s, seat) => ({ ...s, seat, throw: throwViewFor(s.throw, seat), done: isWon(s) }),
  timeoutMove: (s, seat, random) => ({ type: 'throw', choice: pickOne(PICKS, random) }),
  chooseAiMove: (view, seat, level, random) => ({ type: 'throw', choice: pickOne(PICKS, random) }),
  soundFor: () => 'tap',
  mount,
};
