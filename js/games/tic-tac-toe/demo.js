// Classic: marks fill up until one line wins. Vanishing: three marks each, so
// the next one makes the oldest go, then a win.
const mark = (seat, cell) => ({ type: 'mark', seat, cell });

export default {
  start: (rules) => ({ ...rules.createState({ starter: 'host', options: {}, random: () => 0 }), marks: { host: [0, 2], guest: [1, 4] }, placed: 4 }),
  steps: [
    { tap: '.cell:nth-child(8)', event: mark('host', 7) },
    { event: mark('guest', 3) },
    { tap: '.cell:nth-child(6)', event: mark('host', 5) },
    { event: mark('guest', 6) },
    { tap: '.cell:nth-child(9)', event: mark('host', 8) },
  ],
  vanishing: {
    start: (rules) => ({ ...rules.createState({ starter: 'host', options: { mode: 'vanishing' }, random: () => 0 }), marks: { host: [8, 0], guest: [2, 4] }, placed: 4 }),
    steps: [
      { tap: '.cell:nth-child(4)', event: mark('host', 3) },
      { event: mark('guest', 1) },
      { tap: '.cell:nth-child(7)', event: mark('host', 6) },
    ],
  },
};
