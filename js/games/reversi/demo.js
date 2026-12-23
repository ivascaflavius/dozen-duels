const disc = (seat, cell) => ({ type: 'disc', seat, cell });

export default {
  start: (rules) => [disc('host', 19), disc('guest', 18)].reduce(rules.reduce, rules.createState({ starter: 'host' })),
  steps: [
    { tap: '.grid-cell:nth-child(18)', event: disc('host', 17) },
    { event: disc('guest', 20) },
    { tap: '.grid-cell:nth-child(38)', event: disc('host', 37) },
  ],
};
