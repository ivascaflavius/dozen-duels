import test from 'node:test';
import assert from 'node:assert/strict';
import { standing, nextChooser, availableGames, pointsFor, hasBans } from '../js/shell/series.js';
import { Match } from '../js/shell/match.js';
import { Session } from '../js/shell/session.js';
import { GAMES, STEPS, loadGame } from '../js/games/index.js';
import { seededRandom, pickOne } from '../js/shell/rng.js';
import { parseSnapshot } from '../js/shell/messages.js';
import { linesFrom } from '../js/shell/records.js';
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
function playMatch(mode, seed, { format = 'quick5', playlist = null } = {}) {
  const random = seededRandom(seed);
  let match = Match.create({ mode, format, playlist, names: { host: 'A', guest: 'B' }, random });
  const steps = [];
  while (!match.finished()) {
    while (!match.log.outcome()) {
      const seat = pickOne(match.log.activeSeats(), random);
      const move = match.kind === 'ban' ? pickOne(match.rules.legalMoves(match.state, seat), random) : match.rules.timeoutMove(match.state, seat, random);
      assert.ok(match.log.play(seat, match.rules.prepare(match.state, seat, move, random)));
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
    games.forEach((game, n) => {
      const before = steps[steps.indexOf(game) - 1];
      const open = n === 0 || n === 4 || game.gameId === 'four-in-a-row';
      assert.equal(before.kind === 'starter', open && i % 2 === 1, `a throw before game ${n + 1}, ${game.gameId}`);
      if (before.kind === 'starter') assert.equal(game.starter === before.log.outcome().winner, game.gameId !== 'pig', 'the winner starts, but goes second in Pig');
      if (!open) assert.equal(game.starter === games[0].starter, n % 2 === 0, 'otherwise starters alternate');
      assert.equal(game.firstStarter, games[0].starter);
    });
    if (games.length < 5) early++;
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

test('a ban keeps a game out for the whole match, and two for the same remove one', () => {
  const sizes = new Set();
  for (let i = 0; i < 60; i++) {
    const { steps } = playMatch('online', `b${i}`);
    const picks = Object.values(steps[0].state.picks).filter((id) => id !== 'skip');
    const { bans } = steps[1];
    assert.equal(steps[0].kind, 'ban');
    assert.deepEqual([...bans].sort(), [...new Set(picks)].sort());
    sizes.add(`${picks.length}${bans.length}`);
    for (const step of steps.slice(1)) {
      assert.deepEqual(step.bans, bans);
      if (step.kind === 'choose') assert.ok(!step.state.available.some((id) => bans.includes(id)));
      assert.ok(!bans.includes(step.gameId));
    }
  }
  assert.ok(sizes.has('22') && sizes.has('11'), [...sizes].join());
});

test('bans wait until enough games would be left', () => {
  const list = (n) => Array.from({ length: n }, (_, i) => ({ id: `g${i}` }));
  assert.deepEqual([hasBans('quick5', GAMES), hasBans('ten', list(11)), hasBans('ten', list(12)), hasBans('single', GAMES)], [true, false, true, false]);
});

test('a Ten plays ten different games', () => {
  let full = 0;
  for (let i = 0; i < 20; i++) {
    const { match, steps } = playMatch(i % 2 ? 'online' : 'local', `ten${i}`, { format: 'ten' });
    const games = steps.filter((s) => s.kind === 'game').map((s) => s.gameId);
    assert.ok(match.finished());
    assert.equal(new Set(games).size, games.length);
    if (games.length === 10) full++;
  }
  assert.ok(full > 0);
});

test('a Full Dozen plays all twelve, with no bans', () => {
  let full = 0;
  for (let i = 0; i < 20; i++) {
    const { match, steps } = playMatch(i % 2 ? 'online' : 'local', `dozen${i}`, { format: 'dozen' });
    const games = steps.filter((s) => s.kind === 'game').map((s) => s.gameId);
    assert.ok(match.finished());
    assert.ok(steps.every((s) => s.kind !== 'ban'));
    assert.equal(new Set(games).size, games.length);
    if (games.length === 12) full++;
  }
  assert.ok(full > 0);
});

test('a Playlist keeps its order, allows repeats and never asks anyone to choose', () => {
  const playlist = ['pig', 'pig', 'dominoes', 'reversi', 'memory-match'];
  let deciders = 0;
  for (let i = 0; i < 80; i++) {
    const { match, steps } = playMatch(i % 2 ? 'online' : 'local', `p${i}`, { format: 'playlist', playlist });
    const games = steps.filter((s) => s.kind === 'game');
    assert.ok(match.finished());
    assert.deepEqual(games.map((s) => s.gameId), playlist.slice(0, games.length));
    assert.ok(steps.every((s) => !['ban', 'choose'].includes(s.kind)));
    if (steps.at(-1).kind === 'decider') deciders++;
    assert.deepEqual(Match.start(match.planAgain()).playlist, playlist);
  }
  assert.ok(deciders > 0);
  const { match } = playMatch('online', 'pp', { format: 'playlist', playlist });
  const quick5 = match.planAgain({ format: 'quick5' });
  assert.deepEqual([quick5.playlist, quick5.kind], [null, 'ban']);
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
  assert.deepEqual([again.kind, again.history.length, again.bans], ['ban', 0, []]);
  const single = Match.start(match.planAgain({ format: 'single', gameId: 'pig', options: {} }));
  assert.deepEqual([single.kind, single.pick, single.tally.host + single.tally.guest], ['starter', 'pig', 0]);
});

test('a throw comes before a single game, and a rematch swaps who starts instead', () => {
  const throwFor = (match) => { play(match, 'host', 'rock'); play(match, 'guest', 'paper'); return Match.start(match.plan()); };
  const play = (match, seat, choice) => match.log.play(seat, { type: 'throw', choice, seat });
  for (const [gameId, starter] of [['four-in-a-row', 'guest'], ['pig', 'host']]) {
    const opening = Match.create({ mode: 'online', gameId, options: { mode: 'popout' }, names: { host: 'A', guest: 'B' } });
    assert.deepEqual([opening.kind, opening.pick, opening.finished(), opening.isFinal], ['starter', gameId, null, false]);
    const saved = Match.fromSnapshot(parseSnapshot(JSON.parse(JSON.stringify(opening.toSnapshot()))));
    const game = throwFor(saved);
    assert.deepEqual([game.kind, game.gameId, game.starter, game.firstStarter], ['game', gameId, starter, starter]);
    if (gameId === 'four-in-a-row') assert.equal(game.state.mode, 'popout');
    game.log.play('host', { type: '@quit' });
    const again = Match.start(game.planAgain());
    assert.deepEqual([again.kind, again.starter === starter, again.tally.guest], ['game', false, 1]);
    assert.equal(game.planAgain({ gameId: 'reversi' }).kind, 'starter', 'another game is not a rematch');
    // Leaving during the throw loses, and there's no game to swap for yet.
    opening.log.play('host', { type: '@quit' });
    assert.deepEqual([opening.finished().winner, opening.plan(), opening.planAgain().pick], ['guest', null, gameId]);
  }
  for (const extra of [{ mode: 'local', gameId: 'four-in-a-row' }, { mode: 'computer', format: 'playlist', playlist: ['four-in-a-row', 'pig', 'darts'], daily: '2026-12-23' }]) {
    assert.equal(Match.create({ ...extra, names: { host: 'A', guest: 'B' } }).kind, 'game', 'a coin toss instead');
  }
});

test('online, the throw before a single game leads both phones into it', async () => {
  const room = new FakeRoom();
  const host = await openLink(room, 'host', 'Ana', { game: 'tic-tac-toe', throws: true });
  const guest = await openLink(room, 'guest', 'Bo');
  await settle();
  const session = new Session({ link: host }, { onChange() {}, onTick() {}, save() {} });
  for (const [link, choice] of [[host, 'rock'], [guest, 'paper']]) link.sendEntry(link.match.log.play(link.seat, { type: 'throw', choice, seat: link.seat }));
  await settle();
  await session.advance();
  await settle();
  assert.deepEqual([host, guest].map((l) => [l.match.kind, l.match.gameId, l.match.starter]), Array(2).fill(['game', 'tic-tac-toe', 'guest']));
  session.close();
});

test('impossible series snapshots are refused', () => {
  const { steps } = playMatch('online', 'm7');
  const snapshot = steps[0].toSnapshot();
  assert.ok(parseSnapshot(snapshot));
  for (const bad of [{ format: 'nope' }, { kind: 'nope' }, { history: [{}] }, { bans: ['nope'] }, { bans: null }, { format: 'playlist', playlist: ['pig'] }, { history: Array(13).fill({ gameId: 'pig', winner: 'host', chooser: 'host' }) }, { firstChooser: null }]) {
    assert.equal(parseSnapshot({ ...snapshot, ...bad }), null);
  }
  for (const bad of [{ kind: 'game' }, { kind: 'choose' }, { format: 'single' }, { format: 'playlist', playlist: ['pig', 'pig'], history: [] }, { history: Array(5).fill({ gameId: 'pig', winner: 'host', chooser: 'host' }) }]) {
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
  assert.ok(kinds.has('ban') && kinds.has('choose') && kinds.has('game'));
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

test('online, the host can play on after an early win, and the guest comes along', async () => {
  const quiet = { onTick() {}, save() {}, onChange() {} };
  for (let seed = 0; ; seed++) {
    assert.ok(seed < 30, 'no early win');
    const room = new FakeRoom();
    const random = seededRandom(`playon${seed}`);
    const host = await openLink(room, 'host', 'Ana', { format: 'quick5' });
    const guest = await openLink(room, 'guest', 'Bo', { format: 'quick5' });
    await settle();
    const { match } = playMatch('online', `playon${seed}`);
    if (!match.canPlayOn) { host.leave(); guest.leave(); continue; }
    host.startMatch(match);
    await settle();
    const sessions = [new Session({ link: host, random }, quiet), new Session({ link: guest, random }, quiet)];
    await sessions[1].playOn();
    assert.equal(host.match, match, 'the guest can’t start it');
    await sessions[0].playOn();
    await settle();
    assert.deepEqual([host.match.extra, guest.match.extra, guest.match.kind, guest.match.gameNumber], [true, true, host.match.kind, match.gameNumber + 1]);
    assert.equal(guest.match.finished(), null);
    sessions.forEach((s) => s.close());
    host.leave(); guest.leave();
    return;
  }
});

test('online, a game waits while either player reads the rules, but not for long', async (t) => {
  const room = new FakeRoom();
  const sessions = {};
  const quiet = { onTick() {}, save() {}, onChange() {} };
  const open = async (role, id) => {
    const link = await openLink(room, role, id, { game: 'tic-tac-toe' });
    link.handlers.onChange = () => sessions[role]?.update();
    return link;
  };
  const host = await open('host', 'Ana');
  const guest = await open('guest', 'Bo');
  await settle();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  sessions.host = new Session({ link: host }, { ...quiet, needsHelp: () => true });
  sessions.guest = new Session({ link: guest }, { ...quiet, needsHelp: () => false });
  Object.values(sessions).forEach((s) => s.update());
  await settle();
  assert.deepEqual([sessions.host.reading, guest.opponentReading, sessions.guest.reading], [true, true, false]);
  assert.ok(!sessions.host.canAct() && !sessions.guest.canAct());
  t.mock.timers.tick(20000);
  await settle();
  assert.deepEqual([sessions.host.reading, guest.opponentReading], [false, false]);
  assert.ok(sessions.host.canAct() || sessions.guest.canAct());
  Object.values(sessions).forEach((s) => s.close());
});

test('whoever picks Tic-Tac-Toe picks its style, which also survives the throw for the final', () => {
  const play = (match, move, seat = match.log.activeSeats()[0]) => match.log.play(seat, match.rules.prepare(match.state, seat, move, Math.random));
  const choosing = (extra = {}) => {
    const opening = Match.create({ mode: 'online', format: 'dozen', starter: 'host', names: { host: 'A', guest: 'B' } });
    return Match.start({ ...opening.toSnapshot(), ...extra });
  };
  for (const mode of ['classic', 'vanishing']) {
    const match = choosing();
    play(match, { type: 'choose', gameId: 'tic-tac-toe', mode });
    assert.equal(Match.start(match.plan()).state.mode, mode);
  }
  const plain = choosing();
  play(plain, { type: 'choose', gameId: 'pig', mode: 'classic' });
  assert.deepEqual([plain.state.mode, plain.plan().options], [undefined, {}]);
  const odd = choosing();
  play(odd, { type: 'choose', gameId: 'tic-tac-toe', mode: 'nope' });
  assert.equal(Match.start(odd.plan()).state.mode, 'classic');
  const surprise = choosing();
  play(surprise, { type: 'choose' });
  assert.ok(['classic', undefined].includes(Match.start(surprise.plan()).state.mode), 'a surprise is Classic');

  const others = GAMES.map((g) => g.id).filter((id) => id !== 'tic-tac-toe');
  const last = choosing({ history: others.map((gameId, i) => ({ gameId, winner: i % 2 ? 'host' : 'guest', chooser: 'host' })) });
  play(last, { type: 'choose', gameId: 'tic-tac-toe', mode: 'vanishing' });
  const toss = Match.fromSnapshot(parseSnapshot(JSON.parse(JSON.stringify(Match.start(last.plan()).toSnapshot()))));
  assert.equal(toss.kind, 'starter');
  play(toss, { type: 'throw', choice: 'rock' }, 'host');
  play(toss, { type: 'throw', choice: 'paper' }, 'guest');
  const final = Match.start(toss.plan());
  assert.deepEqual([final.state.mode, final.starter], ['vanishing', 'guest']);
});

test('a Playlist keeps a style for each game in it, also when played again', () => {
  const modes = { 'tic-tac-toe': 'vanishing', darts: 'countdown' };
  let match = Match.create({ mode: 'online', format: 'playlist', starter: 'host', playlist: ['pig', 'tic-tac-toe', 'darts', 'sea-battle'], options: { modes }, names: { host: 'A', guest: 'B' } });
  const seen = [];
  for (let i = 0; i < 3; i++) {
    match = Match.fromSnapshot(parseSnapshot(JSON.parse(JSON.stringify(match.toSnapshot()))));
    match.log.outcome = () => ({ winner: i % 2 ? 'host' : 'guest' });
    match = Match.start(match.plan());
    if (match.kind === 'game') seen.push([match.gameId, match.state.mode]);
  }
  assert.deepEqual(seen.slice(0, 2), [['tic-tac-toe', 'vanishing'], ['darts', 'countdown']]);
  assert.deepEqual(match.toSnapshot().options, { modes });
  const odd = { ...match.toSnapshot(), options: { modes: { darts: 'nope', pig: 'classic', 'sea-battle': 'salvo' } } };
  assert.deepEqual(parseSnapshot(JSON.parse(JSON.stringify(odd))).options, { modes: { 'sea-battle': 'salvo' } });
});

test('after an early win the rest can be played for fun, and nothing changes who won', () => {
  const win = (match, winner) => { match.log.play(winner === 'host' ? 'guest' : 'host', { type: '@quit' }); return match; };
  let tried = 0;
  for (const [format, playlist] of [['quick5', null], ['playlist', ['pig', 'darts', 'dominoes', 'reversi', 'memory-match']]]) {
    for (let i = 0; i < 40; i++) {
      const random = seededRandom(`on${format}${i}`);
      let { match } = playMatch(i % 2 ? 'online' : 'local', `on${i}`, { format, playlist });
      if (!match.canPlayOn) { assert.equal(match.plan(random, { playOn: true }), null); continue; }
      tried++;
      const { winner } = match.finished();
      const totals = match.totals();
      assert.equal(match.plan(random), null, 'only when asked');
      match = Match.start(match.plan(random, { playOn: true }), random);
      assert.equal(win(Match.fromSnapshot(match.toSnapshot()), winner === 'host' ? 'guest' : 'host').finished().winner, winner, 'not even by leaving');
      while (!match.finished()) {
        assert.equal(match.extra, true);
        while (!match.log.outcome()) {
          const seat = pickOne(match.log.activeSeats(), random);
          assert.ok(match.log.play(seat, match.rules.prepare(match.state, seat, match.rules.timeoutMove(match.state, seat, random), random)));
        }
        const again = Match.fromSnapshot(parseSnapshot(JSON.parse(JSON.stringify(match.toSnapshot()))));
        assert.deepEqual([again.extra, again.finished()], [true, match.finished()]);
        assert.deepEqual(linesFrom(match, 'host', 'easy', 1), [], 'nothing on record');
        if (!match.finished()) match = Match.start(match.plan(random), random);
      }
      assert.equal(match.finished().winner, winner);
      assert.deepEqual(match.totals(), totals, 'counted once');
      assert.deepEqual([match.results().length, match.gamesLeft, match.canPlayOn], [5, 0, false]);
      assert.equal(Match.start(match.planAgain({}, random), random).extra, null, 'a rematch counts again');
    }
  }
  assert.ok(tried > 5, `${tried}`);
});

test('a match cannot claim to be for fun before it is decided', () => {
  const match = Match.create({ mode: 'local', format: 'dozen', names: { host: 'A', guest: 'B' }, random: seededRandom('x') });
  assert.equal(Match.fromSnapshot({ ...match.toSnapshot(), extra: true }), null);
});
