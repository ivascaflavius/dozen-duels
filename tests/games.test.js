// Checks that hold for every game in the list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, loadGame } from '../js/games/index.js';
import { GameLog } from '../js/shell/sync.js';
import { seededRandom, pickOne } from '../js/shell/rng.js';

const OPTIONS = { 'tic-tac-toe': [{ mode: 'vanishing' }, { mode: 'classic' }, { samePhone: true }], 'sea-battle': [{}] };
const copy = (v) => JSON.parse(JSON.stringify(v));

for (const { id } of GAMES) {
  const game = await loadGame(id);

  test(`${id}: random games finish, and two copies always match`, () => {
    for (let i = 0; i < 200; i++) {
      const random = seededRandom(`${id}${i}`);
      const initial = game.createState({ starter: i % 2 ? 'host' : 'guest', options: OPTIONS[id][i % OPTIONS[id].length], random });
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
    const state = game.createState({ starter: 'host', options: OPTIONS[id][0], random: Math.random });
    assert.ok(game.isValidState(copy(state)));
    for (const bad of [null, {}, { ...state, starter: 'x' }, { ...state, phase: 'done' }]) assert.ok(!game.isValidState(bad));
  });

  test(`${id}: nonsense events change nothing`, () => {
    const state = game.createState({ starter: 'host', options: OPTIONS[id][0], random: Math.random });
    for (const event of [null, {}, { type: 'mark' }, { type: 'mark', seat: 'host', cell: 99 }, { type: 'mark', seat: 'host', cell: '1' },
      { type: 'shoot', seat: 'host', cell: 3 }, { type: 'place', seat: 'host', ships: 'x' }, { type: 'place', seat: 'host', ships: [null, {}, 1, []] }]) {
      assert.equal(game.reduce(state, event), state);
    }
  });

  test(`${id}: Hard clearly beats Easy, using legal moves only`, () => {
    const total = 60;
    let hard = 0;
    let slowest = 0;
    for (let i = 0; i < total; i++) {
      const random = seededRandom(`ai${id}${i}`);
      const log = new GameLog(game, game.createState({ starter: i % 2 ? 'host' : 'guest', options: OPTIONS[id][0], random }));
      while (!log.outcome()) {
        const [seat] = log.activeSeats();
        const from = performance.now();
        const move = game.chooseAiMove(game.viewFor(log.state, seat), seat, seat === 'host' ? 'hard' : 'easy', random);
        slowest = Math.max(slowest, performance.now() - from);
        assert.ok(log.play(seat, game.prepare(log.state, seat, move, random)), 'illegal computer move');
      }
      if (log.outcome().winner === 'host') hard++;
    }
    console.log(`  ${id}: Hard won ${hard} of ${total}, slowest move ${slowest.toFixed(0)} ms`);
    assert.ok(hard / total > 0.75);
  });
}
