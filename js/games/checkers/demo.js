// A step that offers a piece, then a double jump that wins two back.
const move = (seat, from, to) => ({ type: 'move', seat, from, to });
const MEN = { 1: 'g', 3: 'g', 19: 'g', 28: 'g', 49: 'h', 53: 'h', 46: 'h', 60: 'h' };

export default {
  start: (rules) => ({ ...rules.createState({ starter: 'host' }), board: Array.from({ length: 64 }, (_, cell) => MEN[cell] || null) }),
  steps: [
    { tap: '.grid-cell:nth-child(47)', select: true },
    { tap: '.grid-cell:nth-child(38)', event: move('host', 46, 37) },
    { event: move('guest', 28, 46) },
    { tap: '.grid-cell:nth-child(54)', select: true },
    { tap: '.grid-cell:nth-child(40)', event: move('host', 53, 39) },
  ],
  // One piece offered, and theirs has to take both.
  giveaway: {
    start: (rules) => ({ ...rules.createState({ starter: 'host', options: { mode: 'giveaway' } }), board: Array.from({ length: 64 }, (_, cell) => ({ 1: 'g', 3: 'g', 19: 'g', 28: 'g', 53: 'h', 46: 'h' }[cell] || null)) }),
    steps: [
      { tap: '.grid-cell:nth-child(47)', select: true },
      { tap: '.grid-cell:nth-child(38)', event: move('host', 46, 37) },
      { event: move('guest', 28, 46) },
      { event: move('guest', 46, 60) },
    ],
  },
};
