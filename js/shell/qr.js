// qr.js
// Draws a QR code on the phone, so the room code never goes to an outside
// service. Byte mode, error correction level L, versions 1 to 5 (up to 106
// characters), which is plenty for a join link.

const VERSIONS = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]]; // [data, correction] bytes

const EXP = [];
const LOG = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x = x << 1 ^ (x & 128 ? 0x11d : 0);
}
const multiply = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function correction(data, count) {
  let generator = [1];
  for (let i = 0; i < count; i++) {
    const next = Array(generator.length + 1).fill(0);
    generator.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= multiply(g, EXP[i]); });
    generator = next;
  }
  const rest = [...data, ...Array(count).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = rest[i];
    generator.forEach((g, j) => { rest[i + j] ^= multiply(g, factor); });
  }
  return rest.slice(data.length);
}

function encode(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const version = VERSIONS.findIndex(([size]) => bytes.length + 2 <= size) + 1;
  if (!version) throw new Error('Too long for a QR code');
  const [size, extra] = VERSIONS[version - 1];
  // 4 bits of mode, 8 of length, then the text and 4 bits of terminator.
  const nibbles = [4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap((b) => [b >> 4, b & 15]), 0];
  const data = [];
  for (let i = 0; i < nibbles.length; i += 2) data.push(nibbles[i] << 4 | nibbles[i + 1]);
  for (let pad = 0xec; data.length < size; pad ^= 0xec ^ 0x11) data.push(pad);
  return { version, words: [...data, ...correction(data, extra)] };
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
  (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
];

function build({ version, words }, mask) {
  const size = 17 + version * 4;
  const grid = Array.from({ length: size }, () => Array(size).fill(null));
  const set = (x, y, dark) => { if (x >= 0 && y >= 0 && x < size && y < size) grid[y][x] = dark; };
  const square = (cx, cy, radius, isDark) => {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) set(cx + dx, cy + dy, isDark(Math.max(Math.abs(dx), Math.abs(dy))));
    }
  };
  [[3, 3], [size - 4, 3], [3, size - 4]].forEach(([x, y]) => square(x, y, 4, (d) => d !== 2 && d !== 4));
  if (version > 1) square(size - 7, size - 7, 2, (d) => d !== 1);
  for (let i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }

  // Format: level L and the mask number, with its own error correction.
  let rest = (1 << 3 | mask) << 10;
  for (let i = 14; i >= 10; i--) if (rest >> i & 1) rest ^= 0x537 << (i - 10);
  const format = ((1 << 3 | mask) << 10 | rest) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const dark = !!(format >> i & 1);
    if (i < 6) set(8, i, dark);
    else if (i < 8) set(8, i + 1, dark);
    else if (i === 8) set(7, 8, dark);
    else set(14 - i, 8, dark);
    if (i < 8) set(size - 1 - i, 8, dark);
    else set(8, size - 15 + i, dark);
  }
  set(8, size - 8, true);

  let bit = 0;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const y = (right + 1 & 2) === 0 ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (grid[y][x] !== null) continue;
        const dark = !!(words[bit >> 3] >> (7 - (bit & 7)) & 1);
        grid[y][x] = dark !== MASKS[mask](x, y);
        bit++;
      }
    }
  }
  return grid;
}

// Lower is easier to scan: long runs, solid blocks and uneven shading cost.
function penalty(grid) {
  const size = grid.length;
  let score = 0;
  const lines = [...grid, ...grid.map((_, x) => grid.map((row) => row[x]))];
  for (const line of lines) {
    const text = line.map((d) => (d ? '1' : '0')).join('');
    for (const run of text.match(/0{5,}|1{5,}/g) || []) score += run.length - 2;
    score += 40 * (text.match(/(?=10111010000|00001011101)/g) || []).length;
  }
  for (let y = 1; y < size; y++) {
    for (let x = 1; x < size; x++) if (grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) score += 3;
  }
  const dark = grid.flat().filter(Boolean).length / (size * size);
  return score + 10 * Math.floor(Math.abs(dark - 0.5) * 20);
}

// Rows of true (dark) and false.
export function qrGrid(text) {
  const encoded = encode(text);
  return MASKS.map((_, mask) => build(encoded, mask)).reduce((a, b) => (penalty(b) < penalty(a) ? b : a));
}

// One SVG path, for a viewBox of size + 8 (a margin of 4 all round).
export function qrPath(grid) {
  return grid.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
}
