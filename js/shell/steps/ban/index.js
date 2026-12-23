// Before a Quick 5 or a Ten, each player secretly bans one game or skips
// (SPEC 3.2). Runs like a small game of its own, as choosing does.

import { isListed } from '../../../games/index.js';
import { pickOne } from '../../rng.js';
import { mount } from './view.js';

const SEATS = ['host', 'guest'];
export const SKIP = 'skip';

const createState = ({ starter, options }) => ({ starter, games: options.games, picks: { host: null, guest: null } });
const activeSeats = (s) => SEATS.filter((seat) => !s.picks[seat]).sort((a) => (a === s.starter ? -1 : 1));
const isDone = (s) => !activeSeats(s).length;

export default {
  id: 'ban',
  hasSecrets: true,
  passDelay: 350,
  createState,
  isValidState: (s) => !!s && SEATS.includes(s.starter) && Array.isArray(s.games) && s.games.length > 0 && s.games.every(isListed)
    && new Set(s.games).size === s.games.length && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter, options: { games: s.games } })),
  activeSeats,
  legalMoves: (s, seat) => (activeSeats(s).includes(seat) ? [SKIP, ...s.games].map((gameId) => ({ type: 'ban', gameId })) : []),
  prepare: (s, seat, move) => ({ ...move, seat }),
  reduce: (s, event) => (event?.type === 'ban' && activeSeats(s).includes(event.seat) && (event.gameId === SKIP || s.games.includes(event.gameId))
    ? { ...s, picks: { ...s.picks, [event.seat]: event.gameId } } : s),
  result: (s) => (isDone(s) ? { winner: s.starter, detail: '' } : null),
  viewFor(s, seat) {
    const rival = seat === 'host' ? 'guest' : 'host';
    return { ...s, seat, done: isDone(s), picks: isDone(s) ? s.picks : { ...s.picks, [rival]: null } };
  },
  timeoutMove: () => ({ type: 'ban', gameId: SKIP }),
  chooseAiMove: (view, seat, level, random) => ({ type: 'ban', gameId: pickOne(view.games, random) }),
  soundFor: () => 'tap',
  mount,
};
