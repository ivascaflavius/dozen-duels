// Dominoes rules (SPEC 4.9). A tile is a number from 0 to 27; TILES has its
// two halves.

import { pickOne } from '../../shell/rng.js';

const SEATS = ['host', 'guest'];
const HAND = 7;
const other = (seat) => (seat === 'host' ? 'guest' : 'host');

export const TILES = [];
for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) TILES.push([a, b]);
export const pips = (tiles) => tiles.reduce((sum, tile) => sum + TILES[tile][0] + TILES[tile][1], 0);

export function createState({ starter, random }) {
  const deck = TILES.map((_, tile) => tile);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {
    starter,
    turn: starter,
    hands: { host: deck.slice(0, HAND), guest: deck.slice(HAND, HAND * 2) },
    stock: deck.slice(HAND * 2),
    line: [], // { tile, a, b }: a faces left, b right
    first: 0, // where in the line the first tile is
    // Known from play: numbers each player can't have. `lacking` is what they
    // couldn't match when they last drew, certain once they've played.
    missing: { host: [], guest: [] },
    lacking: null,
    last: null, // { seat, type: 'tile' | 'draw', tile?, count?, passed? }
    winner: null,
  };
}

export function isValidState(s) {
  if (!s || !SEATS.includes(s.starter) || !Array.isArray(s.stock) || !Array.isArray(s.hands?.host) || !Array.isArray(s.hands?.guest)) return false;
  const all = [...s.hands.host, ...s.hands.guest, ...s.stock];
  if (all.length !== TILES.length || s.hands.host.length !== HAND || s.hands.guest.length !== HAND || TILES.some((_, tile) => !all.includes(tile))) return false;
  const fresh = createState({ starter: s.starter, random: Math.random });
  return JSON.stringify(s) === JSON.stringify({ ...fresh, hands: { host: s.hands.host, guest: s.hands.guest }, stock: s.stock });
}

export const ends = (line) => (line.length ? { left: line[0].a, right: line.at(-1).b } : null);

// Every way to play from a hand: { type: 'tile', tile, end }
export function plays(hand, line) {
  if (!line.length) return hand.map((tile) => ({ type: 'tile', tile, end: 'right' }));
  const open = ends(line);
  return hand.flatMap((tile) => ['left', 'right'].filter((end) => TILES[tile].includes(open[end])).map((end) => ({ type: 'tile', tile, end })));
}

export const activeSeats = (s) => (s.winner ? [] : [s.turn]);

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  const list = plays(s.hands[seat], s.line);
  return list.length ? list : [{ type: 'draw' }]; // a player who can neither play nor draw never gets the turn
}

export const prepare = (s, seat, move) => ({ ...move, seat });

// Hands the turn on, skipping anyone who can neither play nor draw.
function pass(s, seat) {
  const next = other(seat);
  const canGo = (who) => s.stock.length > 0 || plays(s.hands[who], s.line).length > 0;
  if (canGo(next)) return { ...s, turn: next };
  const { left, right } = ends(s.line);
  const passed = { ...s, missing: { ...s.missing, [next]: [...new Set([...s.missing[next], left, right])] }, last: { ...s.last, passed: next } };
  if (canGo(seat)) return { ...passed, turn: seat };
  const [host, guest] = SEATS.map((who) => pips(s.hands[who]));
  return { ...passed, winner: host === guest ? 'draw' : host < guest ? 'host' : 'guest' };
}

export function reduce(s, event) {
  const { type, seat, tile, end } = event || {};
  const legal = legalMoves(s, seat);
  if (type === 'draw' && legal[0]?.type === 'draw') {
    // One tap draws until something fits.
    const hand = [...s.hands[seat]];
    let count = 0;
    while (count < s.stock.length) {
      hand.push(s.stock[count++]);
      if (plays([hand.at(-1)], s.line).length) break;
    }
    const drawn = { ...s, hands: { ...s.hands, [seat]: hand }, stock: s.stock.slice(count), missing: { ...s.missing, [seat]: [] }, last: { seat, type, count } };
    const { left, right } = ends(s.line);
    if (plays(hand, s.line).length) return { ...drawn, lacking: { seat, numbers: [left, right] } };
    return pass({ ...drawn, missing: { ...s.missing, [seat]: [...new Set([left, right])] }, last: { ...drawn.last, passed: seat } }, seat);
  }
  if (type !== 'tile' || !legal.some((m) => m.type === type && m.tile === tile && m.end === end)) return s;
  const [x, y] = TILES[tile];
  const open = ends(s.line);
  let { line, first, missing } = s;
  if (!open) line = [{ tile, a: x, b: y }];
  else if (end === 'left') { line = [y === open.left ? { tile, a: x, b: y } : { tile, a: y, b: x }, ...line]; first++; } else line = [...line, x === open.right ? { tile, a: x, b: y } : { tile, a: y, b: x }];
  // They drew until one tile fitted and have now played it, so the rest don't.
  if (s.lacking?.seat === seat) missing = { ...missing, [seat]: [...new Set(s.lacking.numbers)] };
  const hand = s.hands[seat].filter((t) => t !== tile);
  const next = { ...s, line, first, missing, lacking: null, hands: { ...s.hands, [seat]: hand }, last: { seat, type, tile } };
  return hand.length ? pass(next, seat) : { ...next, winner: seat };
}

export const result = (s) => (s.winner ? { winner: s.winner, detail: `${pips(s.hands.host)}–${pips(s.hands.guest)}` } : null);

// The other hand and the stock are only ever counts, until the hand is over.
export function viewFor(s, seat) {
  const { hands, stock, ...rest } = s;
  return { ...rest, seat, hand: hands[seat], theirs: s.winner ? hands[other(seat)] : null, counts: { host: hands.host.length, guest: hands.guest.length }, stock: stock.length };
}

export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = (s, event) => (event.type === 'draw' ? 'flip' : 'place');

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => !s.winner && SEATS.some((seat) => s.hands[seat].length === 1);
