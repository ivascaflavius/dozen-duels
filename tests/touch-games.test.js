import test from 'node:test';
import assert from 'node:assert/strict';
import * as Darts from '../js/games/darts/rules.js';
import * as Gallery from '../js/games/shooting-gallery/rules.js';
import { chooseAiMove as dartsAi } from '../js/games/darts/ai.js';
import { chooseAiMove as galleryAi } from '../js/games/shooting-gallery/ai.js';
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

test('Shooting Gallery: runs are alike in value, and nothing overlaps on a shelf', () => {
  for (let seed = 0; seed < 200; seed++) {
    const list = Gallery.targetsFor(seed);
    const flipped = Gallery.targetsFor(seed, true);
    const facts = (l) => l.map(({ kind, from }) => `${kind}${from}`);
    assert.deepEqual(facts(flipped), facts(list), 'same values and timing');
    assert.ok(flipped.every((t, i) => t.way !== list[i].way), 'different paths');
    assert.equal(list.filter((t) => t.kind === 'star').length, 3);
    assert.ok(list.length >= 38, `only ${list.length}`);
    for (const l of [list, flipped]) {
      for (let t = 0; t < Gallery.RUN_MS; t += 100) {
        for (let lane = 0; lane < Gallery.LANES; lane++) {
          const xs = l.filter((x) => x.lane === lane).map((x) => Gallery.placeOf(x, t)).filter((x) => x !== null).sort((a, b) => a - b);
          xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] > 0.22, `too close in run ${seed}`));
        }
      }
    }
  }
});

test('Shooting Gallery: only possible scores are accepted', () => {
  let s = Gallery.createState({ starter: 'host', random: seededRandom('g') });
  const hits = (h) => ({ can: 0, bottle: 0, star: 0, duck: 0, ...h });
  const send = (state, score, h, seat = 'host') => Gallery.reduce(state, { type: 'score', seat, score, hits: hits(h) });
  assert.equal(send(s, 10, { can: 1 }), s, 'not started');
  s = Gallery.reduce(s, { type: 'ready', seat: 'host' });
  assert.equal(Gallery.reduce(s, { type: 'start', seat: 'host', at: 5 }), s, 'not while the other is still reading');
  assert.deepEqual(Gallery.activeSeats(s), ['guest']);
  s = Gallery.reduce(s, { type: 'ready', seat: 'guest' });
  s = Gallery.reduce(s, { type: 'start', seat: 'host', at: 5 });
  assert.equal(Gallery.reduce(s, { type: 'start', seat: 'host', at: 6 }), s, 'started once only');
  for (const [score, h] of [[20, { can: 1 }], [5, { can: 1 }], [500, { star: 10 }], [990, { can: 99 }], [-20, { duck: 1 }], [10, { can: 1.5 }]]) assert.equal(send(s, score, h), s, `${score}`);
  assert.equal(send(s, 0, { duck: 1 }).results.host.score, 0);
  assert.equal(send(s, 10, { can: 1, duck: 1 }).results.host.score, 10, 'the duck came first');
  const done = send(s, 60, { star: 1, can: 1 });
  assert.deepEqual([Gallery.result(done), Gallery.activeSeats(done)], [null, ['guest']]);
  const seen = Gallery.viewFor(done, 'guest');
  assert.deepEqual([seen.results.host, seen.rivalDone], [null, true], 'the score stays secret until both are in');
  const over = send(Gallery.reduce(done, { type: 'start', seat: 'guest', at: null }), 25, { bottle: 1 }, 'guest');
  assert.deepEqual(Gallery.result(over), { winner: 'host', detail: '60–25' });
});

test('Shooting Gallery: one after the other on a shared phone, both at once otherwise', () => {
  assert.deepEqual(Gallery.activeSeats(Gallery.createState({ starter: 'guest', options: { samePhone: true }, random: Math.random })), ['guest']);
  assert.equal(Gallery.activeSeats(Gallery.createState({ starter: 'guest', random: Math.random })).length, 2);
});

test('touch games: each difficulty is clearly better than the one below', () => {
  const average = (score) => Array.from({ length: 400 }, (_, i) => score(seededRandom(`l${i}`), i)).reduce((a, b) => a + b, 0) / 400;
  const levels = ['easy', 'normal', 'hard'];
  const darts = levels.map((level) => average((random) => Array.from({ length: 9 }, () => { const { x, y } = dartsAi({}, 'guest', level, random); return Darts.scoreAt(x, y).points; }).reduce((a, b) => a + b)));
  const gallery = levels.map((level) => average((random, seed) => galleryAi({ ready: { guest: true }, started: { guest: {} }, seed, flipped: false }, 'guest', level, random).score));
  console.log('  averages, Easy to Hard: darts', darts.map(Math.round).join(', '), '· gallery', gallery.map(Math.round).join(', '));
  for (const [easy, normal, hard] of [darts, gallery]) assert.ok(normal > easy * 1.2 && hard > normal * 1.2);
});
