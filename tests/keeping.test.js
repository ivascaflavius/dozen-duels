import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const store = new Map();
const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });

const { GAMES, STEPS, loadGame } = await import('../js/games/index.js');
const { Match } = await import('../js/shell/match.js');
const { Session } = await import('../js/shell/session.js');
const { parseSnapshot } = await import('../js/shell/messages.js');
const { seededRandom, pickOne } = await import('../js/shell/rng.js');
const Records = await import('../js/shell/records.js');
const Daily = await import('../js/shell/daily.js');
const { makeBackup, restoreBackup } = await import('../js/shell/backup.js');
const { getFriends, rememberFriend } = await import('../js/shell/friends.js');
const { myself, changeSettings, saveSlot, loadSlot } = await import('../js/shell/save.js');
const { TRACKS, barNotes } = await import('../js/shell/music.js');
for (const { id } of [...GAMES, ...STEPS]) await loadGame(id);

const names = { host: 'You', guest: 'Computer' };
const quiet = { onChange() {}, onTick() {}, save() {} };
const single = (gameId, extra = {}) => Match.create({ mode: 'computer', starter: Math.random() < 0.5 ? 'host' : 'guest', gameId, level: 'normal', names, ...extra });
const wipe = () => { store.clear(); changeSettings({ name: '' }); };
const KEY = 'abcdefghij0123456789abcd';

function playOut(match, random) {
  while (!match.log.outcome()) {
    const seat = match.log.activeSeats()[0];
    assert.ok(match.log.play(seat, match.rules.prepare(match.state, seat, match.rules.timeoutMove(match.state, seat, random), random)));
  }
  return match;
}
function playDaily(day, random) {
  let match = Match.create({ mode: 'computer', format: 'playlist', playlist: Daily.dailyGames(day), level: 'normal', daily: day, names, random });
  while (!playOut(match, random).finished()) match = Match.start(match.plan(random), random);
  return match;
}

test('a finished game is recorded once, however often it is saved', () => {
  wipe();
  const match = playOut(single('pig'), seededRandom('a'));
  Records.record(match, 'host', 'normal');
  Records.record(match, 'host', 'normal');
  assert.equal(Records.getLines().length, 2, 'the game and the match');
  const { won, lost } = Records.allRecords().computer[0].matches;
  assert.equal(won + lost, 1);
});

test('walking out loses the match but says nothing about the game', () => {
  wipe();
  const match = single('pig');
  match.log.play('host', { type: '@quit' });
  Records.record(match, 'host', 'friend-1', 'Sam');
  const [sam] = Records.allRecords().people;
  assert.deepEqual([sam.name, sam.matches, sam.best, sam.worst], ['Sam', { won: 0, lost: 1, drawn: 0 }, null, null]);
});

test('best and worst games come from how often each is won', () => {
  const line = (i, game, score) => [`${i}`, i, 'x', 'game', game, score];
  const { best, worst } = Records.summary([line(1, 'pig', 1), line(2, 'pig', 1), line(3, 'darts', 1), line(4, 'reversi', -1), line(5, 'reversi', 1), line(6, 'checkers', -1)]);
  assert.deepEqual([best.gameId, best.won, worst.gameId, worst.lost], ['pig', 2, 'checkers', 1]);
  const even = Records.summary([line(1, 'pig', 1), line(2, 'pig', -1)]);
  assert.deepEqual([even.best, even.worst], [null, null]);
});

test('a backup brings everything back, and restoring it twice adds nothing', () => {
  wipe();
  changeSettings({ name: 'Ana' });
  const { id } = myself();
  rememberFriend({ id: 'friend-1', name: 'Sam', pairKey: KEY });
  Records.record(playOut(single('pig'), seededRandom('b')), 'host', 'friend-1', 'Sam');
  Daily.saveDaily(playDaily('2026-12-23', seededRandom('c')));
  const text = makeBackup();
  const before = [Records.allRecords(), Daily.getDailies(), getFriends()];
  wipe();
  assert.notEqual(myself().id, id);
  assert.ok(restoreBackup(text));
  assert.ok(restoreBackup(text));
  assert.deepEqual([Records.allRecords(), Daily.getDailies(), getFriends()], before);
  assert.deepEqual(myself(), { id, name: 'Ana' });
});

test('restoring over newer records keeps both', () => {
  wipe();
  Records.record(playOut(single('pig'), seededRandom('d')), 'host', 'friend-1', 'Sam');
  const text = makeBackup();
  wipe();
  rememberFriend({ id: 'friend-2', name: 'Kim', pairKey: KEY });
  const { id } = myself();
  Records.record(playOut(single('pig'), seededRandom('e')), 'host', 'friend-2', 'Kim');
  assert.ok(restoreBackup(text));
  assert.deepEqual(Records.allRecords().people.map((p) => p.name).sort(), ['Kim', 'Sam']);
  assert.equal(myself().id, id, 'its own friends still know this phone');
  assert.deepEqual(getFriends().map((f) => f.name), ['Kim']);
});

test('anything that is not a backup is refused, and bad parts of one are dropped', () => {
  wipe();
  for (const text of ['', 'hello', '[]', 'null', '{"app":"other"}', '{"app":"dozen-duels","backup":2}']) assert.equal(restoreBackup(text), false, text);
  const bad = { app: 'dozen-duels', backup: 1, player: { id: '<b>', name: 5 }, friends: [null, { id: 'f', pairKey: 'x' }, 7], names: { x: 5 }, daily: { '2026-02-31': {}, '2026-01-01': { points: ['a'] } },
    records: [1, ['a'], ['a', 1, 'x', 'game', 'chess', 1], ['a', 1, 'x', 'game', 'pig', 9], ['ok', 1, 'x', 'game', 'pig', 1]] };
  assert.equal(restoreBackup(JSON.stringify(bad)), true);
  assert.deepEqual([Records.getLines().length, Daily.getDailies(), getFriends()], [1, {}, []]);
});

test('the daily challenge is the same for everyone, and changes every day', () => {
  const setup = (day, seed) => { const m = Match.create({ mode: 'computer', format: 'playlist', playlist: Daily.dailyGames(day), level: 'normal', daily: day, names, random: seededRandom(seed) }); return [m.playlist, m.starter, m.state]; };
  assert.deepEqual(setup('2026-12-23', 'one'), setup('2026-12-23', 'two'));
  const seen = new Set();
  let day = '2026-12-31';
  for (let i = 0; i < 200; i++, day = Daily.dayBefore(day)) {
    const games = Daily.dailyGames(day);
    assert.equal(new Set(games.map((id) => GAMES.find((g) => g.id === id).type)).size, 3);
    games.forEach((id) => seen.add(id));
  }
  assert.equal(seen.size, 12, 'every game gets its turn');
});

test('the same play gets the same luck in a daily challenge', () => {
  const run = (seed) => {
    const match = Match.create({ mode: 'computer', format: 'playlist', playlist: ['pig', 'darts', 'reversi'], level: 'normal', daily: '2026-12-23', names, random: seededRandom(seed) });
    const s = new Session({ match, random: seededRandom(seed) }, quiet);
    const dice = [];
    for (let i = 0; i < 200 && dice.length < 6; i++) {
      const [seat] = s.match.log.activeSeats();
      const event = s.match.rules.prepare(s.match.state, seat, { type: 'roll' }, s.luckFor(seat, 'luck'));
      assert.ok(s.match.log.play(seat, event));
      dice.push(event.die);
    }
    s.close();
    return dice;
  };
  assert.deepEqual(run('x'), run('y'));
  assert.ok(new Set(run('x')).size > 1);
});

test('only the first finished daily attempt counts, and days in a row add up', () => {
  wipe();
  const first = playDaily('2026-12-22', seededRandom('f'));
  Daily.saveDaily(first, 1);
  Daily.saveDaily(playDaily('2026-12-22', seededRandom('g')), 2);
  assert.equal(Daily.dailyResult('2026-12-22').id, first.id);
  Daily.saveDaily(playDaily('2026-12-21', seededRandom('h')), 3);
  assert.equal(Daily.dailyStats('2026-12-23').streak, 2, 'today is still open');
  assert.equal(Daily.dailyStats('2026-12-24').streak, 0);
  assert.equal(Daily.dayBefore('2026-03-01'), '2026-02-28');
});

test('an unfinished daily challenge is saved with its date', () => {
  wipe();
  const match = Match.create({ mode: 'computer', format: 'playlist', playlist: Daily.dailyGames('2026-12-23'), level: 'normal', daily: '2026-12-23', names });
  saveSlot('today', { match: match.toSnapshot() });
  const again = Match.fromSnapshot(loadSlot('today').match);
  assert.deepEqual([again.daily, again.level, again.playlist], ['2026-12-23', 'normal', match.playlist]);
  assert.equal(parseSnapshot(match.toSnapshot()).daily, undefined, 'never accepted from another phone');
});

test('undo takes back your last move and the reply, wherever nothing was given away', () => {
  for (const { id } of GAMES) {
    const random = seededRandom(id);
    const s = new Session({ match: single(id, { random }), random }, quiet);
    const allowed = ['tic-tac-toe', 'four-in-a-row', 'dots-and-boxes', 'nine-mens-morris', 'reversi', 'checkers'].includes(id);
    assert.equal(s.undoable, allowed, id);
    if (allowed) {
      assert.equal(s.canUndo, false, 'nothing to take back yet');
      const { log } = s.match;
      const states = [];
      for (let i = 0; i < 6 && !log.outcome(); i++) {
        const [seat] = log.activeSeats();
        if (seat === 'host') states.push(log.state);
        log.play(seat, s.match.rules.prepare(log.state, seat, pickOne(s.match.rules.legalMoves(log.state, seat), random), random));
      }
      s.undo();
      assert.deepEqual(s.match.state, states.at(-1), id);
      s.undo();
      if (states.length > 1) assert.deepEqual(s.match.state, states.at(-2), id);
    } else s.undo();
    s.close();
  }
});

test('undo is off in a daily challenge and once a game is over', () => {
  const daily = Match.create({ mode: 'computer', format: 'playlist', playlist: ['reversi', 'pig', 'darts'], level: 'normal', daily: '2026-12-23', names });
  while (!daily.log.counts.host) { const [seat] = daily.log.activeSeats(); daily.log.play(seat, { ...daily.rules.legalMoves(daily.state, seat)[0], seat }); }
  assert.equal(daily.undoPoint('host'), null);
  assert.equal(playOut(single('four-in-a-row'), seededRandom('u')).undoPoint('host'), null);
});

test('every type of game has its own tune, and every phrase fits it', () => {
  for (const name of ['menu', ...new Set(GAMES.map((g) => g.type))]) {
    const track = TRACKS[name];
    assert.ok(track, name);
    assert.ok([...track.phrases].every((p) => p.length === 16) && track.bass.length === 8 && track.arp.length === 8, name);
    for (const phrase of track.phrases) for (let bar = 0; bar < 4; bar++) for (const { note, step, voice } of barNotes(track, bar, phrase, true)) {
      assert.ok(step >= 0 && step < 8 && (voice === 'shake' || (note >= 36 && note <= 100)), `${name}: ${note}`);
    }
  }
});

test('the offline copy holds every file, and publishing copies it all', () => {
  const sw = readFileSync('sw.js', 'utf8');
  const listed = [...sw.match(/FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const code = readdirSync('js', { recursive: true }).map((f) => `js/${f}`).filter((f) => f.endsWith('.js'));
  assert.deepEqual(code.filter((f) => !listed.includes(f)), [], 'missing from sw.js');
  assert.deepEqual(listed.filter((f) => f !== './' && !existsSync(f)), [], 'listed but not there');
  for (const { src } of JSON.parse(readFileSync('manifest.webmanifest', 'utf8')).icons) assert.ok(listed.includes(src), src);
  const copy = readFileSync('.github/workflows/pages.yml', 'utf8').match(/cp -r (.*) _site/)[1].split(' ');
  assert.match(sw, /const BUILD = 'dev';/);
  assert.deepEqual(listed.map((f) => f.split('/')[0]).filter((f) => f !== '.' && !copy.includes(f)), []);
  assert.ok(copy.includes('sw.js'));
});

test('the picture shown when the link is shared exists and gets published', () => {
  const image = readFileSync('index.html', 'utf8').match(/og:image" content="https:\/\/ivascaflavius\.github\.io\/dozen-duels\/([^"]+)"/)[1];
  assert.ok(existsSync(image));
  assert.ok(readFileSync('.github/workflows/pages.yml', 'utf8').includes(`cp ${image} _site/`));
});
