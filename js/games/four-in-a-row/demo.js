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
};
