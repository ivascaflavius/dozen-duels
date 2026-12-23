// One box is closed, which gives another turn and a second box.
const line = (seat, n) => ({ type: 'line', seat, line: n });

const begun = [line('host', 0), line('guest', 4), line('host', 20), line('guest', 1), line('host', 5), line('guest', 38)];
const steps = [21, 22, 8].map((n) => ({ tap: `[data-line="${n}"]`, event: line('host', n) }));

export default {
  // The top left box has three sides, and so has the one beside it but for the shared one.
  start: (rules) => begun.reduce(rules.reduce, rules.createState({ starter: 'host' })),
  steps,
  // The second box is worth three.
  treasure: {
    start: (rules) => begun.reduce(rules.reduce, { ...rules.createState({ starter: 'host', options: { mode: 'treasure' } }), treasures: [1, 7, 12] }),
    steps,
  },
};
