import test from 'node:test';
import assert from 'node:assert/strict';
import * as Darts from '../js/games/darts/rules.js';
import * as Gallery from '../js/games/shooting-gallery/rules.js';
import { chooseAiMove as dartsAi } from '../js/games/darts/ai.js';
import { planRound, computerWait } from '../js/games/shooting-gallery/ai.js';
import { seededRandom } from '../js/shell/rng.js';

const at = (n, r) => { const a = (Darts.ORDER.indexOf(n) * Math.PI) / 10; return [Math.round(Math.sin(a) * r), Math.round(-Math.cos(a) * r)]; };

test('Darts: every number scores single, double and treble', () => {
  for (const n of Darts.ORDER) {
    assert.deepEqual([300, 600, 800, 950, 1001].map((r) => Darts.scoreAt(...at(n, r)).points), [n, n * 3, n, n * 2, 0]);
  }
  assert.deepEqual([[0, 0], [50, 0], [51, 0], [0, -110]].map(([x, y]) => Darts.scoreAt(x, y).points), [50, 50, 25, 25]);
});

test('Darts: every spot on the board belongs to exactly one number', () => {
  for (let x = -1000; x <= 1000; x += 7) for (let y = -1000; y <= 1000; y += 7) if (x || y) assert.ok(Darts.numberAt(x, y), `${x}, ${y}`);
});

// Throws a list of points, 0, 20 or 60, by whoever's turn it is.
const SPOT = { 0: [1500, 0], 20: at(20, 300), 60: at(20, 600) };
const throwAll = (points) => points.reduce((s, p) => Darts.reduce(s, { type: 'dart', seat: s.turn, x: SPOT[p][0], y: SPOT[p][1] }), Darts.createState({ starter: 'host' }));

test('Darts: three rounds of three, taking turns', () => {
  assert.deepEqual([2, 3, 6, 17].map((n) => throwAll(Array(n).fill(20)).turn), ['host', 'guest', 'host', 'guest']);
  const s = throwAll([...Array(17).fill(20), 60]);
  assert.deepEqual([s.winner, Darts.result(s).detail], ['guest', '180–220']);
  const four = throwAll(Array(4).fill(20));
  assert.deepEqual([four.visit.seat, four.visit.darts.length], ['guest', 1]);
});

test('Darts: level scores get one extra dart each, up to three times', () => {
  const level = Array(18).fill(20);
  assert.deepEqual([throwAll(level).winner, throwAll(level).turn], [null, 'host']);
  assert.deepEqual([throwAll([...level, 60]).turn, throwAll([...level, 60]).winner], ['guest', null]);
  assert.equal(throwAll([...level, 60, 20]).winner, 'host');
  assert.equal(throwAll([...level, 20, 20, 0, 20]).winner, 'guest');
  assert.equal(throwAll([...level, 20, 20, 20, 20, 0, 0]).winner, 'draw');
});

test('Shooting Gallery: rounds are alike in value, and nothing overlaps on a shelf', () => {
  for (let seed = 0; seed < 200; seed++) {
    const list = Gallery.targetsFor(seed, seed % 4);
    const flipped = Gallery.targetsFor(seed, seed % 4, true);
    const facts = (l) => l.map(({ kind, from }) => `${kind}${from}`);
    assert.deepEqual(facts(flipped), facts(list), 'same values and timing');
    assert.ok(flipped.every((t, i) => t.way !== list[i].way), 'different paths');
    assert.equal(list.filter((t) => t.kind === 'star').length, 1);
    assert.ok(list.filter((t) => Gallery.placeOf(t, 0) !== null).length >= 3, 'busy from the start');
    assert.ok(list.length >= 14, `only ${list.length}`);
    for (const l of [list, flipped]) {
      for (let t = -1500; t < Gallery.RUN_MS; t += 100) {
        for (let lane = 0; lane < Gallery.LANES; lane++) {
          const xs = l.filter((x) => x.lane === lane).map((x) => Gallery.placeOf(x, t)).filter((x) => x !== null).sort((a, b) => a - b);
          xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] > 0.22, `too close in round ${seed}`));
        }
      }
    }
  }
});

const begin = (s) => Gallery.reduce(s, { type: 'start', seat: s.turn, at: null });
const fire = (s, id, t, seat = s.turn) => Gallery.reduce(s, { type: 'shot', seat, id, t, x: 500, y: 500 });
const when = (target) => Math.max(0, target.from) + 600;

test('Shooting Gallery: only possible shots count', () => {
  const start = Gallery.createState({ starter: 'host', random: seededRandom('g') });
  assert.equal(fire(start, Gallery.MISS, 500), start, 'not started');
  const s = begin(start);
  assert.equal(begin(s), s, 'started once only');
  assert.equal(fire(s, Gallery.MISS, 500, 'guest'), s, 'not your turn');
  const list = Gallery.listFor(s, s.run);
  const [can, bottle, star, duck] = ['can', 'bottle', 'star', 'duck'].map((kind) => list.find((x) => x.kind === kind && x.from > -1500));
  for (const [id, t] of [[star.id, star.from - 1], [can.id, 0.5], [can.id, -1], [999, 800], ['0', 800], [Gallery.MISS, Gallery.RUN_MS + 1]]) assert.equal(fire(s, id, t), s, `${id} at ${t}`);
  assert.equal(Gallery.reduce(s, { type: 'shot', seat: 'host', id: Gallery.MISS, t: 5, x: 1001, y: 0 }), s);
  assert.deepEqual([duck, can, bottle, star].map((x) => fire(s, x.id, when(x)).scores.host), [0, 10, 25, 50]);
  const one = fire(s, can.id, when(can));
  assert.equal(fire(one, can.id, when(can)), one, 'each falls once');
  assert.equal(fire(one, Gallery.MISS, when(can) - 1), one, 'not back in time');
  assert.deepEqual(Gallery.viewFor(one, 'guest').run.shots.length, 1, 'the other player sees it at once');
});

test('Shooting Gallery: six shots or time up ends a turn, four times each', () => {
  let s = begin(Gallery.createState({ starter: 'guest', random: seededRandom('r') }));
  for (let i = 0; i < Gallery.SHOTS; i++) { assert.equal(s.turn, 'guest'); s = fire(s, Gallery.MISS, i * 100); }
  assert.deepEqual([s.turn, s.run.over, s.rounds.guest], ['host', true, [0]]);
  s = begin(s);
  const can = Gallery.listFor(s, s.run).find((x) => x.kind === 'can' && x.from > -1500);
  s = Gallery.reduce(fire(s, can.id, when(can)), { type: 'done', seat: 'host' });
  assert.deepEqual([s.turn, s.rounds.host, Gallery.result(s)], ['guest', [10], null]);
  for (let i = 0; i < 6; i++) { const { turn } = s; s = Gallery.reduce(begin(s), { type: 'done', seat: turn }); }
  assert.deepEqual([Gallery.result(s), Gallery.activeSeats(s)], [{ winner: 'host', detail: '10–0' }, []]);
});

test('touch games: each difficulty is clearly better than the one below', () => {
  const average = (score) => Array.from({ length: 400 }, (_, i) => score(seededRandom(`l${i}`), i)).reduce((a, b) => a + b, 0) / 400;
  const levels = ['easy', 'normal', 'hard'];
  const darts = levels.map((level) => average((random) => Array.from({ length: 9 }, () => { const { x, y } = dartsAi({}, 'guest', level, random); return Darts.scoreAt(x, y).points; }).reduce((a, b) => a + b)));
  const gallery = levels.map((level) => average((random, seed) => {
    let s = begin(Gallery.createState({ starter: 'guest', random }));
    while (!Gallery.result(s)) {
      if (s.run.seat === 'guest') for (const shot of planRound(s, s.run, level)) s = Gallery.reduce(s, { type: 'shot', seat: 'guest', ...shot });
      if (!s.run.over) s = Gallery.reduce(s, { type: 'done', seat: s.turn });
      if (!Gallery.result(s)) s = begin(s);
    }
    return s.scores.guest;
  }));
  console.log('  averages, Easy to Hard: darts', darts.map(Math.round).join(', '), '· gallery', gallery.map(Math.round).join(', '));
  for (const [easy, normal, hard] of [darts, gallery]) assert.ok(normal > easy * 1.2 && hard > normal * 1.2);
});

test("Shooting Gallery: the computer's shots come one by one, when they're due", () => {
  const state = Gallery.createState({ starter: 'guest', random: seededRandom('w') });
  assert.ok(computerWait(state, 'guest', 'hard') > 500, 'time to see how your round ended');
  const running = (at) => Gallery.reduce(state, { type: 'start', seat: 'guest', at });
  const now = running(Date.now());
  const [first] = planRound(now, now.run, 'hard');
  const wait = computerWait(now, 'guest', 'hard');
  assert.ok(Math.abs(wait - Gallery.COUNTDOWN_MS - first.t) < 50, `${wait}`);
  assert.equal(computerWait(running(Date.now() - 60000), 'guest', 'hard'), 0, 'catches up after a break');
});
