import test from 'node:test';
import assert from 'node:assert/strict';
import * as Four from '../js/games/four-in-a-row/rules.js';
import * as Dots from '../js/games/dots-and-boxes/rules.js';
import * as Pig from '../js/games/pig/rules.js';
import * as Memory from '../js/games/memory-match/rules.js';
import { chooseAiMove as fourAi } from '../js/games/four-in-a-row/ai.js';

const run = (game, state, type, key, values) => values.reduce((s, value) => {
  const next = game.reduce(s, { type, seat: s.turn, [key]: value });
  assert.notEqual(next, s, `${value} refused`);
  return next;
}, state);

test('Four in a Row: lines in every direction win', () => {
  const start = Four.createState({ starter: 'host' });
  const cases = { across: [0, 0, 1, 1, 2, 2, 3], up: [0, 1, 0, 1, 0, 1, 0], diagonal: [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3] };
  for (const [name, cols] of Object.entries(cases)) assert.equal(Four.result(run(Four, start, 'drop', 'col', cols))?.winner, 'host', name);
  assert.equal(Four.LINES.length, 69);
});

test('Four in a Row: full columns are refused and a full board is a draw', () => {
  const s = run(Four, Four.createState({ starter: 'host' }), 'drop', 'col', [0, 0, 0, 0, 0, 0]);
  assert.equal(Four.reduce(s, { type: 'drop', seat: 'host', col: 0 }), s);
  const order = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 2, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 3, 4, 5, 4, 5, 5, 4, 5, 4, 4, 5, 4, 5, 6, 6, 6, 6, 6, 6];
  assert.equal(Four.result(run(Four, Four.createState({ starter: 'host' }), 'drop', 'col', order)).winner, 'draw');
});

test('Four in a Row: Normal and Hard take a win and block one', () => {
  const s = run(Four, Four.createState({ starter: 'host' }), 'drop', 'col', [0, 6, 0, 6, 0]);
  for (const level of ['normal', 'hard']) assert.equal(fourAi(Four.viewFor(s, 'guest'), 'guest', level, Math.random).col, 0);
});

test('Dots and Boxes: closing a box scores and moves again; one line can close two', () => {
  let s = run(Dots, Dots.createState({ starter: 'host' }), 'line', 'line', [0, 4, 20]);
  assert.equal(s.turn, 'guest');
  s = run(Dots, s, 'line', 'line', [21]);
  assert.deepEqual([s.boxes[0], s.turn, s.closed], ['guest', 'guest', 1]);
  s = run(Dots, Dots.createState({ starter: 'host' }), 'line', 'line', [0, 4, 20, 1, 5, 22, 21]);
  assert.deepEqual([Dots.countPoints(s, 'host'), s.turn], [2, 'host']);
});

test('Pig: a 1 loses the pot, and banking keeps it', () => {
  let s = run(Pig, Pig.createState({ starter: 'host' }), 'roll', 'die', [6, 5]);
  assert.equal(s.pot, 11);
  assert.deepEqual([run(Pig, s, 'roll', 'die', [1]).scores.host, run(Pig, s, 'roll', 'die', [1]).turn], [0, 'guest']);
  s = Pig.reduce(s, { type: 'bank', seat: 'host' });
  assert.deepEqual([s.scores.host, s.turn], [11, 'guest']);
});

test('Pig: both get equal turns, and a level score plays on', () => {
  const near = (host, guest, turn, pot) => ({ ...Pig.createState({ starter: 'host' }), scores: { host, guest }, turn, pot });
  const bank = (s) => Pig.reduce(s, { type: 'bank', seat: s.turn });
  let s = bank(near(45, 40, 'host', 6));
  assert.equal(s.winner, null);
  assert.ok(Pig.viewFor(s, 'guest').lastChance);
  assert.equal(bank({ ...s, pot: 12 }).winner, 'guest');
  assert.equal(Pig.reduce(s, { type: 'roll', seat: 'guest', die: 1 }).winner, 'host');
  s = bank({ ...s, pot: 11 }); // 51 each
  assert.deepEqual([s.winner, s.turn], [null, 'host']);
  assert.equal(bank(near(10, 45, 'guest', 5)).winner, 'guest', 'the second player needs no reply');
});

test('Memory Match: a match goes again, a miss passes, and the deck stays secret', () => {
  const start = Memory.createState({ starter: 'host', random: Math.random });
  const twin = start.deck.indexOf(start.deck[0], 1);
  const wrong = start.deck.findIndex((face) => face !== start.deck[0]);
  let s = run(Memory, start, 'flip', 'card', [0]);
  assert.equal(Memory.reduce(s, { type: 'flip', seat: 'host', card: 0 }), s);
  assert.deepEqual([run(Memory, s, 'flip', 'card', [wrong]).turn, run(Memory, s, 'flip', 'card', [twin]).turn], ['guest', 'host']);
  s = Memory.viewFor(s, 'guest');
  assert.equal(s.deck, undefined);
  assert.deepEqual(s.seen, [{ card: 0, face: start.deck[0] }]);
});
