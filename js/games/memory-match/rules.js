// Memory Match rules (SPEC 4.8). 24 cards, 12 pairs. In Shuffle, two cards that
// don't match swap places.

import { pickOne } from '../../shell/rng.js';

export const PAIRS = 12;
export const computerPause = (s) => (s.last?.swapped ? 2400 : 1500); // time to see the cards
export const CARDS = PAIRS * 2;
const SEATS = ['host', 'guest'];
const other = (seat) => (seat === 'host' ? 'guest' : 'host');

export function createState({ starter, options = {}, random }) {
  const deck = Array.from({ length: CARDS }, (_, i) => i % PAIRS);
  for (let i = CARDS - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  // open: the first card of a turn. last: the pair just turned.
  return { ...(options.mode === 'shuffle' && { mode: 'shuffle' }), starter, turn: starter, deck, owners: Array(CARDS).fill(null), open: null, last: null, flips: [] };
}

export function isValidState(s) {
  if (!s || !SEATS.includes(s.starter) || !Array.isArray(s.deck) || s.deck.length !== CARDS) return false;
  if (Array.from({ length: PAIRS }, (_, face) => s.deck.filter((f) => f === face).length).some((n) => n !== 2)) return false;
  return JSON.stringify(s) === JSON.stringify({ ...createState({ starter: s.starter, options: { mode: s.mode }, random: Math.random }), deck: s.deck });
}

const isOver = (s) => !s.owners.includes(null);
export const activeSeats = (s) => (isOver(s) ? [] : [s.turn]);

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  return s.owners.flatMap((owner, card) => (owner || card === s.open ? [] : [{ type: 'flip', card }]));
}

export const prepare = (s, seat, move) => ({ ...move, seat });

export function reduce(s, event) {
  const { type, seat, card } = event || {};
  if (type !== 'flip' || !activeSeats(s).includes(seat) || !Number.isInteger(card) || s.owners[card] !== null || card === s.open) return s;
  const flips = [...s.flips, card];
  if (s.open === null) return { ...s, flips, open: card, last: null };
  const matched = s.deck[card] === s.deck[s.open];
  const swapped = s.mode === 'shuffle' && !matched;
  // Every earlier sighting moves with its card, so what's known stays true.
  const after = (place) => (!swapped ? place : place === card ? s.open : place === s.open ? card : place);
  return {
    ...s,
    deck: swapped ? s.deck.map((_, place) => s.deck[after(place)]) : s.deck,
    flips: flips.map(after),
    open: null,
    last: { seat, cards: [s.open, card], matched, ...(swapped && { swapped }) },
    owners: matched ? s.owners.map((owner, i) => (i === card || i === s.open ? seat : owner)) : s.owners,
    turn: matched ? seat : other(seat),
  };
}

export const countPairs = (owners, seat) => owners.filter((owner) => owner === seat).length / 2;

export function result(s) {
  if (!isOver(s)) return null;
  const [host, guest] = SEATS.map((seat) => countPairs(s.owners, seat));
  return { winner: host === guest ? 'draw' : host > guest ? 'host' : 'guest', detail: `${host}–${guest}` };
}

// Only cards that have been turned are ever shown, as the order they were seen.
export function viewFor(s, seat) {
  const { deck, flips, ...rest } = s;
  return { ...rest, seat, seen: flips.map((card) => ({ card, face: deck[card] })) };
}

export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = (s) => (s.last?.matched ? 'capture' : 'flip');

// Whether it's nearly over, going only by what both players can see.
export function isTense(s) {
  const [least, most] = SEATS.map((seat) => countPairs(s.owners, seat)).sort((a, b) => a - b);
  return !isOver(s) && (most === PAIRS / 2 || least === PAIRS / 2 - 1);
}
