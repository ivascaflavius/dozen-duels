// Hold, aim, flick: twice.
const dart = (x, y) => ({ type: 'dart', seat: 'host', x, y });

// Presses, wanders, then flicks up. The view draws it as a real throw would be.
const flick = async ({ root, touch, wait }) => {
  const canvas = root.querySelector('canvas');
  await touch.move(canvas, 0.5, 0.86, 450);
  touch.down();
  await touch.move(canvas, 0.44, 0.8, 500);
  await touch.move(canvas, 0.52, 0.77, 500);
  await wait(150);
  await touch.move(canvas, 0.53, 0.45, 130, true);
  touch.up();
};

export default {
  start: (rules) => ({ ...rules.createState({ starter: 'host' }), scores: { host: 45, guest: 60 }, thrown: { host: 3, guest: 3 } }),
  steps: [
    { act: flick, event: dart(20, -600) },
    { act: flick, event: dart(-280, -170) },
  ],
  restMs: 900,
  // 21 left: a single 11, then a 10 for exactly zero.
  countdown: {
    start: (rules) => ({ ...rules.createState({ starter: 'host', options: { mode: 'countdown' } }), scores: { host: 21, guest: 34 }, thrown: { host: 6, guest: 6 }, turns: { host: 2, guest: 2 } }),
    steps: [
      { act: flick, event: dart(-780, 0) },
      { act: flick, event: dart(742, 241) },
    ],
    restMs: 900,
  },
};
