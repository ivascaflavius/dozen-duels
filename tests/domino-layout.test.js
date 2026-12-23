import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, legalMoves, reduce } from '../js/games/dominoes/rules.js';
import { layOut } from '../js/games/dominoes/layout.js';
import { seededRandom, pickOne } from '../js/shell/rng.js';

const reach = ({ turn }) => (turn % 180 ? [0.5, 1] : [1, 0.5]);
// The middle of a tile's near or far half.
const half = (t, sign) => [t.x + sign * 0.5 * Math.round(Math.cos((t.turn * Math.PI) / 180)), t.y + sign * 0.5 * Math.round(Math.sin((t.turn * Math.PI) / 180))];

test('laid out dominoes never overlap, and matching halves always touch', () => {
  let longest = 0;
  for (let i = 0; i < 400; i++) {
    const random = seededRandom(`lay${i}`);
    let s = createState({ starter: 'host', random });
    while (!s.winner) s = reduce(s, { ...pickOne(legalMoves(s, s.turn), random), seat: s.turn });
    const placed = layOut(s.line, s.first);
    longest = Math.max(longest, placed.length);
    placed.forEach((a, n) => {
      for (const b of placed.slice(n + 1)) {
        const gap = Math.max(Math.abs(a.x - b.x) - reach(a)[0] - reach(b)[0], Math.abs(a.y - b.y) - reach(a)[1] - reach(b)[1]);
        assert.ok(gap > -0.001, `tiles ${a.tile} and ${b.tile} overlap in game ${i}`);
      }
      const next = placed[n + 1];
      if (!next) return;
      const out = half(a, n >= s.first ? 1 : -1);
      const into = half(next, n + 1 >= s.first ? -1 : 1);
      // Doubles lie crosswise, so their middle does the touching.
      const from = a.near === a.far ? [a.x, a.y] : out;
      const to = next.near === next.far ? [next.x, next.y] : into;
      assert.ok(Math.hypot(from[0] - to[0], from[1] - to[1]) <= 1.6, `a gap in game ${i}`);
    });
  }
  assert.ok(longest > 20, `longest line ${longest}`);
});
