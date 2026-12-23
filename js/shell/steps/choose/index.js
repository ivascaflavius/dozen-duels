// Choosing the next game of a series. It runs like a small game of its own, so
// the timer, reconnecting and the computer all work without extra code.

import { GAMES, stylesOf, cleanStyle } from '../../../games/index.js';
import { pickOne } from '../../rng.js';
import { mount } from './view.js';

const SEATS = ['host', 'guest'];
const isListed = (id) => GAMES.some((game) => game.id === id);

const createState = ({ starter, options }) => ({ starter, available: options.available, picked: null, surprise: false });

// Some games come in two styles, and whoever picks one says which. A surprise
// is always Classic.
const styleOf = ({ gameId, mode }) => (mode && stylesOf(gameId) ? { mode: cleanStyle(gameId, mode) } : {});

const activeSeats = (s) => (s.picked ? [] : [s.starter]);

export default {
  id: 'choose',
  hasSecrets: false,
  createState,
  isValidState: (s) => !!s && SEATS.includes(s.starter) && Array.isArray(s.available) && s.available.length > 0
    && s.available.every(isListed) && new Set(s.available).size === s.available.length
    && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter, options: { available: s.available } })),
  activeSeats,
  legalMoves: (s, seat) => (activeSeats(s).includes(seat) ? s.available.map((gameId) => ({ type: 'choose', gameId })) : []),
  // A move without a game means "Surprise me".
  prepare: (s, seat, move, random) => ({ type: 'choose', seat, gameId: move.gameId || pickOne(s.available, random), surprise: !move.gameId, ...styleOf(move) }),
  reduce: (s, event) => (event?.type === 'choose' && activeSeats(s).includes(event.seat) && s.available.includes(event.gameId)
    ? { ...s, picked: event.gameId, surprise: event.surprise === true, ...styleOf(event) } : s),
  result: (s) => (s.picked ? { winner: s.starter, detail: '' } : null),
  viewFor: (s, seat) => ({ ...s, seat }),
  timeoutMove: () => ({ type: 'choose' }),
  chooseAiMove: () => ({ type: 'choose' }),
  soundFor: () => 'place',
  mount,
};
