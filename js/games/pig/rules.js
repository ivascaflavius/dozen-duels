// Pig rules (SPEC 4.7). First to 50, with equal turns.

export const TARGET = 50;
export const computerPause = 1000;
const SEATS = ['host', 'guest'];
const other = (seat) => (seat === 'host' ? 'guest' : 'host');

export function createState({ starter }) {
  // last: { seat, type: 'roll' | 'bust' | 'bank', die, points }
  return { starter, turn: starter, scores: { host: 0, guest: 0 }, pot: 0, rolls: 0, last: null, winner: null };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter }));

export const activeSeats = (s) => (s.winner ? [] : [s.turn]);

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  return s.pot ? [{ type: 'roll' }, { type: 'bank' }] : [{ type: 'roll' }];
}

export const prepare = (s, seat, move, random) => (move.type === 'roll' ? { type: 'roll', seat, die: 1 + Math.floor(random() * 6) } : { type: move.type, seat });

// The game can only end once both players have had the same number of turns.
function endTurn(s) {
  const { host, guest } = s.scores;
  const done = s.turn !== s.starter && Math.max(host, guest) >= TARGET && host !== guest;
  return { ...s, pot: 0, rolls: 0, turn: done ? s.turn : other(s.turn), winner: done ? (host > guest ? 'host' : 'guest') : null };
}

export function reduce(s, event) {
  const { type, seat, die } = event || {};
  if (!activeSeats(s).includes(seat)) return s;
  if (type === 'bank' && s.pot) {
    return endTurn({ ...s, scores: { ...s.scores, [seat]: s.scores[seat] + s.pot }, last: { seat, type, die: null, points: s.pot } });
  }
  if (type !== 'roll' || !Number.isInteger(die) || die < 1 || die > 6) return s;
  if (die === 1) return endTurn({ ...s, last: { seat, type: 'bust', die, points: s.pot } });
  return { ...s, pot: s.pot + die, rolls: s.rolls + 1, last: { seat, type, die, points: die } };
}

export const result = (s) => (s.winner ? { winner: s.winner, detail: `${s.scores.host}–${s.scores.guest}` } : null);

// True for the turn that answers a starter who has already reached the target.
export const isLastChance = (s) => !s.winner && s.turn !== s.starter && s.scores[s.starter] >= TARGET;

export const viewFor = (s, seat) => ({ ...s, seat, lastChance: isLastChance(s) });
export const timeoutMove = (s) => ({ type: s.pot ? 'bank' : 'roll' });
export const soundFor = (s) => ({ roll: 'dice', bust: 'bust', bank: 'bank' })[s.last.type];

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => !s.winner && Math.max(s.scores.host, s.scores.guest) >= TARGET - 10;
