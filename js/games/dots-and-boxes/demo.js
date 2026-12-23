// One box is closed, which gives another turn and a second box.
const line = (seat, n) => ({ type: 'line', seat, line: n });

export default {
  // The top left box has three sides, and so has the one beside it but for the shared one.
  start: (rules) => [line('host', 0), line('guest', 4), line('host', 20), line('guest', 1), line('host', 5), line('guest', 38)].reduce(rules.reduce, rules.createState({ starter: 'host' })),
  steps: [
    { tap: '[data-line="21"]', event: line('host', 21) },
    { tap: '[data-line="22"]', event: line('host', 22) },
    { tap: '[data-line="8"]', event: line('host', 8) },
  ],
};
