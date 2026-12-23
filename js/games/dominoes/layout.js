// Where each tile of the line goes: the first in the middle, one arm running
// right and then down, the other left and then up, turning at the edges. Half
// a tile is one unit. Pure.

const HALF_WIDTH = 6; // the line turns this far from the middle
const isDouble = ({ a, b }) => a === b;

// One arm heading right and down. `turn` says which way a tile faces: 0 when
// its near half is on the left, 90 when it's at the top, 180 on the right.
function arm(tiles, start) {
  const placed = [];
  let front = start;
  let row = 0;
  let way = 1;
  let turned = false;
  for (const tile of tiles) {
    const across = isDouble(tile) && !turned; // doubles lie crosswise, except just after a corner
    const length = across ? 1 : 2;
    if (Math.abs(front + way * length) <= HALF_WIDTH - 1 || turned) {
      placed.push({ x: front + (way * length) / 2, y: row, turn: across ? 90 : way > 0 ? 0 : 180 });
      front += way * length;
      turned = false;
    } else {
      // Down the edge, then back the other way below.
      placed.push({ x: front + way / 2, y: row + 0.5, turn: 90 });
      row += 2;
      front += way;
      way = -way;
      turned = true;
    }
  }
  return placed;
}

// -> [{ tile, x, y, turn, near, far }], in line order. x and y are the middle.
export function layOut(line, first) {
  if (!line.length) return [];
  const middle = line[first];
  const edge = isDouble(middle) ? 0.5 : 1;
  const right = arm(line.slice(first + 1), edge);
  const left = arm(line.slice(0, first).reverse(), edge);
  return line.map((tile, i) => {
    if (i === first) return { tile: tile.tile, x: 0, y: 0, turn: isDouble(tile) ? 90 : 0, near: tile.a, far: tile.b };
    if (i > first) return { tile: tile.tile, ...right[i - first - 1], near: tile.a, far: tile.b };
    // The other arm is the same thing turned half way round.
    const { x, y, turn } = left[first - 1 - i];
    return { tile: tile.tile, x: -x, y: -y, turn: turn + 180, near: tile.b, far: tile.a };
  });
}

// The smallest frame around it all: [x, y, width, height].
export function frame(placed) {
  const reach = ({ turn }) => (turn % 180 ? [0.5, 1] : [1, 0.5]);
  const least = (get) => Math.min(...placed.map(get));
  const most = (get) => Math.max(...placed.map(get));
  const x = least((t) => t.x - reach(t)[0]);
  const y = least((t) => t.y - reach(t)[1]);
  return [x, y, most((t) => t.x + reach(t)[0]) - x, most((t) => t.y + reach(t)[1]) - y];
}
