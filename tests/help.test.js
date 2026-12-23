import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, loadGame, loadDemo, stylesOf } from '../js/games/index.js';
import { T } from '../js/text.js';

for (const { id } of GAMES) {
  const rules = await loadGame(id);
  const script = await loadDemo(id);

  for (const [name, demo] of [[id, script], ...(stylesOf(id) || []).slice(1).map((mode) => [`${id}-${mode}`, script[mode]])]) test(`${name}: the quick help plays legal moves, briefly, and has its three lines`, () => {
    let state = demo.start(rules);
    if (name !== id) assert.equal(`${id}-${state.mode}`, name);
    let taps = 0;
    for (const step of demo.steps) {
      const mine = rules.activeSeats(state).includes('host');
      assert.equal(!!(step.tap || step.act), mine, 'the finger shows only your own moves');
      if (step.tap || step.act) taps++;
      if (step.select || (step.act && !step.event)) continue;
      assert.equal(step.event.seat, mine ? 'host' : 'guest');
      const next = rules.reduce(state, step.event);
      assert.notEqual(next, state, `illegal: ${JSON.stringify(step.event)}`);
      state = next;
    }
    assert.ok(taps >= 2 && demo.steps.length <= 5, 'five to eight seconds or so');
    assert.equal(T.help.lines[name].length, 3);
    assert.ok(T.help.lines[name].every((line) => line.length <= 115), 'short enough to read at a glance');
  });
}

test('every style has a name and a line about it', () => {
  for (const { id, styles } of GAMES.filter((g) => g.styles)) {
    assert.deepEqual(Object.keys(T.styles[id]), styles);
    assert.equal(styles[0], 'classic');
    for (const mode of styles) assert.ok(T.styles[id][mode].name && T.styles[id][mode].hint.length <= 70);
  }
});
