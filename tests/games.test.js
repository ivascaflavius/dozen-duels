// Checks that hold for every game in the list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, STEPS, loadGame, stylesOf } from '../js/games/index.js';
import { GameLog } from '../js/shell/sync.js';
import { seededRandom, pickOne } from '../js/shell/rng.js';

const OPTIONS = {
  choose: [{ available: GAMES.map((g) => g.id) }, { available: ['pig'] }],
  throw: [{ target: 1 }, { target: 2 }],
  ban: [{ games: GAMES.map((g) => g.id) }],
};
const optionsFor = (id) => OPTIONS[id] || (stylesOf(id) ? [...stylesOf(id).map((mode) => ({ mode })), { samePhone: true }] : [{}]);
const nameOf = (id, { mode } = {}) => (mode && mode !== 'classic' ? `${id} ${mode}` : id);
// How often Hard should beat Easy. Pig is mostly luck, so it needs more games.
const STRENGTH = { reversi: { total: 20, share: 0.85 }, checkers: { total: 20, share: 0.85 }, 'nine-mens-morris': { total: 20, share: 0.85 }, dominoes: { total: 600, share: 0.55 }, pig: { total: 400, share: 0.6 }, 'four-in-a-row': { total: 24, share: 0.9 }, 'dots-and-boxes': { total: 24, share: 0.9 }, 'nine-mens-morris five': { total: 20, share: 0.8 }, 'checkers giveaway': { total: 20, share: 0.8 }, 'dots-and-boxes treasure': { total: 24, share: 0.85 }, 'four-in-a-row popout': { total: 16, share: 0.85 }, 'tic-tac-toe': { total: 60, share: 0.6 } };
const copy = (v) => JSON.parse(JSON.stringify(v));

for (const { id } of [...GAMES, ...STEPS]) {
  const game = await loadGame(id);

  test(`${id}: random games finish, and two copies always match`, () => {
    for (let i = 0; i < 200; i++) {
      const random = seededRandom(`${id}${i}`);
      const initial = game.createState({ starter: i % 2 ? 'host' : 'guest', options: optionsFor(id)[i % optionsFor(id).length], random });
      const a = new GameLog(game, initial);
      const b = new GameLog(game, copy(initial));
      let steps = 0;
      while (!a.outcome()) {
        assert.ok(++steps < 1000, 'never finished');
        const seat = pickOne(a.activeSeats(), random);
        const entry = a.play(seat, game.prepare(a.state, seat, game.timeoutMove(a.state, seat, random), random));
        assert.ok(entry, 'a legal move was refused');
        assert.equal(b.receive(copy(entry)), 'applied');
        assert.deepEqual(b.state, a.state);
      }
      assert.ok(['host', 'guest', 'draw'].includes(a.outcome().winner));
      assert.deepEqual(a.activeSeats(), []);
    }
  });

  test(`${id}: its own starting states are valid and altered ones aren't`, () => {
    for (const options of optionsFor(id)) {
      const state = game.createState({ starter: 'host', options, random: Math.random });
      assert.ok(game.isValidState(copy(state)));
      for (const bad of [null, {}, { ...state, starter: 'x' }, { ...state, extra: 1 }, { ...state, mode: 'nope' }]) assert.ok(!game.isValidState(bad));
    }
  });

  test(`${id}: nonsense events change nothing`, () => {
    for (const options of optionsFor(id)) for (const event of [null, {}, { type: 'mark' }, { type: 'mark', seat: 'host', cell: 99 }, { type: 'mark', seat: 'host', cell: '1' },
      { type: 'mark', seat: 'host', cell: -1 }, { type: 'drop', seat: 'host', col: 7 }, { type: 'drop', seat: 'host', col: '0' },
      { type: 'line', seat: 'host', line: 40 }, { type: 'flip', seat: 'host', card: 24 }, { type: 'roll', seat: 'host', die: 7 }, { type: 'bank', seat: 'host' },
      { type: 'choose', seat: 'host', gameId: 'nope' }, { type: 'ban', seat: 'host', gameId: 'nope' }, { type: 'disc', seat: 'host', cell: 0 },
      { type: 'move', seat: 'host', from: 40, to: 26 }, { type: 'slide', seat: 'host', from: 0, to: 1 }, { type: 'remove', seat: 'host', at: 0 }, { type: 'put', seat: 'host', to: 24 },
      { type: 'tile', seat: 'host', tile: 28, end: 'right' }, { type: 'draw', seat: 'host' }, { type: 'dart', seat: 'host', x: 0.5, y: 0 }, { type: 'dart', seat: 'host', x: 0, y: 2001 }, { type: 'dart', seat: 'host' },
      { type: 'start', seat: 'host', at: -1 }, { type: 'shot', seat: 'host', id: -1, t: 500, x: 0, y: 0 }, { type: 'done', seat: 'host' }, { type: 'throw', seat: 'host', choice: 'nope' }, { type: 'shoot', seat: 'host', cell: 3 }, { type: 'place', seat: 'host', ships: 'x' }, { type: 'place', seat: 'host', ships: [null, {}, 1, []] }, { type: 'pop', seat: 'host', col: 0 }, { type: 'pop', seat: 'host', col: -1 }, { type: 'salvo', seat: 'host', cells: [1, 2, 3, 4] }]) {
      const state = game.createState({ starter: 'host', options, random: Math.random });
      assert.equal(game.reduce(state, event), state);
    }
  });

  if (STEPS.some((step) => step.id === id)) continue;

  for (const options of stylesOf(id) ? stylesOf(id).map((mode) => ({ mode })) : [{}]) test(`${nameOf(id, options)}: Hard clearly beats Easy, using legal moves only`, () => {
    const { total, share } = STRENGTH[nameOf(id, options)] || { total: 60, share: 0.75 };
    let hard = 0;
    let slowest = 0;
    for (let i = 0; i < total; i++) {
      const random = seededRandom(`ai${id}${i}`);
      const log = new GameLog(game, game.createState({ starter: i % 2 ? 'host' : 'guest', options, random }));
      while (!log.outcome()) {
        const [seat] = log.activeSeats();
        const from = performance.now();
        const move = game.chooseAiMove(game.viewFor(log.state, seat), seat, seat === 'host' ? 'hard' : 'easy', random);
        slowest = Math.max(slowest, performance.now() - from);
        assert.ok(log.play(seat, game.prepare(log.state, seat, move, random)), 'illegal computer move');
      }
      if (log.outcome().winner === 'host') hard++;
    }
    console.log(`  ${nameOf(id, options)}: Hard won ${hard} of ${total}, slowest move ${slowest.toFixed(0)} ms`);
    assert.ok(hard / total > share);
  });
}
