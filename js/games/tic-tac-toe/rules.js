// Tic-Tac-Toe rules (SPEC 4.1). Best of three rounds; each player starts one,
// and a third is started by the winner of a throw (or a coin toss made when
// the game was created, on one phone).

import { createThrow, pick, waitingFor, throwViewFor, PICKS, FACE_OFF_MS } from '../../shell/throw.js';
import { pickOne } from '../../shell/rng.js';

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const MAX_MARKS = 3;
export const ROUND_LIMIT = 40; // marks placed in a vanishing round before it's a draw
export const RECAP_MS = 1700; // how long a finished round stays on screen
const ROUNDS = 3;
const SEATS = ['host', 'guest'];
const other = (seat) => (seat === 'host' ? 'guest' : 'host');

const freshRound = (starter) => ({ marks: { host: [], guest: [] }, placed: 0, turn: starter });

export function createState({ starter, options = {}, random }) {
  return {
    mode: options.mode === 'vanishing' ? 'vanishing' : 'classic',
    starter,
    coinToss: options.samePhone ? pickOne(SEATS, random) : null,
    phase: 'play', // play | throw | done
    round: 1,
    wins: { host: 0, guest: 0 },
    throw: null,
    lastRound: null, // { round, marks, line, winner }, so the finished board can be shown
    ...freshRound(starter),
  };
}

export function isValidState(s) {
  return !!s && ['classic', 'vanishing'].includes(s.mode) && SEATS.includes(s.starter)
    && (s.coinToss === null || SEATS.includes(s.coinToss))
    && JSON.stringify(s) === JSON.stringify({ ...createState({ starter: s.starter, options: { mode: s.mode } }), coinToss: s.coinToss });
}

export function activeSeats(s) {
  if (s.phase === 'play') return [s.turn];
  return s.phase === 'throw' ? waitingFor(s.throw) : [];
}

export const freeCells = (marks) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => !marks.host.includes(c) && !marks.guest.includes(c));

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  if (s.phase === 'throw') return PICKS.map((choice) => ({ type: 'throw', choice }));
  return freeCells(s.marks).map((cell) => ({ type: 'mark', cell }));
}

export const prepare = (s, seat, move) => ({ ...move, seat });

export const lineFor = (cells) => LINES.find((line) => line.every((c) => cells.includes(c))) || null;

// The marks after `seat` plays `cell`: in vanishing mode the oldest goes first.
export function place(marks, seat, cell, mode) {
  const mine = mode === 'vanishing' && marks[seat].length >= MAX_MARKS ? marks[seat].slice(1) : marks[seat];
  return { ...marks, [seat]: [...mine, cell] };
}

function endRound(s, marks, line, winner) {
  const wins = winner ? { ...s.wins, [winner]: s.wins[winner] + 1 } : s.wins;
  const next = { ...s, wins, marks, lastRound: { round: s.round, marks, line, winner } };
  if (s.round === ROUNDS || Math.max(wins.host, wins.guest) === 2) return { ...next, phase: 'done' };
  if (s.round === 1) return { ...next, round: 2, ...freshRound(other(s.starter)) };
  if (s.coinToss) return { ...next, round: 3, ...freshRound(s.coinToss) };
  return { ...next, round: 3, ...freshRound(null), phase: 'throw', throw: createThrow() };
}

export function reduce(s, event) {
  const { type, seat } = event || {};
  if (!activeSeats(s).includes(seat)) return s;
  if (type === 'throw' && s.phase === 'throw') {
    const t = pick(s.throw, seat, event.choice);
    if (t === s.throw) return s;
    return t.winner ? { ...s, throw: t, phase: 'play', turn: t.winner } : { ...s, throw: t };
  }
  if (type !== 'mark' || s.phase !== 'play' || !freeCells(s.marks).includes(event.cell)) return s;
  const marks = place(s.marks, seat, event.cell, s.mode);
  const placed = s.placed + 1;
  const line = lineFor(marks[seat]);
  if (line) return endRound({ ...s, placed }, marks, line, seat);
  if (placed >= ROUND_LIMIT || freeCells(marks).length === 0) return endRound({ ...s, placed }, marks, null, null);
  return { ...s, marks, placed, turn: other(seat) };
}

export function result(s) {
  if (s.phase !== 'done') return null;
  const { host, guest } = s.wins;
  return { winner: host === guest ? 'draw' : host > guest ? 'host' : 'guest', detail: `${host}–${guest}` };
}

export function viewFor(s, seat) {
  const { coinToss, ...rest } = s;
  // The mark that goes next time its owner plays.
  const fading = s.phase === 'play' && s.mode === 'vanishing' && s.marks[s.turn].length === MAX_MARKS ? s.marks[s.turn][0] : null;
  return { ...rest, seat, fading, throw: s.throw && throwViewFor(s.throw, seat), tossed: s.round === 3 && !!coinToss };
}

// Between rounds, the computer waits until you've seen how the last one ended.
export function computerWait(view) {
  const shown = view.placed || view.round === 1 || view.throw?.otherReady ? 0 : view.throw?.last ? FACE_OFF_MS : RECAP_MS;
  return shown + 700 + Math.random() * 500;
}

export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = (s, event) => (event.type === 'throw' ? 'tap' : 'place');

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => s.phase !== 'done' && s.round === ROUNDS;
