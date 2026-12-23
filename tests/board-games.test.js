import test from 'node:test';
import assert from 'node:assert/strict';
import * as Reversi from '../js/games/reversi/rules.js';
import * as Checkers from '../js/games/checkers/rules.js';
import * as Morris from '../js/games/nine-mens-morris/rules.js';
import * as Dominoes from '../js/games/dominoes/rules.js';
import { chooseAiMove as checkersAi } from '../js/games/checkers/ai.js';
import { seededRandom, pickOne } from '../js/shell/rng.js';

// ---- Reversi
const perft = (s, depth) => (!depth || !s.turn ? 1 : Reversi.legalMoves(s, s.turn).reduce((sum, m) => sum + perft(Reversi.reduce(s, { ...m, seat: s.turn }), depth - 1), 0));

test('Reversi: the number of openings matches the published counts', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((d) => perft(Reversi.createState({ starter: 'host' }), d)), [4, 12, 56, 244, 1396, 8200]);
});

test('Reversi: a player with no move is passed, and the game ends when neither has one', () => {
  const row = (text) => [...text].map((c) => ({ h: 'host', g: 'guest' })[c] || null);
  const board = [...row('hg......'), ...Array(48).fill(null), ...row('hg......')];
  let s = { ...Reversi.createState({ starter: 'host' }), board };
  s = Reversi.reduce(s, { type: 'disc', seat: 'host', cell: 2 });
  assert.deepEqual([s.turn, s.passed], ['host', 'guest']);
  s = Reversi.reduce(s, { type: 'disc', seat: 'host', cell: 58 });
  assert.deepEqual([s.turn, Reversi.result(s)], [null, { winner: 'host', detail: '6–0' }]);
});

// ---- Checkers
const checkers = (men, turn = 'host') => ({ ...Checkers.createState({ starter: 'host' }), turn, seen: [], board: Array.from({ length: 64 }, (_, i) => men[i] || null) });
const jump = (s, from, to) => Checkers.reduce(s, { type: 'move', seat: s.turn, from, to });

test('Checkers: the number of openings matches the published counts', () => {
  // Published counts treat a whole chain as one move.
  const count = (s, depth) => (!depth ? 1 : Checkers.legalMoves(s, s.turn).reduce((sum, m) => {
    const next = Checkers.reduce(s, { ...m, seat: s.turn });
    return sum + (next.winner ? 1 : count(next, next.chain !== null ? depth : depth - 1));
  }, 0));
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((d) => count(Checkers.createState({ starter: 'host' }), d)), [7, 49, 302, 1469, 7361, 36768]);
});

test('Checkers: captures are compulsory and chains must be finished', () => {
  let s = checkers({ 42: 'h', 62: 'h', 33: 'g', 17: 'g', 1: 'g' });
  assert.deepEqual(Checkers.legalMoves(s, 'host'), [{ type: 'move', from: 42, to: 24 }]);
  s = jump(s, 42, 24);
  assert.deepEqual([s.turn, s.chain, s.board[33]], ['host', 24, null]);
  assert.equal(jump(s, 62, 53), s, 'only the jumping piece may go on');
  s = jump(s, 24, 10);
  assert.deepEqual([s.turn, s.chain], ['guest', null]);
});

test('Checkers: reaching the far row crowns and ends the turn', () => {
  const s = jump(checkers({ 19: 'h', 10: 'g', 12: 'g', 60: 'g', 30: 'g' }), 19, 1);
  assert.deepEqual([s.board[1], s.turn], ['H', 'guest']);
  const taken = jump(checkers({ 17: 'h', 10: 'g', 12: 'g', 56: 'g' }), 17, 3);
  assert.deepEqual([taken.board[3], taken.turn, taken.chain], ['H', 'guest', null]);
});

test('Checkers: no pieces or no moves loses, and three times the same is a draw', () => {
  assert.equal(jump(checkers({ 42: 'h', 33: 'g' }), 42, 24).winner, 'host');
  assert.equal(jump(checkers({ 24: 'g', 33: 'h', 49: 'h', 42: 'h' }), 49, 40).winner, 'host');
  let s = checkers({ 63: 'H', 0: 'G' });
  for (let i = 0; i < 20 && !s.winner; i++) s = s.turn === 'host' ? jump(s, s.board[63] ? 63 : 54, s.board[63] ? 54 : 63) : jump(s, s.board[0] ? 0 : 9, s.board[0] ? 9 : 0);
  assert.equal(s.winner, 'draw');
});

test('Checkers: with two captures to choose from, the computer takes the longer one', () => {
  const s = checkers({ 42: 'h', 33: 'g', 17: 'g', 35: 'g', 5: 'g' });
  assert.equal(Checkers.legalMoves(s, 'host').length, 2);
  for (const level of ['normal', 'hard']) assert.equal(checkersAi(Checkers.viewFor(s, 'host'), 'host', level, Math.random).to, 24);
});

// ---- Nine Men's Morris
const morris = (host, guest, extra = {}) => ({ ...Morris.createState({ starter: 'host' }), hand: { host: 0, guest: 0 }, board: Array.from({ length: 24 }, (_, p) => (host.includes(p) ? 'host' : guest.includes(p) ? 'guest' : null)), ...extra });
const go = (s, move) => Morris.reduce(s, { seat: s.turn, ...move });

test('Morris: both boards have the right mills and links', () => {
  for (const [size, mills, links] of [[24, 16, 32], [16, 8, 20]]) {
    const map = Morris.mapFor(Array(size));
    assert.equal(new Set(map.mills.map((m) => [...m].sort().join())).size, mills);
    assert.equal(map.nextTo.flat().length, links * 2);
    map.nextTo.forEach((list, p) => list.forEach((q) => assert.ok(map.nextTo[q].includes(p))));
  }
});

test('Morris: a mill takes one piece, not from a mill unless they all are', () => {
  let s = morris([0, 1, 3, 12], [8, 9, 10, 20]);
  s = go(s, { type: 'slide', from: 3, to: 2 });
  assert.deepEqual([s.turn, s.removing], ['host', true]);
  assert.deepEqual(Morris.legalMoves(s, 'host'), [{ type: 'remove', at: 20 }]);
  s = go(s, { type: 'remove', at: 20 });
  assert.deepEqual([s.turn, s.board[20], s.winner], ['guest', null, null]);
  s = go(morris([0, 1, 3, 12], [8, 9, 10]), { type: 'slide', from: 3, to: 2 });
  assert.equal(Morris.legalMoves(s, 'host').length, 3);
  assert.equal(go(s, { type: 'remove', at: 8 }).winner, 'host', 'down to two pieces');
});

test('Morris: three pieces fly, four only slide, and having no move loses', () => {
  assert.equal(Morris.legalMoves(morris([0, 1, 12], [8, 9, 20, 22]), 'host').length, 3 * 17);
  assert.deepEqual(Morris.legalMoves(morris([0, 2, 4, 6], [1, 3, 5, 9]), 'host').map((m) => m.to), [7, 7]);
  assert.equal(go(morris([0, 2, 4, 6, 15], [1, 3, 5, 9, 11]), { type: 'slide', from: 15, to: 7 }).winner, null);
  const stuck = go(morris([1, 3, 5, 15], [0, 2, 4, 6]), { type: 'slide', from: 15, to: 7 });
  assert.equal(stuck.winner, 'host');
});

// ---- Dominoes
test('Dominoes: tiles turn to fit, and drawing stops at the first that does', () => {
  const id = (a, b) => Dominoes.TILES.findIndex(([x, y]) => x === a && y === b);
  const start = Dominoes.createState({ starter: 'host', random: Math.random });
  let s = { ...start, hands: { host: [id(1, 5), id(0, 0)], guest: [id(2, 2), id(3, 4)] }, stock: [id(0, 2), id(0, 3), id(1, 6), id(6, 6)] };
  s = Dominoes.reduce(s, { type: 'tile', seat: 'host', tile: id(1, 5), end: 'right' });
  assert.deepEqual(Dominoes.legalMoves(s, 'guest'), [{ type: 'draw' }]);
  s = Dominoes.reduce(s, { type: 'draw', seat: 'guest' });
  assert.deepEqual([s.turn, s.last.count, s.stock.length], ['guest', 3, 1]);
  s = Dominoes.reduce(s, { type: 'tile', seat: 'guest', tile: id(1, 6), end: 'left' });
  assert.deepEqual([Dominoes.ends(s.line), s.first, s.missing.guest], [{ left: 6, right: 5 }, 1, [1, 5]]);
  s = Dominoes.reduce(s, { type: 'draw', seat: 'host' });
  s = Dominoes.reduce(s, { type: 'tile', seat: 'host', tile: id(6, 6), end: 'left' });
  assert.deepEqual([s.winner, Dominoes.result(s)], ['host', { winner: 'host', detail: '0–16' }], 'both blocked: fewest pips');
});

test('Dominoes: tiles never appear or vanish, what players lack is true, and hands stay secret', () => {
  for (let i = 0; i < 300; i++) {
    const random = seededRandom(`dom${i}`);
    let s = Dominoes.createState({ starter: 'host', random });
    while (!s.winner) {
      const all = [...s.hands.host, ...s.hands.guest, ...s.stock, ...s.line.map((t) => t.tile)];
      assert.equal(new Set(all).size, 28);
      s.line.slice(1).forEach((t, n) => assert.equal(t.a, s.line[n].b));
      for (const seat of ['host', 'guest']) {
        for (const n of s.missing[seat]) assert.ok(!s.hands[seat].some((t) => Dominoes.TILES[t].includes(n)), 'claimed a number they do have');
        const view = Dominoes.viewFor(s, seat);
        assert.deepEqual([view.hands, view.theirs, typeof view.stock], [undefined, null, 'number']);
      }
      s = Dominoes.reduce(s, { ...pickOne(Dominoes.legalMoves(s, s.turn), random), seat: s.turn });
    }
  }
});
