import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { Session } from '../js/shell/session.js';
import { Match } from '../js/shell/match.js';
import { loadGame } from '../js/games/index.js';
import { backAction, createNavigation } from '../js/shell/navigation.js';
import * as Diagnostics from '../js/shell/diagnostics.js';
import { describeLink, cleanCode, newRoomCode } from '../js/shell/network.js';
import { pairRole } from '../js/shell/friends.js';
import { qrGrid } from '../js/shell/qr.js';

await loadGame('tic-tac-toe');
await loadGame('sea-battle');
const callbacks = { onChange() {}, onTick() {}, save() {} };
const session = (mode, gameId, extra = {}) => new Session({
  match: Match.create({ mode, starter: Math.random() < 0.5 ? 'host' : 'guest', gameId, level: 'easy', names: { host: 'A', guest: 'B' } }), ...extra,
}, callbacks);

test('against the computer, it plays by itself and stops while paused', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const s = session('computer', 'sea-battle');
  s.setPaused(true);
  t.mock.timers.tick(5000);
  assert.equal(s.match.log.counts.guest, 0);
  s.setPaused(false);
  t.mock.timers.tick(5000);
  assert.equal(s.match.log.counts.guest, 1);
  s.close();
});

test('on one phone, a game with secrets covers the screen between players', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const s = session('local', 'sea-battle');
  const first = s.cover;
  assert.equal(first, s.match.starter);
  assert.equal(s.view(), null, 'nothing to see under the cover');
  s.acceptCover();
  assert.ok(s.act(s.match.rules.legalMoves(s.match.state, first)[0]));
  assert.equal(s.canAct(), false);
  t.mock.timers.tick(2000);
  assert.notEqual(s.cover, first);
  assert.ok(s.cover);
  s.close();
});

test('on one phone, a game without secrets just swaps seats', () => {
  const s = session('local', 'tic-tac-toe');
  const first = s.viewer;
  s.act({ type: 'mark', cell: 4 });
  assert.notEqual(s.viewer, first);
  assert.ok(s.canAct());
  s.close();
});

test('the turn timer plays for you, and holds while paused', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const s = session('local', 'tic-tac-toe', { timerOn: true });
  s.update();
  t.mock.timers.tick(20000);
  s.setPaused(true);
  t.mock.timers.tick(60000);
  assert.equal(s.match.log.entries.length, 0);
  s.setPaused(false);
  t.mock.timers.tick(9000);
  assert.equal(s.match.log.entries.length, 0);
  t.mock.timers.tick(1500);
  assert.deepEqual(s.match.log.entries.map((e) => e.auto), [true]);
  s.close();
});

test('quick help holds the game, the computer and the cover until it is read', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const s = new Session({ match: Match.create({ mode: 'computer', starter: 'host', gameId: 'sea-battle', level: 'easy', names: { host: 'A', guest: 'B' } }) }, { ...callbacks, needsHelp: (id) => id === 'sea-battle' });
  s.update();
  t.mock.timers.tick(60000);
  assert.deepEqual([s.reading, s.canAct(), s.match.log.entries.length], [true, false, 0]);
  s.doneReading();
  s.update();
  assert.deepEqual([s.reading, s.canAct()], [false, true]);
  s.close();
});

test('a run against the clock starts paused if need be, but then nothing stops it', async () => {
  await loadGame('shooting-gallery');
  let s;
  do { s?.close(); s = session('computer', 'shooting-gallery'); } while (s.match.starter !== 'host'); // drawn by lot
  s.setPaused(true);
  assert.deepEqual([s.paused, s.canAct()], [true, false]);
  s.setPaused(false);
  assert.ok(s.act({ type: 'start', at: 1 }));
  s.setPaused(true);
  assert.deepEqual([s.paused, s.runsOn, s.canAct()], [false, true, true]);
  assert.ok(s.act({ type: 'done' }));
  s.setPaused(true);
  assert.equal(s.paused, true);
  s.close();
});

test('a rematch swaps who starts and keeps the tally', async () => {
  const s = session('local', 'tic-tac-toe');
  const { starter } = s.match;
  s.giveUp('@quit');
  await s.playAgain();
  assert.notEqual(s.match.starter, starter);
  assert.equal(s.match.tally.host + s.match.tally.guest, 1);
  s.close();
});

test('Back does the right thing everywhere', () => {
  const cases = [['menu', null, 'exit'], ['menu', 'settings', 'close-dialog'], ['setup', null, 'menu'], ['join', null, 'menu'], ['menu', 'about', 'close-dialog'], ['records', null, 'menu'], ['daily', null, 'menu'],
    ['waiting', null, 'cancel-room'], ['connecting', null, 'cancel-room'], ['waiting', 'details', 'close-dialog'], ['game', null, 'pause'],
    ['game', 'pause', 'resume'], ['game', 'confirm', 'close-dialog'], ['game', 'cover', 'pause'], ['game', 'waiting', 'pause'], ['game', 'result', 'leave-result']];
  for (const [screen, dialog, expected] of cases) assert.equal(backAction({ screen, dialog }), expected, `${screen} / ${dialog}`);
});

test('Back is guarded everywhere except the bare menu', () => {
  let depth = 0;
  let pop;
  const at = { screen: 'menu', dialog: null };
  const history = { pushState: () => { depth++; }, back: () => { depth--; pop(); } };
  const acted = [];
  const nav = createNavigation({
    where: () => at,
    act: (action) => { acted.push(action); if (action === 'pause') at.dialog = 'pause'; if (action === 'resume') at.dialog = null; },
    history,
    target: { addEventListener: (_, fn) => { pop = fn; } },
  });
  nav.refresh();
  assert.equal(depth, 0);
  at.screen = 'game';
  nav.refresh(); nav.refresh();
  assert.equal(depth, 1);
  history.back(); history.back();
  assert.deepEqual(acted, ['pause', 'resume']);
  assert.equal(depth, 1, 'still guarded after two presses');
  at.screen = 'menu';
  nav.refresh();
  assert.equal(depth, 0);
  assert.equal(acted.length, 2, 'tidying up is not a press');
});

test('connection details hold nothing private', () => {
  Diagnostics.startAttempt('host');
  Diagnostics.failed('no-peer');
  assert.match(Diagnostics.asText('Test'), /Last failure: no-peer/);
  const source = readFileSync('js/main.js', 'utf8');
  assert.doesNotMatch(source, /Diagnostics\.\w+\([^)]*(code|name|playerId|opponentId)/i);
});

test('a link counts as relayed if either end is', () => {
  const reports = (type) => [{ id: 't', type: 'transport', selectedCandidatePairId: 'p' }, { id: 'p', type: 'candidate-pair', localCandidateId: 'l', remoteCandidateId: 'r' },
    { id: 'l', type: 'local-candidate', candidateType: 'host' }, { id: 'r', type: 'remote-candidate', candidateType: type }];
  assert.equal(describeLink(reports('srflx')), 'direct');
  assert.equal(describeLink(reports('relay')), 'relay');
  assert.equal(describeLink([]), 'unknown');
});

test('room codes survive being typed badly', () => {
  assert.equal(cleanCode(' ab-c 2 3x'), 'ABC23');
  assert.match(newRoomCode(), /^[2-9A-HJ-NP-Z]{5}$/);
});

test('QR codes come out square, and too much text is refused', () => {
  const grid = qrGrid('https://ivascaflavius.github.io/dozen-duels/#join=ABCDE');
  assert.ok(grid.every((row) => row.length === grid.length));
  assert.throws(() => qrGrid('x'.repeat(200)));
});

test('storage and room names never clash with Ladders & Fangs', () => {
  const files = readdirSync('js', { recursive: true }).filter((f) => f.endsWith('.js'));
  for (const file of files) {
    const source = readFileSync(`js/${file}`, 'utf8');
    assert.doesNotMatch(source, /['"`]laddersAndFangs|['"`]ladders-and-fangs/);
    if (!file.endsWith('shell/save.js')) assert.doesNotMatch(source, /localStorage/, `${file} should use save.js`);
  }
});

test('two friends always agree on who hosts', () => {
  assert.deepEqual([pairRole('a', 'b'), pairRole('b', 'a')], ['host', 'guest']);
});

test('every icon asked for exists', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const { isSign } = await import('../js/shell/icons.js');
  const files = readdirSync('js', { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => readFileSync(`js/${f}`, 'utf8'));
  const main = readFileSync('js/main.js', 'utf8');
  const names = files.flatMap((code) => [...code.matchAll(/(?:labeled|sign|button|fieldLabel)\('(\w+)'/g)].map((m) => m[1]));
  const choices = main.match(/CHOICE_SIGNS = \{([^}]*)\}/)[1];
  names.push(...[...choices.matchAll(/: '(\w+)'/g)].map((m) => m[1]));
  assert.ok(names.length > 60, `${names.length} found`);
  assert.deepEqual(names.filter((name) => !isSign(name)), []);
});

test('the light theme asks browsers not to darken it, and the dark one is declared as dark', () => {
  const css = readFileSync('style.css', 'utf8');
  assert.deepEqual([...css.matchAll(/color-scheme: ([a-z ]+);/g)].map((m) => m[1]), ['only light', 'dark', 'dark']);
});
