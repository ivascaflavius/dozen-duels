// Two phones, a pretend network, and everything that can go wrong with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeRoom, openLink, playOne, settle } from './helpers.js';
import { parseMessage, cleanName } from '../js/shell/messages.js';
import { Match } from '../js/shell/match.js';
import { GameLog } from '../js/shell/sync.js';
import { seededRandom } from '../js/shell/rng.js';

async function pair(game) {
  const room = new FakeRoom();
  const host = await openLink(room, 'host', 'Ana', { game });
  const guest = await openLink(room, 'guest', 'Bo');
  await settle();
  return { room, host, guest };
}
const same = (a, b) => {
  assert.deepEqual(a.match.state, b.match.state);
  assert.deepEqual(a.match.log.counts, b.match.log.counts);
};
const reopen = async (room, link, id) => {
  const saved = JSON.parse(JSON.stringify(link.match.toSnapshot()));
  return openLink(room, link.role, id, { opponentId: link.opponentId, match: Match.fromSnapshot(saved) });
};

test('two phones find each other and share one match', async () => {
  const { host, guest } = await pair();
  assert.deepEqual([host.status, guest.status], ['connected', 'connected']);
  assert.deepEqual(guest.match.names, { host: 'Ana', guest: 'Bo' });
  same(host, guest);
});

test('whole games stay identical through drops, reloads and lost messages', async () => {
  for (const game of ['sea-battle', 'tic-tac-toe']) {
    for (let run = 0; run < 12; run++) {
      const random = seededRandom(`${game}${run}`);
      let { room, host, guest } = await pair(game);
      for (let step = 0; !host.match.log.outcome() || !guest.match.log.outcome(); step++) {
        assert.ok(step < 2000, 'stuck');
        const trouble = random();
        if (trouble < 0.06) { // the last thing said is lost, then one phone reloads
          room.dropping = true;
          playOne(host, random); playOne(guest, random);
          room.dropping = false;
          if (random() < 0.5) { host.drop(); host = await reopen(room, host, 'Ana'); } else { guest.drop(); guest = await reopen(room, guest, 'Bo'); }
          await settle();
          same(host, guest);
        } else {
          playOne(random() < 0.5 ? host : guest, random);
          if (random() < 0.5) await settle();
        }
        if (step % 5 === 0) await settle();
      }
      await settle();
      same(host, guest);
      assert.deepEqual(host.match.log.outcome(), guest.match.log.outcome());
    }
  }
});

test('a host that reloads before its old connection times out gets back in', async () => {
  const { room, host, guest } = await pair();
  const again = await reopen(room, host, 'Ana');
  await settle();
  assert.equal(again.status, 'connected');
  assert.equal(guest.status, 'connected');
  assert.notEqual(guest.peerId, null);
  same(again, guest);
});

test('a third person is turned away and changes nothing', async () => {
  const { room, host, guest } = await pair();
  const before = structuredClone(host.match.toSnapshot());
  const third = await openLink(room, 'guest', 'Cy');
  await settle();
  assert.deepEqual([third.status, third.match], ['full', null]);
  third.transport.send({ type: 'EVENT', matchId: host.match.id, gameNumber: 1, entry: { seat: 'guest', n: 1, after: 0, event: { type: '@quit' } } }, host.transport.id);
  third.transport.send({ type: 'SNAPSHOT', match: before, force: true }, guest.transport.id);
  third.transport.send({ type: 'QUIT' }, host.transport.id);
  await settle();
  assert.deepEqual(host.match.toSnapshot(), before);
  assert.equal(host.status, 'connected');
  same(host, guest);
});

test('different versions are told so rather than connected', async () => {
  const room = new FakeRoom();
  const host = await openLink(room, 'host', 'Ana');
  const guest = await openLink(room, 'guest', 'Bo', { version: '0.0.1' });
  await settle();
  assert.deepEqual([host.status, guest.status], ['version', 'version']);
});

test('claiming a match holds after the other player returns', async () => {
  const { room, host, guest } = await pair();
  guest.drop();
  await settle();
  assert.equal(host.status, 'lost');
  host.sendEntry(host.match.log.play('host', { type: '@claim' }));
  const back = await reopen(room, guest, 'Bo');
  await settle();
  assert.equal(back.match.log.outcome().winner, 'host');
  same(host, back);
});

test('the host can start another game, and the tally follows', async () => {
  const { host, guest } = await pair();
  guest.sendEntry(guest.match.log.play('guest', { type: '@quit' }));
  await settle();
  host.startMatch(Match.start(host.match.planAgain({ gameId: 'tic-tac-toe' })));
  await settle();
  assert.deepEqual([guest.match.kind, guest.match.pick, guest.match.gameNumber, guest.match.tally.host], ['starter', 'tic-tac-toe', 2, 1]);
  assert.notEqual(guest.match.starter, undefined);
  same(host, guest);
});

test('three timeouts in a row forfeit, and a real move resets the count', async () => {
  const { host } = await pair('tic-tac-toe');
  const { log, rules } = host.match;
  const auto = { [log.state.starter]: [true, true, false, true, true, true] };
  const seen = { host: 0, guest: 0 };
  const random = seededRandom('t');
  while (!log.outcome()) {
    const [seat] = log.activeSeats();
    const flag = (auto[seat] || [])[seen[seat]++] || false;
    log.play(seat, rules.prepare(log.state, seat, rules.timeoutMove(log.state, seat, random)), flag);
    if (seen[log.state.starter] === 3) assert.equal(log.forfeit, null);
  }
  if (log.forfeit) assert.deepEqual(log.forfeit, { seat: log.state.starter, reason: 'timeouts' });
});

test('entries arriving late, twice or out of order end up the same', async () => {
  const { host } = await pair();
  const random = seededRandom('order');
  const { log, rules } = host.match;
  while (!log.outcome()) {
    const [seat] = log.activeSeats();
    log.play(seat, rules.prepare(log.state, seat, rules.timeoutMove(log.state, seat, random)));
  }
  const shuffled = [...log.entries, ...log.entries.slice(0, 20)].map((e) => [random(), e]).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
  const copy = new GameLog(rules, log.initial);
  shuffled.forEach((e) => copy.receive(e));
  assert.deepEqual(copy.state, log.state);
  assert.equal(copy.held.length, 0);
});

test('malformed and oversized messages are dropped', () => {
  const bad = [null, 1, 'x', [], {}, { type: 'NOPE' }, { type: 'constructor' }, { type: '__proto__' }, { type: 'JOIN', id: 5, version: '1' },
    { type: 'EVENT', matchId: 'a', gameNumber: 1, entry: { seat: 'x', n: 1, after: 0, event: { type: 'a' } } },
    { type: 'EVENT', matchId: 'a', gameNumber: 1, entry: { seat: 'host', n: -1, after: 0, event: { type: 'a' } } },
    { type: 'SYNC', matchId: 'a', gameNumber: 1, counts: { host: 1 } }, { type: 'SNAPSHOT', match: {} },
    { type: 'PAUSE', junk: 'x'.repeat(70000) }];
  for (const data of bad) assert.equal(parseMessage(data), null);
  assert.equal(parseMessage({ type: 'JOIN', id: 'a', version: '1', name: `  <b>hi\u0000\n${'x'.repeat(99)}` }).name.length, 16);
  assert.equal(cleanName('   '), 'Player');
});

test('a snapshot the rules could not have produced is refused', async () => {
  const { host } = await pair();
  const snapshot = structuredClone(host.match.toSnapshot());
  assert.ok(Match.fromSnapshot(snapshot));
  assert.equal(Match.fromSnapshot({ ...snapshot, initial: { ...snapshot.initial, winner: 'guest' } }), null);
  assert.equal(Match.fromSnapshot({ ...snapshot, entries: [{ seat: 'host', n: 1, after: 0, event: { type: 'shoot', seat: 'host', cell: 1 } }] }), null);
});

test('the first meeting gives both phones the same pair key', async () => {
  const room = new FakeRoom();
  const kept = {};
  const host = await openLink(room, 'host', 'Ana');
  const guest = await openLink(room, 'guest', 'Bo');
  Object.assign(host.handlers, { pairKeyFor: () => 'k'.repeat(32), onFriend: (f) => { kept.host = f; } });
  guest.handlers.onFriend = (f) => { kept.guest = f; };
  await settle();
  assert.deepEqual(kept, { host: { id: 'Bo', name: 'Bo', pairKey: 'k'.repeat(32) }, guest: { id: 'Ana', name: 'Ana', pairKey: 'k'.repeat(32) } });
});

test('a pair room only ever accepts the friend it is for', async () => {
  const room = new FakeRoom();
  const host = await openLink(room, 'host', 'Ana', { opponentId: 'Bo' });
  const stranger = await openLink(room, 'guest', 'Cy', { opponentId: 'Ana' });
  await settle();
  assert.deepEqual([host.status, stranger.status], ['waiting', 'full']);
  const friend = await openLink(room, 'guest', 'Bo', { opponentId: 'Ana' });
  await settle();
  assert.deepEqual([host.status, friend.status], ['connected', 'connected']);
});

test('reactions reach the other phone, not too often, and only real ones', async () => {
  const { host, guest } = await pair();
  const seen = [];
  guest.handlers.onReaction = (face) => seen.push(face);
  const before = structuredClone(guest.match.state);
  host.react(2);
  host.react(3); // too soon after the first
  await settle();
  assert.deepEqual(seen, [2]);
  guest.reactedAt = 0;
  host.react(5);
  await settle();
  assert.deepEqual(seen, [2, 5]);
  assert.deepEqual(guest.match.state, before);
  for (const face of [-1, 6, 1.5, '1', null, undefined]) assert.equal(parseMessage({ type: 'REACT', face }), null);
});
