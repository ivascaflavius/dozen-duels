import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/games/sea-battle/rules.js';

const LAYOUT = [0, 1, 2, 3].map((y) => ({ x: 0, y, across: true })); // rows 0 to 3, from the left
const shoot = (s, seat, cell) => S.reduce(s, { type: 'shoot', seat, cell });
function ready() {
  const s = S.reduce(S.createState({ starter: 'host' }), { type: 'place', seat: 'guest', ships: LAYOUT });
  return S.reduce(s, { type: 'place', seat: 'host', ships: LAYOUT });
}

test('fleets must be on the board and not overlap, but may touch', () => {
  assert.ok(S.fleetCells(LAYOUT));
  assert.equal(S.fleetCells([{ x: 5, y: 0, across: true }, ...LAYOUT.slice(1)]), null);
  assert.equal(S.fleetCells([{ x: 0, y: 1, across: true }, ...LAYOUT.slice(1)]), null);
  assert.equal(S.fleetCells(LAYOUT.slice(1)), null);
});

test('placing works in either order and then the starter shoots', () => {
  assert.deepEqual([ready().phase, ready().turn], ['shoot', 'host']);
});

test('a hit shoots again, a miss passes the turn, a square is tried once', () => {
  let s = shoot(ready(), 'host', 0);
  assert.deepEqual([s.last.hit, s.turn], [true, 'host']);
  assert.equal(shoot(s, 'host', 0), s);
  assert.equal(shoot(s, 'guest', 0), s);
  s = shoot(s, 'host', 63);
  assert.deepEqual([s.last.hit, s.turn], [false, 'guest']);
});

test('sinking is announced and sinking all four wins', () => {
  let s = ready();
  for (const cell of [0, 1, 2, 3]) s = shoot(s, 'host', cell);
  assert.equal(s.last.sunk, 4);
  for (const cell of [8, 9, 10, 16, 17, 18, 24, 25]) s = shoot(s, 'host', cell);
  assert.equal(S.result(s).winner, 'host');
});

test("a player's view never gives away the other fleet", () => {
  const other = [{ x: 7, y: 4, across: false }, { x: 6, y: 4, across: false }, { x: 5, y: 4, across: false }, { x: 4, y: 4, across: false }];
  let a = S.reduce(S.createState({ starter: 'host' }), { type: 'place', seat: 'guest', ships: LAYOUT });
  let b = S.reduce(S.createState({ starter: 'host' }), { type: 'place', seat: 'guest', ships: other });
  assert.deepEqual(S.viewFor(a, 'host'), S.viewFor(b, 'host'));
  [a, b] = [a, b].map((s) => shoot(S.reduce(s, { type: 'place', seat: 'host', ships: LAYOUT }), 'host', 40)); // a miss on both
  assert.deepEqual(S.viewFor(a, 'host'), S.viewFor(b, 'host'));
});
