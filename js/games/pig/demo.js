const roll = (seat, die) => ({ type: 'roll', seat, die });

export default {
  start: (rules) => ({ ...rules.createState({ starter: 'host' }), scores: { host: 21, guest: 17 } }),
  steps: [
    { tap: '.btn.primary', event: roll('host', 5) },
    { tap: '.btn.primary', event: roll('host', 6) },
    { tap: '.btn:not(.primary)', event: { type: 'bank', seat: 'host' } },
    { event: roll('guest', 4) },
    { event: roll('guest', 1) },
  ],
};
