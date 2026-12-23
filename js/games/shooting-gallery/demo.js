// Shoots whatever is worth shooting, and leaves the ducks.
const shoot = async ({ root, touch, wait }) => {
  const canvas = root.querySelector('canvas');
  for (let tries = 0; tries < 20; tries++) {
    const ahead = 420;
    const target = canvas.targets?.().find((t) => { const at = t.kind !== 'duck' && t.soon(ahead); return at && at.x > 40 && at.x < canvas.clientWidth - 40; });
    if (target) {
      const { x, y } = target.soon(ahead);
      await touch.move(canvas, x / canvas.clientWidth, y / canvas.clientHeight, ahead - 60);
      touch.down();
      await wait(110);
      touch.up();
      return;
    }
    await wait(100);
  }
};

export default {
  start(rules) {
    const s = rules.createState({ starter: 'host', random: () => 0.31 });
    return { ...s, run: { seat: 'host', round: 0, at: Date.now() - rules.COUNTDOWN_MS, shots: [], over: false } };
  },
  live: true,
  steps: Array.from({ length: 5 }, () => ({ act: shoot })),
  restMs: 250,
};
