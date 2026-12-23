// A line of three becomes four.
const drop = (seat, col) => ({ type: 'drop', seat, col });
const before = [['host', 2], ['guest', 1], ['host', 3], ['guest', 2], ['host', 4], ['guest', 3]].map(([seat, col]) => drop(seat, col));

export default {
  start: (rules) => before.slice(0, 4).reduce(rules.reduce, rules.createState({ starter: 'host' })),
  steps: [
    { tap: '.four-board .four-cell:nth-child(5)', event: before[4] },
    { event: before[5] },
    { tap: '.four-board .four-cell:nth-child(6)', event: drop('host', 5) },
  ],
  // The disc on the bottom goes, and the ones above slide into a line.
  popout: {
    start: (rules) => [3, 2, 2, 3, 2, 4, 4, 1, 1, 4].reduce((s, col) => rules.reduce(s, drop(s.turn, col)), rules.createState({ starter: 'host', options: { mode: 'popout' } })),
    steps: [
      { tap: '.four-board .four-cell:nth-child(4)', event: drop('host', 3) },
      { event: drop('guest', 3) },
      { tap: '.four-pop:nth-child(4)', event: { type: 'pop', seat: 'host', col: 3 } },
    ],
    endMs: 2300,
  },
};
