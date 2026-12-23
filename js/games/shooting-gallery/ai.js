// The computer at Shooting Gallery: a round worked out from a time between
// shots and a chance of hitting, then played out shot by shot.

import { seededRandom } from '../../shell/rng.js';
import { COUNTDOWN_MS, KINDS, MISS, RUN_MS, SHOTS, listFor, placeOf, runsOn } from './rules.js';

const LEVELS = {
  easy: { pace: 1350, aim: { can: 0.6, bottle: 0.35, star: 0.08 }, slip: 0.16 },
  normal: { pace: 1100, aim: { can: 0.75, bottle: 0.55, star: 0.25 }, slip: 0.07 },
  hard: { pace: 900, aim: { can: 0.92, bottle: 0.78, star: 0.5 }, slip: 0.02 },
};
const HEIGHT = [340, 580, 820]; // roughly where each shelf's targets are
const START_MS = 1300; // time to see how your round ended

// The same every time it's asked, so it can be picked up again after a reload.
export function planRound(s, run, level) {
  const { pace, aim, slip } = LEVELS[level] || LEVELS.normal;
  const random = seededRandom(`aim${s.seed}${run.seat}${run.round}${level}`);
  const list = listFor(s, run);
  const shots = [];
  for (let t = 700; t < RUN_MS && shots.length < SHOTS; t += pace * (0.7 + random() * 0.6)) {
    const at = Math.round(t);
    const up = list.filter((target) => !shots.some((shot) => shot.id === target.id) && placeOf(target, at) > 0.06 && placeOf(target, at) < 0.94);
    const wrong = random() < slip;
    const wanted = up.filter((target) => (target.kind === 'duck') === wrong).sort((a, b) => KINDS[b.kind].points - KINDS[a.kind].points)[0];
    if (!wanted) continue;
    const hit = wrong || random() <= aim[wanted.kind];
    const off = hit ? 0 : (random() < 0.5 ? -1 : 1) * (95 + random() * 50);
    const x = Math.round(placeOf(wanted, at) * 1000 + off);
    shots.push({ id: hit ? wanted.id : MISS, t: at, x: Math.max(0, Math.min(1000, x)), y: HEIGHT[wanted.lane] ?? 190 });
  }
  return shots;
}

let last = { key: null, plan: null };
function nextShot(view, seat, level) {
  const key = `${view.seed}:${seat}:${view.run.round}:${level}`;
  if (last.key !== key) last = { key, plan: planRound(view, view.run, level) };
  return last.plan[view.run.shots.length];
}

export function chooseAiMove(view, seat, level) {
  if (!runsOn(view, seat)) return { type: 'start', at: Date.now() };
  const shot = nextShot(view, seat, level);
  return shot ? { type: 'shot', ...shot } : { type: 'done' };
}

// How long until that move is due, in milliseconds.
export function computerWait(view, seat, level) {
  if (!runsOn(view, seat)) return START_MS;
  return Math.max(0, view.run.at + COUNTDOWN_MS + (nextShot(view, seat, level)?.t ?? RUN_MS) - Date.now());
}
