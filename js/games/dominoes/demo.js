import { TILES } from './rules.js';

const id = (a, b) => TILES.findIndex(([x, y]) => x === a && y === b);
const play = (seat, a, b, end) => ({ type: 'tile', seat, tile: id(a, b), end });

export default {
  start(rules) {
    const hands = { host: [id(5, 6), id(1, 4), id(2, 3)], guest: [id(1, 6), id(0, 2), id(3, 3)] };
    const line = [{ tile: id(2, 5), a: 2, b: 5 }, { tile: id(5, 5), a: 5, b: 5 }];
    const used = [...hands.host, ...hands.guest, ...line.map((t) => t.tile)];
    return { ...rules.createState({ starter: 'host', random: () => 0 }), hands, line, first: 0, stock: TILES.map((_, tile) => tile).filter((tile) => !used.includes(tile)) };
  },
  steps: [
    { tap: `[data-tile="${id(5, 6)}"]`, event: play('host', 5, 6, 'right') },
    { event: play('guest', 1, 6, 'right') },
    { tap: `[data-tile="${id(1, 4)}"]`, event: play('host', 1, 4, 'right') },
  ],
};
