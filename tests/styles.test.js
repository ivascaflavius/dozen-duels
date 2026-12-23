// The second ways to play, one after the other.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Darts from '../js/games/darts/rules.js';
import * as Memory from '../js/games/memory-match/rules.js';
import * as Sea from '../js/games/sea-battle/rules.js';
import * as Four from '../js/games/four-in-a-row/rules.js';
import * as Checkers from '../js/games/checkers/rules.js';
import * as Morris from '../js/games/nine-mens-morris/rules.js';
import * as Dots from '../js/games/dots-and-boxes/rules.js';
import { chooseAiMove as checkersAi } from '../js/games/checkers/ai.js';
import { chooseAiMove as dotsAi } from '../js/games/dots-and-boxes/ai.js';
import { chooseAiMove as fourAi } from '../js/games/four-in-a-row/ai.js';
import { chooseAiMove as seaAi } from '../js/games/sea-battle/ai.js';

// ---- Countdown
const at = (n, r) => { const a = (Darts.ORDER.indexOf(n) * Math.PI) / 10; return [Math.round(Math.sin(a) * r), Math.round(-Math.cos(a) * r)]; };
const SPOTS = { 0: [1500, 0], 1: at(1, 300), 20: at(20, 300), 50: [0, 0], 60: at(20, 605) };
const throwAll = (points, s = Darts.createState({ starter: 'host', options: { mode: 'countdown' } })) => points.reduce((now, p) => {
  const next = Darts.reduce(now, { type: 'dart', seat: now.turn, x: SPOTS[p][0], y: SPOTS[p][1] });
  assert.notEqual(next, now);
  return next;
}, s);

test('Countdown: scores go down, and too many undoes the whole turn', () => {
  let s = throwAll([20, 20, 1]);
  assert.deepEqual([s.scores.host, s.turn, s.turns.host], [60, 'guest', 1]);
  s = throwAll([0, 0, 0, 20, 50], s);
  assert.deepEqual([s.scores.host, s.turn, s.visit.bust, s.visit.from], [60, 'guest', true, 60]);
  assert.equal(throwAll([1], s).visit.darts.length, 1, 'the next turn starts clean');
});

test('Countdown: the second player gets a last turn, then fewer darts wins', () => {
  const near = throwAll([20, 20, 1, 20, 20, 1]); // 60 each
  const host = throwAll([60], near);
  assert.deepEqual([host.scores.host, host.winner, host.turn], [0, null, 'guest']);
  assert.equal(throwAll([0, 0, 0], host).winner, 'host');
  assert.equal(throwAll([60], host).winner, 'draw');
  assert.equal(throwAll([0, 60], host).winner, 'host');
  assert.equal(throwAll([0, 0, 0, 60], near).winner, 'guest', 'the second to throw needs no answer');
});

test('Countdown: after eight turns each, the lowest score wins', () => {
  const misses = Array(47).fill(0);
  assert.equal(throwAll([...misses, 0]).winner, 'draw');
  assert.equal(throwAll([...misses, 1]).winner, 'guest');
});

// ---- Shuffle
test('Shuffle: two cards that differ swap places, and what was seen follows them', () => {
  const start = Memory.createState({ starter: 'host', options: { mode: 'shuffle' }, random: Math.random });
  const other = start.deck.findIndex((face) => face !== start.deck[0]);
  const flip = (s, card) => Memory.reduce(s, { type: 'flip', seat: s.turn, card });
  const s = flip(flip(start, 0), other);
  assert.deepEqual([s.deck[0], s.deck[other], s.turn], [start.deck[other], start.deck[0], 'guest']);
  assert.equal(s.last.swapped, true);
  for (const { card, face } of Memory.viewFor(s, 'guest').seen) assert.equal(s.deck[card], face);
  const twin = s.deck.findIndex((face, i) => i !== 0 && face === s.deck[0]);
  const matched = flip(flip(s, 0), twin);
  assert.deepEqual([matched.deck, matched.owners[0], matched.last.swapped], [s.deck, 'guest', undefined], 'a pair stays put');
});

// ---- Salvo
const LAYOUT = [0, 1, 2, 3].map((y) => ({ x: 0, y, across: true })); // rows 0 to 3, from the left
const salvo = (s, seat, cells) => Sea.reduce(s, { type: 'salvo', seat, cells });
const placed = () => ['host', 'guest'].reduce((s, seat) => Sea.reduce(s, { type: 'place', seat, ships: LAYOUT }), Sea.createState({ starter: 'guest', options: { mode: 'salvo' } }));
const ready = () => salvo(placed(), 'guest', [62, 63]); // the first salvo is only two

test('Salvo: each side still sees its last salvo after the reply', () => {
  const s = salvo(salvo(ready(), 'host', [0, 1, 2, 3]), 'guest', [59, 60, 61]);
  for (const seat of ['host', 'guest']) {
    const { last, previous } = Sea.viewFor(s, seat);
    assert.deepEqual([last.seat, previous.seat, previous.cells], ['guest', 'host', [0, 1, 2, 3]]);
  }
  assert.equal(s.previous.previous, undefined, 'only one back');
});

test('Salvo: one shot for each ship left, all at once', () => {
  const first = placed();
  assert.equal(salvo(first, 'guest', [60, 61, 62, 63]), first, 'the first is only two');
  const s = ready();
  for (const bad of [[0, 1, 2], [0, 1, 2, 3, 4], [0, 0, 1, 2], [0, 1, 2, 64], 'x', null]) assert.equal(salvo(s, 'host', bad), s);
  assert.equal(Sea.reduce(s, { type: 'shoot', seat: 'host', cell: 0 }), s);
  const hit = salvo(s, 'host', [0, 1, 2, 3]); // the whole ship of four
  assert.deepEqual([hit.last.hits, hit.last.sunk, hit.turn], [4, [4], 'guest'], 'hits earn nothing extra');
  assert.equal(salvo(hit, 'guest', [58, 59, 60, 61]), hit);
  const reply = salvo(hit, 'guest', [59, 60, 61]);
  assert.equal(reply.turn, 'host');
  assert.equal(salvo(reply, 'host', [0, 40, 41, 42]), reply, 'never the same square twice');
});

test('Salvo: sinking the last ship wins, and the view gives nothing away', () => {
  let s = ready();
  const rest = [0, 1, 2, 3, 8, 9, 10, 16, 17, 18, 24, 25];
  for (let i = 0; i < 12; i += 4) {
    s = salvo(s, 'host', rest.slice(i, i + 4));
    if (!Sea.result(s)) s = salvo(s, 'guest', Sea.legalMoves(s, 'guest', () => 0.99)[0].cells);
  }
  assert.equal(Sea.result(s).winner, 'host');
  const early = salvo(ready(), 'host', [40, 41, 42, 43]);
  assert.equal(Sea.viewFor(early, 'host').theirs.ships, null);
  assert.equal(seaAi(Sea.viewFor(early, 'guest'), 'guest', 'hard', Math.random).cells.length, 4);
});

// ---- Pop Out
const pops = (moves, s = Four.createState({ starter: 'host', options: { mode: 'popout' } })) => moves.reduce((now, move) => {
  const [type, col] = move < 0 ? ['pop', -move - 1] : ['drop', move];
  const next = Four.reduce(now, { type, col, seat: now.turn });
  assert.notEqual(next, now, `${type} ${col} refused`);
  return next;
}, s);

test('Pop Out: only your own disc comes out, and the column slides down', () => {
  const s = pops([0, 0, 0]);
  assert.equal(Four.reduce(s, { type: 'pop', col: 0, seat: 'guest' }), s);
  const out = pops([1, -1], s); // guest elsewhere, then the host's own
  assert.deepEqual([35, 28, 21].map((cell) => out.board[cell]), ['guest', 'host', null]);
  const classic = Four.reduce(Four.createState({ starter: 'host' }), { type: 'drop', col: 0, seat: 'host' });
  assert.equal(Four.reduce({ ...classic, turn: 'host' }, { type: 'pop', col: 0, seat: 'host' }).board[35], 'host', 'not in Classic');
});

test('Pop Out: a pop can win, for either player, and both at once goes to whoever popped', () => {
  const board = Array(42).fill(null);
  const put = (cells, seat) => cells.forEach((cell) => { board[cell] = seat; });
  put([36, 37, 38], 'host'); put([35, 28], 'host');
  const base = { ...Four.createState({ starter: 'host', options: { mode: 'popout' } }), moves: 10 };
  const pop = (b) => Four.reduce({ ...base, board: b }, { type: 'pop', col: 0, seat: 'host' });
  assert.equal(pop(board).winner, 'host');
  const theirs = board.map((owner, i) => ([36, 37, 38, 28].includes(i) ? 'guest' : owner));
  assert.equal(pop(theirs).winner, 'guest');
  const both = [...theirs]; [21, 29, 30, 31].forEach((cell) => { both[cell] = 'host'; });
  assert.equal(pop(both).winner, 'host');
});

test('Pop Out: it ends in a draw after 80 moves, and a full board can still be popped', () => {
  const s = { ...Four.createState({ starter: 'host', options: { mode: 'popout' } }), moves: Four.MOVE_LIMIT - 1 };
  assert.equal(pops([0], s).winner, 'draw');
  const order = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 2, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 3, 4, 5, 4, 5, 5, 4, 5, 4, 4, 5, 4, 5, 6, 6, 6, 6, 6, 6];
  const full = pops(order);
  assert.deepEqual([full.winner, Four.legalMoves(full, 'host').every(({ type }) => type === 'pop')], [null, true]);
});

test('Pop Out: the computer takes a win, by dropping or popping, and blocks one', () => {
  for (const level of ['normal', 'hard']) {
    assert.deepEqual(fourAi(Four.viewFor(pops([0, 6, 0, 6, 0, 5]), 'host'), 'host', level, Math.random), { type: 'drop', col: 0 });
    assert.deepEqual(fourAi(Four.viewFor(pops([3, 2, 2, 3, 2, 4, 4, 1, 1, 4, 3, 3]), 'host'), 'host', level, Math.random), { type: 'pop', col: 3 });
  }
});

// ---- Giveaway
const giveaway = (men, turn = 'host') => ({ ...Checkers.createState({ starter: 'host', options: { mode: 'giveaway' } }), turn, seen: [], board: Array.from({ length: 64 }, (_, i) => men[i] || null) });
const step = (s, from, to) => Checkers.reduce(s, { type: 'move', seat: s.turn, from, to });

test('Giveaway: losing your last piece, or having no move, wins', () => {
  let s = step(giveaway({ 46: 'h', 28: 'g', 1: 'g' }), 46, 37);
  assert.equal(s.winner, null);
  s = step(s, 28, 46);
  assert.deepEqual(Checkers.result(s), { winner: 'host', detail: '0–2' });
  assert.equal(step(giveaway({ 24: 'g', 33: 'h', 49: 'h', 42: 'h' }), 49, 40).winner, 'guest', 'blocked');
});

test('Giveaway: when nobody gets anywhere, fewer pieces wins', () => {
  const shuffle = (s) => { for (let i = 0; i < 20 && !s.winner; i++) for (const [from, to] of [[63, 54], [0, 9], [54, 63], [9, 0]]) if (!s.winner) s = step(s, from, to); return s; };
  assert.equal(shuffle(giveaway({ 63: 'H', 0: 'G', 5: 'g' })).winner, 'host');
  assert.equal(shuffle(giveaway({ 63: 'H', 0: 'G' })).winner, 'draw');
});

test('Giveaway: the computer offers its last piece', () => {
  const s = giveaway({ 44: 'h', 28: 'g', 1: 'g', 3: 'g' });
  for (const level of ['normal', 'hard']) assert.ok([35, 37].includes(checkersAi(Checkers.viewFor(s, 'host'), 'host', level, Math.random).to));
});

// ---- Five Men's
test('Five Men’s: 16 points, five pieces each, and three can’t fly', () => {
  const fresh = Morris.createState({ starter: 'host', options: { mode: 'five' } });
  assert.deepEqual([fresh.board.length, fresh.hand], [16, { host: 5, guest: 5 }]);
  const s = { ...fresh, hand: { host: 0, guest: 0 }, board: fresh.board.map((_, p) => ([0, 1, 3].includes(p) ? 'host' : [5, 6, 12].includes(p) ? 'guest' : null)) };
  assert.ok(Morris.legalMoves(s, 'host').every((m) => Morris.mapFor(s.board).nextTo[m.from].includes(m.to)));
  const mill = Morris.reduce(s, { type: 'slide', seat: 'host', from: 3, to: 2 });
  assert.equal(mill.removing, true);
  assert.equal(Morris.reduce(mill, { type: 'remove', seat: 'host', at: 12 }).winner, 'host');
});

// ---- Treasure
test('Treasure: three boxes are worth three, and a match can’t start with others', () => {
  const fresh = Dots.createState({ starter: 'host', options: { mode: 'treasure' }, random: () => 0 });
  assert.deepEqual(fresh.treasures, [0, 1, 2]);
  let s = fresh;
  for (const line of [0, 4, 20, 21]) s = Dots.reduce(s, { type: 'line', seat: s.turn, line });
  assert.deepEqual([Dots.countPoints(s, 'host') + Dots.countPoints(s, 'guest'), s.closed], [3, 1]);
  for (const treasures of [undefined, [0, 1], [0, 0, 1], [2, 1, 0], [0, 1, 16], [0, 1, '2']]) assert.ok(!Dots.isValidState({ ...fresh, treasures }));
  assert.ok(!Dots.isValidState({ ...Dots.createState({ starter: 'host' }), treasures: [0, 1, 2] }));
});

test('Treasure: the computer goes for the gold when it must choose', () => {
  // Only two boxes are left, each needing two lines. Opening the plain one loses less.
  const lines = Array(40).fill('host');
  const [a, b] = [0, 15].map((box) => Dots.BOX_LINES[box]);
  a.slice(0, 1).concat(a[2], b[1], b[3]).forEach((line) => { lines[line] = null; });
  const line = dotsAi({ lines, treasures: [0, 5, 6] }, 'guest', 'hard', Math.random).line;
  assert.ok(b.includes(line), `${line}`);
});
