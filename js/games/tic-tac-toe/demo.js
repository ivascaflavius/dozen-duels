// Three marks each, so the next one makes the oldest vanish, then a win.
const mark = (seat, cell) => ({ type: 'mark', seat, cell });

export default {
  start: (rules) => ({ ...rules.createState({ starter: 'host', options: {}, random: () => 0 }), marks: { host: [8, 0], guest: [2, 4] }, placed: 4 }),
  steps: [
    { tap: '.cell:nth-child(4)', event: mark('host', 3) },
    { event: mark('guest', 1) },
    { tap: '.cell:nth-child(7)', event: mark('host', 6) },
  ],
};
