import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/games/tic-tac-toe/rules.js';
import { createThrow, pick } from '../js/shell/throw.js';

const start = (options = {}) => T.createState({ starter: 'host', options, random: () => 0.9 });
const mark = (s, ...cells) => cells.reduce((state, cell) => {
  const next = T.reduce(state, { type: 'mark', seat: state.turn, cell });
  assert.notEqual(next, state, `cell ${cell} refused`);
  return next;
}, s);
const STARTER_WINS = [0, 3, 1, 4, 2];
const DRAW = [0, 1, 2, 4, 3, 5, 7, 6, 8];

test('each player starts one round, and two wins end it', () => {
  let s = mark(start(), ...STARTER_WINS);
  assert.deepEqual([s.round, s.turn, s.wins.host], [2, 'guest', 1]);
  s = mark(s, 0, 3, 1, 4, 8, 5); // the second player, host, wins
  assert.deepEqual(T.result(s), { winner: 'host', detail: '2–0' });
});

test('a level third round is started by the winner of a throw', () => {
  let s = mark(start(), ...STARTER_WINS, ...STARTER_WINS);
  assert.equal(s.phase, 'throw');
  assert.deepEqual(T.activeSeats(s), ['host', 'guest']);
  s = T.reduce(s, { type: 'throw', seat: 'guest', choice: 'paper' });
  assert.equal(T.viewFor(s, 'host').throw.picks.guest, null, 'the pick is hidden');
  assert.equal(T.viewFor(s, 'host').throw.otherReady, true);
  s = T.reduce(s, { type: 'throw', seat: 'host', choice: 'rock' });
  assert.deepEqual([s.phase, s.round, s.turn], ['play', 3, 'guest']);
});

test('on one phone a coin toss replaces the throw', () => {
  const s = mark(start({ samePhone: true }), ...STARTER_WINS, ...STARTER_WINS);
  assert.deepEqual([s.phase, s.round, s.turn], ['play', 3, 'guest']);
});

test('matching picks are thrown again', () => {
  const t = pick(pick(createThrow(), 'host', 'rock'), 'guest', 'rock');
  assert.deepEqual([t.attempt, t.winner, t.picks.host], [2, null, null]);
});

test('vanishing: the fourth mark removes the oldest, whose square stays closed that turn', () => {
  let s = mark(start({ mode: 'vanishing' }), 0, 1, 2, 3, 4, 5); // host 0 2 4, guest 1 3 5
  assert.equal(T.viewFor(s, 'guest').fading, 0);
  assert.equal(T.reduce(s, { type: 'mark', seat: 'host', cell: 0 }), s);
  s = mark(s, 7);
  assert.deepEqual(s.marks.host, [2, 4, 7]);
});

test('vanishing: a line using the oldest mark no longer counts', () => {
  const s = mark(start({ mode: 'vanishing' }), 0, 3, 1, 4, 8, 6, 2); // host had 0 1 8 and plays 2, losing 0
  assert.equal(s.round, 1);
});

test('vanishing: 40 marks is a drawn round', () => {
  const s = { ...start({ mode: 'vanishing' }), placed: 39 };
  assert.equal(mark(s, 4).lastRound.winner, null);
});

test('classic: marks stay, and three drawn rounds are a draw', () => {
  let s = mark(start({ mode: 'classic' }), ...DRAW, ...DRAW);
  s = T.reduce(T.reduce(s, { type: 'throw', seat: 'host', choice: 'rock' }), { type: 'throw', seat: 'guest', choice: 'scissors' });
  assert.equal(T.result(mark(s, ...DRAW)).winner, 'draw');
});
