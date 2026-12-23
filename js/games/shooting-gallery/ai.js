// The computer at Shooting Gallery: a whole run worked out at once, from a
// time between shots and a chance of hitting.

import { KINDS, RUN_MS, SHOTS, RELOAD_MS, targetsFor } from './rules.js';

const LEVELS = {
  easy: { pace: 1500, aim: { can: 0.6, bottle: 0.35, star: 0.08 }, slip: 0.16 },
  normal: { pace: 1050, aim: { can: 0.75, bottle: 0.55, star: 0.25 }, slip: 0.07 },
  hard: { pace: 760, aim: { can: 0.9, bottle: 0.75, star: 0.5 }, slip: 0.02 },
};

export function chooseAiMove(view, seat, level, random) {
  if (!view.ready[seat]) return { type: 'ready' };
  if (!view.started[seat]) return { type: 'start', at: null };
  const { pace, aim, slip } = LEVELS[level] || LEVELS.normal;
  const list = targetsFor(view.seed, view.flipped);
  const hits = { can: 0, bottle: 0, star: 0, duck: 0 };
  const down = new Set();
  let score = 0;
  let shots = SHOTS;
  for (let t = 900; t < RUN_MS; t += pace * (0.7 + random() * 0.6)) {
    if (!shots) { shots = SHOTS; t += RELOAD_MS; }
    const up = list.filter((target) => !down.has(target.id) && t > target.from + 500 && t < target.from + KINDS[target.kind].cross - 300);
    const wrong = random() < slip;
    const wanted = up.filter((target) => (target.kind === 'duck') === wrong).sort((a, b) => KINDS[b.kind].points - KINDS[a.kind].points)[0];
    if (!wanted) continue;
    shots--;
    if (!wrong && random() > aim[wanted.kind]) continue;
    down.add(wanted.id);
    hits[wanted.kind]++;
    score = Math.max(0, score + KINDS[wanted.kind].points);
  }
  return { type: 'score', score, hits };
}
