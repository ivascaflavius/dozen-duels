import test from 'node:test';
import assert from 'node:assert/strict';
import { standing, nextChooser, availableGames, pointsFor } from '../js/shell/series.js';
import { Match } from '../js/shell/match.js';
import { Session } from '../js/shell/session.js';
import { GAMES, STEPS, loadGame } from '../js/games/index.js';
import { seededRandom, pickOne } from '../js/shell/rng.js';
import { parseSnapshot } from '../js/shell/messages.js';
import { FakeRoom, openLink, settle } from './helpers.js';

for (const { id } of [...GAMES, ...STEPS]) await loadGame(id);
const played = (...winners) => winners.map((winner, i) => ({ gameId: `g${i}`, winner, chooser: 'host' }));

test('a win is 3, a draw 1 each, and the final counts double', () => {
  assert.deepEqual(pointsFor('host', 0, 5), { host: 3, guest: 0 });
  assert.deepEqual(pointsFor('draw', 3, 5), { host: 1, guest: 1 });
  assert.deepEqual(pointsFor('guest', 4, 5), { host: 0, guest: 6 });
});

test('a match ends early only when the lead is out of reach', () => {
  assert.equal(standing(played('host', 'host', 'host'), 5).winner, null); // 9 behind, 9 to play for
  assert.equal(standing(played('host', 'host', 'host', 'draw'), 5).winner, 'host');
  assert.equal(standing(played('host', 'host', 'guest', 'guest'), 5).winner, null);
  assert.equal(standing(played('host', 'host', 'guest', 'guest', 'guest'), 5).winner, 'guest');
  assert.equal(standing(played('host', 'host', 'guest', 'guest', 'draw'), 5).level, true);
});

test('the loser chooses; then whoever is behind; then whoever did not choose last', () => {
  assert.equal(nextChooser([], 5, 'guest'), 'guest');
  assert.equal(nextChooser(played('host'), 5, 'host'), 'guest');
  assert.equal(nextChooser(played('guest', 'draw'), 5, 'host'), 'host');
  assert.equal(nextChooser(played('draw'), 5, 'host'), 'guest');
});

test('no repeats, and one Strategy game at most in a Quick 5', () => {
  const games = [{ id: 'a', type: 'quick' }, { id: 'b', type: 'strategy' }, { id: 'c', type: 'strategy' }];
  assert.deepEqual(availableGames([], 'quick5', games), ['a', 'b', 'c']);
  assert.deepEqual(availableGames([{ gameId: 'b' }], 'quick5', games), ['a']);
});

// Plays a whole match with random moves, moving straight on between steps.
function playMatch(mode, seed, force = null) {
  const random = seededRandom(seed);
  let match = Match.create({ mode, format: 'quick5', names: { host: 'A', guest: 'B' }, random });
  const steps = [];
  while (!match.finished()) {
    while (!match.log.outcome()) {
      const seat = pickOne(match.log.activeSeats(), random);
      const quit = force && match.kind === 'game' && force[match.history.length] === seat;
      const move = match.rules.timeoutMove(match.state, seat, random);
      assert.ok(match.log.play(seat, match.rules.prepare(match.state, seat, move, random), quit));
    }
    steps.push(match);
    const again = Match.fromSnapshot(parseSnapshot(JSON.parse(JSON.stringify(match.toSnapshot()))));
    assert.ok(again, `a ${match.kind} step didn't survive saving`);
    assert.deepEqual([again.state, again.finished(), again.score()], [match.state, match.finished(), match.score()]);
    const setup = match.plan(random);
    if (!setup) break;
    match = Match.start(setup, random);
  }
  return { match, steps };
}

test('whole random matches follow the rules from start to finish', () => {
  let deciders = 0;
  let early = 0;
  for (let i = 0; i < 300; i++) {
    const { match, steps } = playMatch(i % 2 ? 'online' : 'local', `m${i}`);
    const games = steps.filter((s) => s.kind === 'game');
    assert.ok(match.finished(), 'ended without a winner');
    assert.equal(new Set(games.map((g) => g.gameId)).size, games.length, 'a game was repeated');
    games.slice(0, 4).forEach((g, n) => assert.equal(g.starter === games[0].starter, n % 2 === 0, 'starters alternate'));
    if (games.length === 5) {
      const starter = steps.find((s) => s.kind === 'starter');
      assert.equal(!!starter, i % 2 === 1, 'a throw for the final, except on one phone');
      if (starter) assert.equal(games[4].starter, starter.log.outcome().winner);
    } else early++;
    if (steps.at(-1).kind === 'decider') {
      deciders++;
      const { host, guest } = match.score();
      assert.equal(host, guest);
      assert.equal(match.finished().winner, match.log.outcome().winner);
    } else {
      const { host, guest } = match.score();
      assert.equal(match.finished().winner, host > guest ? 'host' : 'guest');
    }
  }
  assert.ok(deciders > 0 && early > 0, `deciders ${deciders}, early ${early}`);
});

test('leaving loses the whole match, even between games', () => {
  const random = seededRandom('q');
  const choosing = Match.create({ mode: 'online', format: 'quick5', names: { host: 'A', guest: 'B' }, random });
  choosing.log.play('host', { type: '@quit' });
  assert.equal(choosing.finished().winner, 'guest');

  const { steps } = playMatch('online', 'm3');
  const over = Match.fromSnapshot(steps.find((s) => s.kind === 'game').toSnapshot());
  assert.equal(over.finished(), null);
  over.log.play('guest', { type: '@claim' });
  assert.deepEqual([over.finished().winner, over.finished().forfeit.reason], ['guest', 'claim']);
  assert.equal(over.plan(), null);
});

test('playing again swaps who starts and adds up wins of the same kind', () => {
  const { match } = playMatch('online', 'm5');
  const again = Match.start(match.planAgain());
  assert.notEqual(again.firstStarter, match.firstStarter);
  assert.equal(again.tally.host + again.tally.guest, 1);
  assert.deepEqual([again.kind, again.history.length], ['choose', 0]);
  const single = Match.start(match.planAgain({ format: 'single', gameId: 'pig', options: {} }));
  assert.deepEqual([single.gameId, single.tally.host + single.tally.guest], ['pig', 0]);
});

test('impossible series snapshots are refused', () => {
  const { steps } = playMatch('online', 'm7');
  const snapshot = steps[0].toSnapshot();
  assert.ok(parseSnapshot(snapshot));
  for (const bad of [{ format: 'nope' }, { kind: 'nope' }, { history: [{}] }, { history: Array(13).fill({ gameId: 'pig', winner: 'host', chooser: 'host' }) }, { firstChooser: null }]) {
    assert.equal(parseSnapshot({ ...snapshot, ...bad }), null);
  }
  for (const bad of [{ kind: 'game' }, { format: 'single' }, { history: Array(5).fill({ gameId: 'pig', winner: 'host', chooser: 'host' }) }]) {
    assert.equal(Match.fromSnapshot(parseSnapshot({ ...snapshot, ...bad })), null);
  }
});

test('against the computer, a Quick 5 runs itself between games', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const random = seededRandom('solo');
  const session = new Session({ match: Match.create({ mode: 'computer', format: 'quick5', level: 'easy', names: { host: 'A', guest: 'B' }, random }), random },
    { onChange() {}, onTick() {}, save() {} });
  session.update();
  const kinds = new Set();
  for (let i = 0; i < 6000 && !session.match.finished(); i++) {
    const { match } = session;
    kinds.add(match.kind);
    if (match.kind === 'game' && session.outcome) session.advance();
    else if (session.canAct()) session.act(match.rules.timeoutMove(match.state, 'host', random));
    t.mock.timers.tick(700);
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  }
  assert.ok(session.match.finished(), 'never finished');
  assert.ok(kinds.has('choose') && kinds.has('game'));
  session.close();
});

test('online, both phones play a whole Quick 5 in step, with the guest asking to move on', async () => {
  const room = new FakeRoom();
  const sessions = {};
  const random = seededRandom('online5');
  const quiet = { onTick() {}, save() {}, onChange() {} };
  const open = async (role, id) => {
    const link = await openLink(room, role, id, { format: 'quick5' });
    link.handlers.onChange = () => sessions[role]?.update();
    link.handlers.onNext = (n) => { if (n === link.match.gameNumber && link.match.kind === 'game') sessions.host.advance(); };
    return link;
  };
  const host = await open('host', 'Ana');
  const guest = await open('guest', 'Bo');
  await settle();
  sessions.host = new Session({ link: host, random }, quiet);
  sessions.guest = new Session({ link: guest, random }, quiet);
  for (let i = 0; i < 3000 && !(host.match.finished() && guest.match.finished()); i++) {
    for (const s of Object.values(sessions)) if (s.canAct()) s.act(s.match.rules.timeoutMove(s.match.state, s.viewer, random));
    if (host.match.log.outcome()) {
      await settle();
      if (host.match.kind === 'game') sessions.guest.advance();
      else sessions.host.advance(); // rather than wait for the pause
      await settle();
    }
    if (i % 3 === 0) await settle();
  }
  await settle();
  assert.ok(host.match.finished());
  // Entries made at the same moment may be logged in either order.
  const summary = ({ match }) => [match.state, match.history, match.kind, match.score(), match.finished(), match.log.counts];
  assert.deepEqual(summary(guest), summary(host));
  Object.values(sessions).forEach((s) => s.close());
});
