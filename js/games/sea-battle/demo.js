// Two hits, the second sinking a ship, then a miss and their reply.
const shoot = (seat, cell) => ({ type: 'shoot', seat, cell });
const FLEET = [{ x: 1, y: 6, across: true }, { x: 6, y: 1, across: false }, { x: 1, y: 1, across: true }, { x: 3, y: 3, across: true }];

export default {
  start: (rules) => ['host', 'guest'].reduce((s, seat) => rules.reduce(s, { type: 'place', seat, ships: FLEET }), rules.createState({ starter: 'host' })),
  steps: [
    { tap: '.theirs .square:nth-of-type(28)', event: shoot('host', 27) },
    { tap: '.theirs .square:nth-of-type(29)', event: shoot('host', 28) },
    { tap: '.theirs .square:nth-of-type(19)', event: shoot('host', 18) },
    { event: shoot('guest', 50) },
  ],
  // Four at once, then theirs.
  salvo: {
    start: (rules) => ['host', 'guest'].reduce((s, seat) => rules.reduce(s, { type: 'place', seat, ships: FLEET }), rules.createState({ starter: 'guest', options: { mode: 'salvo' } })),
    steps: [
      { event: { type: 'salvo', seat: 'guest', cells: [50, 21] } },
      ...[20, 28, 43].map((cell) => ({ tap: `.theirs .square:nth-of-type(${cell + 1})`, select: true })),
      { tap: '.theirs .square:nth-of-type(11)', event: { type: 'salvo', seat: 'host', cells: [20, 28, 43, 10] } },
    ],
  },
};
