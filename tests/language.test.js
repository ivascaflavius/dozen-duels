// Every language has to say the same things, in the same shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXTS, LANGUAGES, T, languageToOffer } from '../js/text.js';
import { GAMES, stylesOf } from '../js/games/index.js';

const { en, ro } = TEXTS;
// [path, value] for every phrase.
const flat = (v, path = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flat(x, path ? `${path}.${k}` : k)) : [[path, v]]);

test('English unless chosen otherwise, and offered once when the phone is set to another', () => {
  assert.equal(T, en);
  assert.deepEqual(Object.keys(LANGUAGES), Object.keys(TEXTS));
  assert.deepEqual([['ro-RO', 'en-US'], ['de-DE', 'ro'], ['en-GB', 'ro'], ['fr'], []].map((list) => languageToOffer(list)), ['ro', 'ro', null, null, null]);
});

for (const [code, text] of Object.entries(TEXTS)) {
  test(`${code}: has every phrase, and nothing extra`, () => {
    const shape = (t) => flat(t).map(([path, v]) => `${path} ${typeof v} ${typeof v === 'function' ? v.length : ''}`).sort();
    assert.deepEqual(shape(text), shape(en));
    for (const [path, v] of flat(text)) if (typeof v === 'string') assert.ok(v.trim() === v && v.length, path);
  });

  test(`${code}: help and hints are short enough to read at a glance`, () => {
    for (const { id } of GAMES) {
      for (const mode of stylesOf(id) || ['classic']) {
        const lines = text.help.lines[mode === 'classic' ? id : `${id}-${mode}`];
        assert.equal(lines.length, 3);
        for (const line of lines) assert.ok(line.length <= 115, `${line.length}: ${line}`);
        if (stylesOf(id)) assert.ok(text.styles[id][mode].hint.length <= 70, text.styles[id][mode].hint);
      }
    }
  });

  test(`${code}: phrases made from names and numbers come out whole`, () => {
    const people = ['name', 'winner', 'owner', 'game', 'pick', 'state'];
    for (const [path, v] of flat(text)) {
      if (typeof v !== 'function') continue;
      const params = String(v).match(/^\(([^)]*)\)/)[1].split(',').map((p) => p.trim());
      for (const name of [text.you, 'Ana']) for (const n of [0, 1, 2, 20]) {
        const sample = (p) => (people.includes(p) ? name : p === 'sunk' ? (n === 2 ? [3] : []) : p === 'times' ? Math.min(n, 3) : p === 'games' ? n + 2 : n);
        const said = params[0].startsWith('{') ? v({ day: 'd', won: n, you: 9, them: 3, lines: 'l', address: 'a', played: n }) : v(...params.map(sample));
        assert.ok(typeof said === 'string' && said.trim() && !/undefined|NaN|null|\[object|  /.test(said), `${path}: ${said}`);
      }
    }
  });
}

test('Romanian: counts take "de" from twenty on', () => {
  assert.deepEqual([1, 2, 19, 20, 21, 100, 101, 119, 120].map(ro.details.seconds), ['1 secundă', '2 secunde', '19 secunde', '20 de secunde', '21 de secunde', '100 de secunde', '101 secunde', '119 secunde', '120 de secunde']);
});

test('Romanian: speaks to you as you, and has the right letters', () => {
  const say = [(n) => ro.ban.picked(n, 'Darts'), (n) => ro.pig.bust(n, 7), (n) => ro.pig.banked(n, 7), (n) => ro.dominoes.drew(n, 2), ro.dominoes.passed, ro.ticTacToe.roundWon, ro.ticTacToe.tossed, ro.series.playedOn, ro.throw.won, ro.reversi.passed, ro.morris.taking, ro.game.turnOf, ro.gallery.turn, ro.result.forfeit.timeouts];
  for (const line of say) assert.ok(!/(^|\s)Tu\b/.test(line(ro.you)) && line('Ana').includes('Ana'), line(ro.you));
  // The old letters with a cedilla look wrong next to the others.
  for (const [path, v] of flat(ro)) assert.ok(!/[şţŞŢ]/.test(String(v)), path);
});

test('Romanian: nothing was left in English', () => {
  const same = flat(ro).filter(([path, v]) => typeof v === 'string' && v === path.split('.').reduce((o, k) => o[k], en)).map(([path]) => path);
  assert.deepEqual(same.sort(), ['games.darts.name', 'games.reversi.name', 'reactions.names.1', 'setup.levels.normal', 'throw.versus', 'title']);
});
