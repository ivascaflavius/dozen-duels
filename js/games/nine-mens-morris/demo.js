// Sliding into a line of three, then taking a piece.
export default {
  start: (rules) => ({
    ...rules.createState({ starter: 'host' }),
    hand: { host: 0, guest: 0 },
    board: Array.from({ length: 24 }, (_, p) => ([0, 1, 11, 13, 20].includes(p) ? 'host' : [4, 9, 15, 17, 22].includes(p) ? 'guest' : p === 3 ? 'host' : null)),
  }),
  steps: [
    { tap: '.point:nth-of-type(4)', select: true },
    { tap: '.point:nth-of-type(3)', event: { type: 'slide', seat: 'host', from: 3, to: 2 } },
    { tap: '.point:nth-of-type(10)', event: { type: 'remove', seat: 'host', at: 9 } },
  ],
  five: {
    start: (rules) => ({
      ...rules.createState({ starter: 'host', options: { mode: 'five' } }),
      hand: { host: 0, guest: 0 },
      board: Array.from({ length: 16 }, (_, p) => ([0, 1, 3, 13].includes(p) ? 'host' : [4, 6, 9, 15].includes(p) ? 'guest' : null)),
    }),
    steps: [
      { tap: '.point:nth-of-type(4)', select: true },
      { tap: '.point:nth-of-type(3)', event: { type: 'slide', seat: 'host', from: 3, to: 2 } },
      { tap: '.point:nth-of-type(10)', event: { type: 'remove', seat: 'host', at: 9 } },
    ],
  },
};
