// What a match is remembered for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../js/shell/match.js';
import { parseSnapshot } from '../js/shell/messages.js';
import { notesOf, matchNotes, pickNotes, NOTE_KINDS } from '../js/shell/highlights.js';
import { GAMES, loadGame, stylesOf } from '../js/games/index.js';
import { TEXTS } from '../js/text.js';
import { seededRandom } from '../js/shell/rng.js';

const rulesOf = {};
for (const { id } of GAMES) rulesOf[id] = await loadGame(id);
await loadGame('throw');

const playOut = (match, random) => {
  for (let i = 0; i < 2000 && !match.log.outcome(); i++) {
    const [seat] = match.log.activeSeats();
    match.log.play(seat, match.rules.prepare(match.state, seat, match.rules.timeoutMove(match.state, seat, random), random));
  }
  return match;
};
// Plays [seat, event] moves from a fresh state.
const notes = (id, options, moves, change = {}) => {
  const rules = rulesOf[id];
  const initial = { ...rules.createState({ starter: 'host', options, random: seededRandom('n') }), ...change };
  const entries = moves.map(([seat, event]) => ({ seat, event: { ...event, seat } }));
  const end = entries.reduce((s, { event }) => { const next = rules.reduce(s, event); assert.notEqual(next, s, JSON.stringify(event)); return next; }, initial);
  return notesOf(id, { rules, initial, entries }, rules.result(end).winner).map(({ kind, seat, n }) => [kind, seat, n]);
};

test('every game and style gives notes that both languages can say', () => {
  const seen = new Set();
  for (const { id } of GAMES) {
    for (const mode of stylesOf(id) || ['classic']) {
      for (let k = 0; k < 25; k++) {
        const random = seededRandom(`${id}${mode}${k}`);
        const match = playOut(Match.create({ mode: 'online', starter: random() < 0.5 ? 'host' : 'guest', gameId: id, options: { mode }, names: { host: 'A', guest: 'B' }, random }), random);
        const found = match.allNotes;
        assert.ok(found.length <= 2 && match.highlights().length === found.length);
        for (const note of found) {
          seen.add(note.kind);
          assert.ok(NOTE_KINDS.includes(note.kind) && ['host', 'guest'].includes(note.seat));
          assert.ok([note.n, note.m, note.weight].every((n) => Number.isInteger(n) && n >= 0), JSON.stringify(note));
        }
        assert.deepEqual(parseSnapshot({ ...match.toSnapshot(), notes: found }).notes, found, 'arrives whole');
      }
    }
  }
  for (const text of Object.values(TEXTS)) for (const kind of [...NOTE_KINDS, 'every', 'match']) assert.ok(text.highlights[kind], kind);
  assert.ok(seen.size > 12, [...seen].join());
});

test('Four in a Row: a quick win', () => {
  const moves = [0, 1, 0, 1, 0, 1, 0].map((col, i) => [i % 2 ? 'guest' : 'host', { type: 'drop', col }]);
  assert.deepEqual(notes('four-in-a-row', {}, moves), [['quick', 'host', 4]]);
});

test('Pig: a comeback counts only after equal turns, and a painful 1 is remembered', () => {
  const turn = (seat, ...dice) => [...dice.map((die) => [seat, { type: 'roll', die }]), ...(dice.at(-1) === 1 ? [] : [[seat, { type: 'bank' }]])];
  const moves = [...turn('host', 6, 6, 6, 6), ...turn('guest', 5, 5, 5, 1), ...turn('host', 6, 6, 6, 1), ...turn('guest', 6, 6, 6, 6, 6, 6, 6, 6, 3)];
  const found = notes('pig', {}, moves);
  assert.deepEqual(found.map(([kind, seat]) => [kind, seat]), [['bank', 'guest'], ['comeback', 'guest']]);
  assert.equal(found[1][2], 24);
  const ahead = [...turn('host', 6, 6, 6, 6, 6, 6, 6, 6, 5), ...turn('guest', 2)];
  assert.ok(!notes('pig', {}, ahead).some(([kind]) => kind === 'comeback'));
});

test('a match: what is shown is varied, and a comeback or a clean sweep comes first', () => {
  const won = (...winners) => winners.map((winner) => ({ winner }));
  assert.deepEqual(matchNotes(won('host', 'host', 'host'), 3, 'host').map((n) => n.kind), ['every']);
  assert.deepEqual(matchNotes(won('guest', 'guest', 'host', 'host', 'host'), 5, 'host').map((n) => [n.kind, n.n]), [['match', 6]]);
  assert.deepEqual(matchNotes(won('host', 'guest', 'host', 'host', 'host'), 5, 'host'), []);
  const note = (gameId, kind, weight) => ({ gameId, kind, weight });
  const picked = pickNotes([note('pig', 'bank', 60), note('pig', 'bust', 59), note('darts', 'comeback', 58), note('reversi', 'comeback', 57), note('reversi', 'flips', 40), note('checkers', 'jumps', 30)], { limit: 3 });
  assert.deepEqual(picked.map((n) => `${n.gameId} ${n.kind}`), ['pig bank', 'darts comeback', 'reversi flips']);
});

test('notes last through a whole match, saving included, and start again with the next', () => {
  const random = seededRandom('whole');
  let match = playOut(Match.create({ mode: 'online', format: 'playlist', starter: 'host', playlist: ['pig', 'darts', 'reversi', 'pig'], names: { host: 'A', guest: 'B' }, random }), random);
  while (!match.finished()) {
    const before = match.allNotes;
    match = Match.fromSnapshot(parseSnapshot(JSON.parse(JSON.stringify(Match.start(match.plan(random), random).toSnapshot()))));
    assert.deepEqual(match.allNotes, before);
    playOut(match, random);
  }
  assert.ok(match.highlights().length > 0 && match.highlights().length <= 3);
  assert.equal(match.planAgain({}, random).notes, null);
});

test('tension: never at the start, sometimes before the end, never after it', () => {
  for (const { id } of GAMES) {
    for (const mode of stylesOf(id) || ['classic']) {
      let tense = 0;
      for (let k = 0; k < 12; k++) {
        const random = seededRandom(`tense${id}${mode}${k}`);
        const { log, rules, state } = Match.create({ mode: 'online', starter: random() < 0.5 ? 'host' : 'guest', gameId: id, options: { mode }, names: { host: 'A', guest: 'B' }, random });
        assert.equal(rules.isTense(state), false, id);
        for (let i = 0; i < 2000 && !log.outcome(); i++) {
          const [seat] = log.activeSeats();
          log.play(seat, rules.prepare(log.state, seat, rules.timeoutMove(log.state, seat, random), random));
          if (rules.isTense(log.state)) tense++;
        }
        assert.equal(rules.isTense(log.state), false, id);
      }
      if (mode !== 'popout') assert.ok(tense > 0, `${id} ${mode}`); // random moves end those too soon
    }
  }
});

test('Four in a Row gives no hint that three are lined up', () => {
  const rules = rulesOf['four-in-a-row'];
  const s = [0, 6, 1, 6, 2].reduce((state, col, i) => rules.reduce(state, { type: 'drop', seat: i % 2 ? 'guest' : 'host', col }), rules.createState({ starter: 'host' }));
  assert.equal(rules.isTense(s), false);
  const popOut = rules.createState({ starter: 'host', options: { mode: 'popout' } });
  assert.deepEqual([69, 70].map((moves) => rules.isTense({ ...popOut, moves })), [false, true]);
});

test('notes from another phone are checked', () => {
  const random = seededRandom('bad');
  const snapshot = Match.create({ mode: 'online', starter: 'host', gameId: 'pig', names: { host: 'A', guest: 'B' }, random }).toSnapshot();
  const good = { gameId: 'pig', kind: 'bank', seat: 'host', n: 20, m: 0, weight: 50 };
  const list = [good, { ...good, kind: '<b>' }, { ...good, n: 'x' }, { ...good, gameId: 'nope' }, null, { ...good, seat: 'me' }];
  assert.deepEqual(parseSnapshot({ ...snapshot, notes: list }).notes, [good]);
  assert.equal(parseSnapshot({ ...snapshot, notes: 'x' }).notes, null);
});
