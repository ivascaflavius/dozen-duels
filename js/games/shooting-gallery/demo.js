// Shoots whatever is worth shooting for a few seconds, and leaves the ducks.
const shoot = async ({ root, touch, wait }) => {
  const canvas = root.querySelector('canvas');
  for (let tries = 0; tries < 20; tries++) {
    const ahead = 480;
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
    return { ...s, ready: { host: true, guest: true }, started: { host: { at: Date.now() - rules.COUNTDOWN_MS - 3500 }, guest: null } };
  },
  steps: Array.from({ length: 5 }, () => ({ act: shoot })),
  restMs: 250,
};
