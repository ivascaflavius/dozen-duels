// main.js
// Startup, the menu screens, and the glue between a Session and what's shown.
// Everything on screen is drawn from the state below by render().

import { T } from './text.js';
import { APP_VERSION } from './version.js';
import { h, piece } from './shell/dom.js';
import { gameIcon } from './shell/icons.js';
import { playSound } from './shell/audio.js';
import { getFriends, findFriend, rememberFriend, forgetFriend, pairKeyFor, pairRoom, pairRole } from './shell/friends.js';
import { GAMES, loadGame, loadDemo, isGame, isListed } from './games/index.js';
import { Match, openingStep } from './shell/match.js';
import { FORMATS, PLAYLIST_MIN, PLAYLIST_MAX } from './shell/series.js';
import { createDemo } from './shell/demo.js';
import { Session } from './shell/session.js';
import { Link } from './shell/link.js';
import { openRoom, newRoomCode, cleanCode, CODE_LENGTH } from './shell/network.js';
import { getSettings, changeSettings, myself, saveSlot, loadSlot } from './shell/save.js';
import { createNavigation } from './shell/navigation.js';
import { cleanName, NAME_LENGTH } from './shell/messages.js';
import { keepAwake, preventAccidents } from './shell/phone.js';
import { qrGrid, qrPath } from './shell/qr.js';
import * as Diagnostics from './shell/diagnostics.js';

const app = document.getElementById('app');
const overlay = document.getElementById('overlay');
const JOIN_LIMIT_MS = 45000;
// The guest does most of the retrying, so the two rarely restart together.
const RETRY_MS = { host: 60000, guest: 16000 };
const RETURN_SECONDS = 45;
const RESULT_DELAY_MS = 1600;
const REJOIN_WITHIN_MS = 5 * 60 * 1000; // reopened this soon: go straight back in

let screen = 'menu'; // menu | setup | join | waiting | connecting | meeting | game
let setupMode = 'computer'; // computer | local | host
let dialogs = []; // opened by the player, on top of anything the match shows
let joinCode = '';
let session = null;
let online = null; // { role, code, friendId, format, game, options, playlist, transport, link, ... }
let gameView = null; // { key, view }
let resultFor = null; // the game whose result may be shown
let lostAt = null;
let keepWaiting = false;
let askedRematch = false;
let heard = null; // { key, count, canAct }: which events have already been heard

// ---------------------------------------------------------------- small pieces
const button = (label, onclick, className = '') => h('button', { class: `btn ${className}`, type: 'button', onclick }, label);

function choices(label, options, current, onPick) {
  return h('div', { class: 'field' }, h('span', { class: 'field-label' }, label),
    h('div', { class: 'choices', role: 'group', 'aria-label': label }, Object.entries(options).map(([value, name]) => h('button', {
      class: `choice${value === current ? ' on' : ''}`, type: 'button', 'aria-pressed': String(value === current), onclick: () => onPick(value),
    }, name))));
}

const gameTiles = (current, onPick) => h('div', { class: 'tiles small-tiles' }, GAMES.map(({ id, type }) => h('button', {
  class: `tile type-${type}${current === id ? ' on' : ''}`, type: 'button', 'aria-pressed': String(current === id), onclick: () => onPick(id),
}, gameIcon(id), h('b', {}, T.games[id].name))));

// Tap a game to add it to the end, tap one in the list to take it off.
function playlistField(onChange) {
  const list = playlistNow();
  return h('div', { class: 'field' }, h('span', { class: 'field-label' }, `${T.setup.playlist} (${list.length})`),
    h('ol', { class: 'playlist' }, list.map((id, i) => h('li', {}, h('button', { type: 'button', class: 'chip', 'aria-label': T.setup.playlistRemove(i + 1, T.games[id].name), onclick: () => onChange(list.filter((_, n) => n !== i)) }, h('b', {}, String(i + 1)), T.games[id].name, h('span', { 'aria-hidden': 'true' }, '×'))))),
    h('p', { class: 'note' }, list.length ? T.setup.playlistNote : T.setup.playlistEmpty(PLAYLIST_MIN, PLAYLIST_MAX)),
    gameTiles(null, (id) => { if (list.length < PLAYLIST_MAX) onChange([...list, id]); }),
    list.length > 0 && button(T.setup.clear, () => onChange([]), 'quiet'));
}

function nameField(label, key, placeholder) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label),
    h('input', { type: 'text', maxlength: NAME_LENGTH, value: getSettings()[key], placeholder, autocomplete: 'off', enterkeyhint: 'done',
      oninput: (e) => changeSettings({ [key]: e.target.value }) }));
}

// What's picked on the setup screen: { format, game, options, playlist }.
// `game` is whatever opens the match, which isn't always a game.
function chosenMatch() {
  const { game, mode } = getSettings();
  const format = formatNow();
  if (format !== 'single') {
    const playlist = format === 'playlist' ? playlistNow() : null;
    return { format, game: openingStep({ format, playlist }), options: {}, playlist };
  }
  const id = isListed(game) ? game : GAMES[0].id;
  return { format, game: id, options: optionsFor(id, mode), playlist: null };
}
const formatNow = () => (Object.hasOwn(FORMATS, getSettings().format) ? getSettings().format : 'quick5');
const playlistNow = () => (Array.isArray(getSettings().playlist) ? getSettings().playlist : []).filter(isListed).slice(0, PLAYLIST_MAX);
const optionsFor = (gameId, mode = getSettings().mode) => (gameId === 'tic-tac-toe' ? { mode } : {});
// Online, your own side is always "You", as it is against the computer.
const shownNames = () => (online ? { ...session.match.names, [session.link.seat]: T.you } : session.match.names);
const nameOf = (seat) => shownNames()[seat];

function go(next) {
  screen = next;
  render();
}

function openDialog(kind, data = {}) {
  dialogs.push({ kind, ...data });
  render();
}

function closeDialog() {
  dialogs.pop();
  render();
}

// ---------------------------------------------------------------- local matches
async function startLocal(mode) {
  await startMatch(mode, chosenMatch());
}

async function startMatch(mode, { format, game, options, playlist }) {
  const { level } = getSettings();
  await loadGame(game);
  const names = mode === 'computer'
    ? { host: T.you, guest: T.computer }
    : { host: cleanName(getSettings().name), guest: cleanName(getSettings().rivalName, T.setup.rivalDefault) };
  if (names.host === names.guest) names.guest = T.setup.rivalDefault;
  play(Match.create({ mode, format, gameId: game, playlist, level: mode === 'computer' ? level : null, options, names }));
}

async function continueLocal() {
  const saved = loadSlot('local');
  const match = saved && isGame(saved.match.gameId) && await loadGame(saved.match.gameId) && Match.fromSnapshot(saved.match);
  if (match) play(match);
  else { saveSlot('local', null); render(); }
}

function play(match) {
  startSession({ match, timerOn: getSettings().timer });
}

function startSession(setup) {
  session = new Session(setup, { onChange: onSessionChange, onTick: drawTimer, save: saveMatch, needsHelp, lateMove: () => gameView?.view.lateMove?.() });
  dialogs = [];
  resultFor = null;
  askedRematch = false;
  heard = null;
  screen = 'game';
  if (document.hidden) session.setPaused(true);
  else session.update();
}

// ---- quick help
function needsHelp(gameId) {
  const { help, helped } = getSettings();
  return help === 'always' || (help !== 'never' && !helped.includes(gameId));
}

function ready() {
  const { gameId } = session.match;
  const { helped } = getSettings();
  if (!helped.includes(gameId)) changeSettings({ helped: [...helped, gameId] });
  session.doneReading();
}

// Straight from the card to a game against the computer.
function tryGame(gameId) {
  dialogs = [];
  startMatch('computer', { format: 'single', game: gameId, options: optionsFor(gameId), playlist: null });
  const { helped } = getSettings();
  if (!helped.includes(gameId)) changeSettings({ helped: [...helped, gameId] });
}

// The card's animation keeps running while the rest of the screen is redrawn.
let demo = null; // { gameId, el, player }
function demoFor(gameId) {
  if (demo?.gameId === gameId) return demo.el;
  stopDemo();
  const current = { gameId, el: h('div', { class: 'demo-place' }), player: null };
  demo = current;
  Promise.all([loadGame(gameId), loadDemo(gameId)]).then(([rules, script]) => {
    if (demo !== current) return;
    current.player = createDemo(rules, script);
    current.el.replaceChildren(current.player.el);
  }).catch(() => {}); // the words are enough without it
  return current.el;
}
function stopDemo() {
  demo?.player?.destroy();
  demo = null;
}

function helpCard(gameId, mode = optionsFor(gameId).mode) {
  const lines = T.help.lines[mode === 'classic' ? `${gameId}-classic` : gameId];
  return [h('h2', {}, T.games[gameId].name), demoFor(gameId), h('ol', { class: 'rules' }, lines.map((line) => h('li', {}, line)))];
}

function saveMatch(match) {
  const over = !!match.finished();
  if (!online) saveSlot('local', over ? null : { match: match.toSnapshot() });
  else saveOnline(match, over);
}

const keyOf = (match) => `${match.id}:${match.gameNumber}`;

// Whatever just happened, from either side, makes its sound once.
function makeSounds(key) {
  const { match } = session;
  const { entries } = match.log;
  const canAct = session.canAct();
  const sameStep = heard?.key === key;
  const event = entries.at(-1)?.event;
  if (sameStep && entries.length > heard.count && !event.type.startsWith('@')) playSound(match.rules.soundFor(match.state, event));
  if (online && heard && canAct && !heard.canAct && !session.paused) playSound('turn');
  heard = { key, count: entries.length, canAct };
}

function resultSound() {
  const { winner } = session.match.finished() || session.outcome;
  playSound(winner === 'draw' ? 'draw' : session.mode === 'local' || winner === session.viewer ? 'win' : 'lose');
}

function onSessionChange() {
  const key = keyOf(session.match);
  makeSounds(key);
  if (dialogs[0]?.kind === 'running' && !session.runsOn) dialogs = [];
  if (resultFor && resultFor !== key) { resultFor = null; askedRematch = false; }
  if (session.outcome && (session.match.kind === 'game' || session.match.finished()) && resultFor !== key) {
    const current = session;
    // Leave the finished board on screen for a moment first.
    setTimeout(() => { if (session === current && keyOf(session.match) === key && resultFor !== key) { resultFor = key; resultSound(); render(); } }, RESULT_DELAY_MS);
  }
  render();
}

function endSession() {
  session?.close();
  session = null;
  gameView?.view.destroy();
  gameView = null;
}

// ---------------------------------------------------------------- online matches
function saveOnline(match, over = false) {
  const { role, code, friendId, format, game, options, playlist, link } = online;
  saveSlot('online', { role, code, friendId, format, game, options, playlist, opponentId: link?.opponentId || null, over, match: match ? match.toSnapshot() : null });
}

function hostGame() {
  connect({ role: 'host', code: newRoomCode(), ...chosenMatch() });
}

function joinGame() {
  if (joinCode.length === CODE_LENGTH) connect({ role: 'guest', code: joinCode });
}

// Two people who have played before: no code, always a Quick 5.
function meetFriend(friend) {
  connect({ role: pairRole(myself().id, friend.id), friendId: friend.id, opponentId: friend.id, format: 'quick5', game: openingStep({ format: 'quick5' }) });
}

// Also used to get back into a match, in which case `match` and `opponentId`
// are already known.
async function connect({ role, code = null, friendId = null, format = 'single', game = null, options = {}, playlist = null, opponentId = null, match = null }) {
  const attempt = { role, code, friendId, format, game, options, playlist, opponentId };
  online = attempt;
  lostAt = null;
  keepWaiting = false;
  screen = match ? 'connecting' : friendId ? 'meeting' : role === 'host' ? 'waiting' : 'connecting';
  dialogs = [];
  Diagnostics.startAttempt(role);
  render();
  try {
    if (game) await loadGame(game); // ready before anyone joins
    attempt.transport = await openRoom(friendId ? pairRoom(findFriend(friendId).pairKey) : code, {
      retryMs: RETRY_MS[role],
      onNote: (text) => { Diagnostics.note(text); if (online === attempt && screen === 'meeting') render(); },
    });
  } catch (err) {
    if (online !== attempt) return;
    const kind = err?.name; // such as TypeError when the download fails
    Diagnostics.note(`couldn't open the room: ${kind}`);
    connectionFailed('offline');
    return;
  }
  if (online !== attempt) { attempt.transport.leave(); return; } // cancelled meanwhile
  Diagnostics.note('room opened');
  attempt.link = new Link({ role, transport: attempt.transport, me: myself(), opponentId, match }, {
    createMatch: (guest) => Match.create({ mode: 'online', format, gameId: game, playlist, options, names: { host: myself().name, guest } }),
    onChange: () => { if (online === attempt) onLinkChange(); },
    onNote: Diagnostics.note,
    onNext: (step) => { if (session && step === session.match.gameNumber && session.match.kind === 'game') session.advance(); },
    pairKeyFor,
    onFriend: rememberFriend,
  });
  attempt.watch = setInterval(watchConnection, 1000);
  if (match) startSession({ match, link: attempt.link, timerOn: true });
  else {
    if (role === 'host' && !friendId) saveOnline(null);
    if (role === 'guest' && !friendId) attempt.giveUp = setTimeout(() => connectionFailed(attempt.transport.wasBlocked() ? 'blocked' : attempt.transport.serversOpen() ? 'no-peer' : 'no-servers'), JOIN_LIMIT_MS);
    render();
  }
}

async function watchConnection() {
  const { transport, link } = online;
  Diagnostics.set({ servers: transport.serversOpen() });
  if (link.peerId && Diagnostics.current().link === 'unknown') {
    const type = await transport.linkType(link.peerId).catch(() => 'unknown');
    if (type !== 'unknown') { Diagnostics.set({ link: type }); Diagnostics.note(`link is ${type}`); }
  }
  if (session && link.status !== 'connected') render(); // the return countdown
}

function onLinkChange() {
  const { link } = online;
  if (link.status === 'connected') {
    clearTimeout(online.giveUp);
    Diagnostics.connected();
    lostAt = null;
    keepWaiting = false;
  } else if (link.status === 'lost') {
    lostAt ??= Date.now();
    Diagnostics.set({ state: 'lost', link: 'unknown' });
  } else if (link.status === 'full' || (link.status === 'version' && !session)) {
    connectionFailed(link.status);
    return;
  }
  if (link.match && !session) startSession({ link, timerOn: true });
  else if (session) session.update();
  else render();
}

function connectionFailed(reason) {
  Diagnostics.failed(reason);
  const { role, friendId } = online;
  leaveRoom();
  screen = role === 'host' || friendId ? 'menu' : 'join';
  openDialog('failed', { reason });
}

function leaveRoom({ quit = false } = {}) {
  if (!online) return;
  clearInterval(online.watch);
  clearTimeout(online.giveUp);
  if (online.link) online.link.leave({ quit });
  else online.transport?.leave();
  online = null;
  saveSlot('online', null);
  if (Diagnostics.current().state !== 'failed') Diagnostics.set({ state: 'closed' });
}

async function rejoin() {
  const saved = loadSlot('online');
  if (!saved || saved.over || !['host', 'guest'].includes(saved.role) || !(saved.friendId ? findFriend(saved.friendId) : cleanCode(saved.code).length === CODE_LENGTH)) { saveSlot('online', null); render(); return; }
  let match = null;
  if (saved.match) {
    await loadGame(saved.match.gameId);
    match = Match.fromSnapshot(saved.match);
  }
  if (!match && (saved.role === 'guest' || !isGame(saved.game) || (saved.format === 'playlist' && !saved.playlist))) { saveSlot('online', null); render(); return; }
  connect({ ...saved, match });
}

// ---------------------------------------------------------------- leaving
function leaveMatch() {
  const over = !!session?.match.finished();
  if (online) {
    if (session && !over) session.giveUp('@quit');
    endSession();
    leaveRoom({ quit: true });
  } else endSession();
  dialogs = [];
  go('menu');
}

function askToLeave() {
  openDialog('confirm', { message: online ? T.pause.confirmOnline : T.pause.confirmLocal, yes: T.pause.go, no: T.pause.stay, onYes: leaveMatch });
}

function pause() {
  if (session?.runsOn) { if (!document.hidden) openDialog('running'); return; }
  if (session && !session.match.finished()) session.setPaused(true);
}

// Another single game with the same person.
function playAnother(gameId) {
  dialogs = [];
  session.playAgain({ gameId, options: optionsFor(gameId) });
}

// ---------------------------------------------------------------- menu screens
const SCREENS = {
  menu() {
    const local = loadSlot('local');
    const rejoinable = loadSlot('online');
    return h('div', { class: 'page menu' },
      h('header', { class: 'logo' }, h('div', { class: 'logo-pieces' }, piece('host'), piece('guest')), h('h1', {}, T.title), h('p', {}, T.tagline)),
      h('nav', { class: 'stack' },
        rejoinable && !rejoinable.over && button(T.menu.continueOnline, rejoin, 'primary'),
        local && button(T.menu.continue, continueLocal, rejoinable ? '' : 'primary'),
        getFriends().slice(0, 2).map((friend, i) => button(T.menu.playWith(friend.name), () => meetFriend(friend), local || rejoinable || i ? '' : 'primary')),
        button(T.menu.host, () => { setupMode = 'host'; go('setup'); }, local || rejoinable || getFriends().length ? '' : 'primary'),
        button(T.menu.join, () => go('join')),
        button(T.menu.local, () => { setupMode = 'local'; go('setup'); }),
        button(T.menu.computer, () => { setupMode = 'computer'; go('setup'); }),
        h('div', { class: 'row' }, button(T.menu.help, () => openDialog('help'), 'quiet'), button(T.menu.settings, () => openDialog('settings'), 'quiet'))));
  },

  setup() {
    const s = getSettings();
    const change = (changes) => { changeSettings(changes); render(); };
    const format = formatNow();
    const single = format === 'single';
    const start = button(setupMode === 'host' ? T.setup.hostButton : T.start, () => (setupMode === 'host' ? hostGame() : startLocal(setupMode)), 'primary');
    start.disabled = format === 'playlist' && playlistNow().length < PLAYLIST_MIN;
    return h('div', { class: 'page' },
      h('h2', {}, T.setup[setupMode]),
      choices(T.setup.format, T.setup.formats, format, (next) => change({ format: next })),
      !single && h('p', { class: 'note' }, T.setup.formatHints[format]),
      format === 'playlist' && playlistField((playlist) => change({ playlist })),
      single && h('div', { class: 'field' }, h('span', { class: 'field-label' }, T.setup.game), gameTiles(s.game, (game) => change({ game }))),
      single && h('p', { class: 'note' }, T.games[s.game].how),
      single && s.game === 'tic-tac-toe' && choices(T.setup.style, T.setup.modes, s.mode, (mode) => change({ mode })),
      single && s.game === 'tic-tac-toe' && h('p', { class: 'note' }, T.setup.modeHints[s.mode]),
      setupMode === 'computer' && choices(T.setup.level, T.setup.levels, s.level, (level) => change({ level })),
      setupMode !== 'computer' && nameField(T.setup.yourName, 'name', 'Player'),
      setupMode === 'local' && nameField(T.setup.rivalName, 'rivalName', T.setup.rivalDefault),
      h('div', { class: 'stack end' },
        start,
        button(T.back, () => go('menu'), 'quiet')));
  },

  join() {
    const submit = button(T.online.join, joinGame, 'primary');
    submit.disabled = joinCode.length !== CODE_LENGTH;
    return h('form', { class: 'page', onsubmit: (e) => { e.preventDefault(); joinGame(); } },
      h('h2', {}, T.menu.join),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, T.online.enterCode),
        h('input', { class: 'code-input', type: 'text', value: joinCode, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go',
          oninput: (e) => { joinCode = cleanCode(e.target.value); e.target.value = joinCode; submit.disabled = joinCode.length !== CODE_LENGTH; } })),
      nameField(T.setup.yourName, 'name', 'Player'),
      h('div', { class: 'stack end' }, submit, button(T.back, () => go('menu'), 'quiet')));
  },

  waiting() {
    const link = `${location.origin}${location.pathname}#join=${online.code}`;
    const grid = qrGrid(link);
    const size = grid.length + 8;
    const code = h('div', { class: 'qr', role: 'img', 'aria-label': T.online.qr });
    code.innerHTML = `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path d="${qrPath(grid)}"/></svg>`;
    return h('div', { class: 'page center' },
      h('h2', {}, T.online.code),
      h('p', { class: 'room-code' }, online.code),
      code,
      h('p', { class: 'note' }, T.online.readOut),
      h('p', { class: 'waiting' }, T.online.waiting),
      h('div', { class: 'stack end' }, button(T.online.details, () => openDialog('details')), button(T.cancel, cancelRoom, 'quiet')));
  },

  meeting() {
    const { name } = findFriend(online.friendId);
    return h('div', { class: 'page center' },
      h('h2', {}, T.online.meeting(name)), h('div', { class: 'spinner' }), h('p', { class: 'note' }, T.online.meetingHint(name)), online.transport?.wasBlocked() && h('p', {}, T.online.failures.blocked),
      h('div', { class: 'stack end' }, button(T.online.useCode, () => { leaveRoom(); setupMode = 'host'; go('setup'); }), button(T.online.details, () => openDialog('details')), button(T.cancel, cancelRoom, 'quiet')));
  },

  connecting() {
    return h('div', { class: 'page center' },
      h('h2', {}, T.online.connecting), h('div', { class: 'spinner' }), h('p', { class: 'note' }, T.online.connectingHint),
      h('div', { class: 'stack end' }, button(T.online.details, () => openDialog('details')), button(T.cancel, cancelRoom, 'quiet')));
  },
};

function cancelRoom() {
  leaveRoom();
  go('menu');
}

// ---------------------------------------------------------------- game screen
const timerBar = h('div', { class: 'timer' }, h('i'));

function drawTimer(time) {
  timerBar.classList.toggle('on', !!time);
  timerBar.classList.toggle('low', !!time && time.seconds <= 10);
  if (time) timerBar.firstChild.style.transform = `scaleX(${time.fraction})`;
}

function turnText() {
  const active = session.match.log.activeSeats();
  const { kind, starter } = session.match;
  if (kind === 'ban') return T.series.ban;
  if (kind === 'choose') return nameOf(starter) === T.you ? T.series.youChoose : T.series.chooses(nameOf(starter));
  if (kind === 'starter' || kind === 'decider') return T.series[kind];
  if (session.outcome) return T.game.over;
  if (session.mode !== 'local') {
    if (active.length === 2) return session.match.gameId === 'shooting-gallery' ? T.game.bothPlay : T.game.bothTurn;
    if (active.includes(session.viewer)) return T.game.yourTurn;
    return session.mode === 'online' ? T.game.waitingFor(nameOf(active[0])) : T.game.turnOf(nameOf(active[0]));
  }
  return T.game.turnOf(nameOf(session.cover || (active.includes(session.viewer) ? session.viewer : active[0])));
}

// Under the names: where the series stands.
function strip() {
  const { match } = session;
  if (!match.isSeries) return [];
  const results = match.results();
  const now = Math.min(results.length, match.games - 1);
  return [
    h('span', { class: 'dots-row', 'aria-hidden': 'true' }, Array.from({ length: match.games }, (_, i) => h('i', {
      class: `${results[i]?.winner || 'todo'}${i === now && !results[i] ? ' now' : ''}${i === match.games - 1 ? ' final' : ''}`,
    }))),
    h('span', {}, T.series.gameOf(Math.min(match.round, match.games), match.games)), match.isFinal && h('b', {}, T.series.double),
  ].filter(Boolean);
}

const frame = { strip: h('p', { class: 'strip' }), status: h('p', { class: 'status', 'aria-live': 'polite' }), head: h('header', { class: 'players' }), stage: h('div', { class: 'stage' }) };
const gamePage = h('div', { class: 'game' }, frame.head, timerBar, frame.strip, frame.status, frame.stage);

function drawGame() {
  const { match } = session;
  const active = match.log.activeSeats();
  const score = match.score();
  const plate = (seat) => h('div', { class: `plate ${seat}${active.includes(seat) ? ' active' : ''}` },
    piece(seat), h('span', { class: 'plate-name' }, nameOf(seat)), h('b', { 'aria-label': `${score[seat]} ${T.game.wins}` }, String(score[seat])));
  frame.head.replaceChildren(plate('host'), h('button', { class: 'pause', type: 'button', 'aria-label': T.game.pause, disabled: !!match.finished(), onclick: pause }, h('i'), h('i')), plate('guest'));
  frame.status.textContent = turnText();
  frame.strip.replaceChildren(...strip());

  // Nothing of the last player's view may stay behind the cover.
  const view = session.view();
  const key = view && `${match.id}:${match.gameNumber}:${match.rules.hasSecrets ? session.viewer : ''}`;
  if (gameView && gameView.key !== key) { gameView.view.destroy(); gameView = null; }
  if (!view) return;
  gameView ||= { key, view: match.rules.mount(frame.stage, { onMove: (move) => session?.act(move), playSound, settings: getSettings() }) };
  gameView.view.update(view, { canAct: session.canAct(), names: shownNames(), history: match.history, bans: match.bans || [], samePhone: session.mode === 'local', online: !!online });
}

// ---------------------------------------------------------------- dialogs
// The one the match itself calls for, if any.
function matchDialog() {
  if (screen !== 'game' || !session) return null;
  if (session.match.finished()) return resultFor ? 'result' : null;
  if (session.runsOn) return null;
  if (session.paused) return 'pause';
  if (!session.connected || session.link?.opponentPaused) return 'waiting';
  if (session.reading) return 'rules';
  if (session.link?.opponentReading) return 'waiting';
  if (session.cover) return 'cover';
  return session.outcome && resultFor && session.match.kind === 'game' ? 'result' : null;
}

const titleFor = (winner, [you, them, named]) => (session.mode === 'local' ? named(nameOf(winner)) : winner === session.viewer ? you : them);
const forfeitLine = (forfeit) => forfeit && h('p', {}, T.result.forfeit[forfeit.reason](nameOf(forfeit.seat)));
const scoreLine = ({ host, guest }) => h('p', { class: 'tally' }, `${nameOf('host')} ${host} – ${guest} ${nameOf('guest')}`);

// Between the games of a series.
function gameResult(match) {
  const { outcome } = session;
  const won = match.pointsJustWon();
  const chooser = nameOf(match.nextChooser);
  return [
    outcome.winner !== 'draw' && piece(outcome.winner),
    h('h2', {}, outcome.winner === 'draw' ? T.result.draw : titleFor(outcome.winner, [T.result.youWin, T.result.youLose, T.result.wins])),
    forfeitLine(outcome.forfeit),
    h('p', { class: 'points' }, outcome.winner === 'draw' ? T.series.each(won.host) : `${nameOf(outcome.winner)}: ${T.series.points(won[outcome.winner])}`),
    scoreLine(match.score()),
    h('p', { class: 'note' }, match.needsDecider ? T.series.level : match.nextUp ? T.series.upNext(T.games[match.nextUp].name) : chooser === T.you ? T.series.nextYou : T.series.next(chooser)),
    button(T.series.continue, () => session.advance(), 'primary'),
    button(T.pause.leave, askToLeave, 'quiet'),
  ];
}

function finalResult(match, link, end) {
  const { outcome } = session;
  const totals = match.totals();
  const opponent = link && nameOf(link.seat === 'host' ? 'guest' : 'host');
  const gone = link && link.status !== 'connected';
  const titles = match.isSeries ? [T.series.winYou, T.series.loseYou, T.series.win] : [T.result.youWin, T.result.youLose, T.result.wins];
  return [
    end.winner !== 'draw' && piece(end.winner),
    h('h2', {}, end.winner === 'draw' ? T.result.draw : titleFor(end.winner, titles)),
    forfeitLine(end.forfeit),
    end.decider && h('p', {}, T.series.byDecider),
    !match.isSeries && !end.forfeit && outcome.detail && h('p', {}, `${T.result.detail[match.gameId]}: ${outcome.detail}`),
    scoreLine(match.score()),
    match.isSeries && h('ol', { class: 'summary' }, match.results().map(({ gameId, winner }) => h('li', {}, gameIcon(gameId), h('span', {}, T.games[gameId].name), h('b', {}, winner === 'draw' ? T.series.drawn : nameOf(winner))))),
    match.isSeries && totals.host + totals.guest > 1 && h('p', { class: 'note' }, T.series.matches(nameOf('host'), totals.host, totals.guest, nameOf('guest'))),
    totals.draw > 0 && h('p', { class: 'note' }, T.game.draws(totals.draw)),
    gone && h('p', { class: 'note' }, T.result.left(opponent)),
    !gone && link?.opponentWantsRematch && h('p', { class: 'note' }, T.result.wantsRematch(opponent)),
    !gone && session.leads && button(T.result.rematch, () => session.playAgain(), 'primary'),
    !gone && session.leads && !match.isSeries && button(T.result.another, () => openDialog('pick')),
    !gone && !session.leads && (askedRematch ? h('p', { class: 'note' }, T.result.asked) : button(T.result.askRematch, () => { askedRematch = true; link.requestRematch(); render(); }, 'primary')),
    button(T.result.menu, leaveMatch, 'quiet'),
  ];
}

const DIALOGS = {
  pause: () => [h('h2', {}, T.pause.title), online && h('p', { class: 'note' }, T.pause.online),
    button(T.pause.resume, () => session.setPaused(false), 'primary'), isListed(session.match.gameId) && button(T.menu.help, () => openDialog('card', { gameId: session.match.gameId })), button(getSettings().muted ? T.settings.unmute : T.settings.mute, () => { changeSettings({ muted: !getSettings().muted }); render(); }), button(T.menu.settings, () => openDialog('settings')),
    button(T.pause.leave, askToLeave, 'quiet')],

  // Before a game, for whoever hasn't played it on this phone.
  rules: () => [...helpCard(session.match.gameId, session.match.options?.mode), online && h('p', { class: 'note' }, T.help.soon), button(T.help.ready, ready, 'primary')],

  help: () => [h('h2', {}, T.help.title), h('p', { class: 'note' }, T.help.pick), gameTiles(null, (gameId) => openDialog('card', { gameId })), button(T.close, closeDialog, 'quiet')],

  card: ({ gameId }) => (session
    ? [...helpCard(gameId, session.match.options?.mode), button(T.help.done, closeDialog, 'primary')]
    : [...helpCard(gameId), button(T.help.try, () => tryGame(gameId), 'primary'), button(T.help.another, closeDialog, 'quiet')]),

  // The clock doesn't stop for this one.
  running: () => [h('h2', {}, T.pause.running), button(T.pause.resume, closeDialog, 'primary'), button(T.pause.leave, askToLeave, 'quiet')],

  confirm: ({ message, yes, no, onYes }) => [h('p', { class: 'big' }, message), button(no, closeDialog, 'primary'), button(yes, onYes, 'quiet')],

  cover: () => [piece(session.cover), h('h2', {}, T.cover.title(nameOf(session.cover))), h('p', {}, T.cover.hint),
    button(T.cover.ready(nameOf(session.cover)), () => session.acceptCover(), 'primary')],

  waiting() {
    const { link } = session;
    const name = nameOf(link.seat === 'host' ? 'guest' : 'host');
    if (link.status === 'connected' && !link.opponentPaused) return [h('h2', {}, T.help.reading(name)), h('p', {}, T.help.readingHint), button(T.pause.leave, askToLeave, 'quiet')];
    if (link.status === 'connected') return [h('h2', {}, T.away.paused(name)), h('p', {}, T.away.pausedHint), button(T.pause.leave, askToLeave, 'quiet')];
    const details = button(T.online.details, () => openDialog('details'));
    if (lostAt === null) return [h('h2', {}, T.away.rejoining), h('div', { class: 'spinner' }), h('p', {}, T.away.waitHint), details, button(T.pause.leave, askToLeave, 'quiet')];
    const left = Math.ceil(RETURN_SECONDS - (Date.now() - lostAt) / 1000);
    if (left > 0 || keepWaiting) return [h('h2', {}, T.away.lost(name)), h('div', { class: 'spinner' }), h('p', {}, left > 0 ? T.away.lostHint(left) : T.away.waitHint), details, !(left > 0) && button(T.away.claim, () => session.giveUp('@claim'))];
    return [h('h2', {}, T.away.lost(name)), h('p', {}, T.away.gone), button(T.away.keepWaiting, () => { keepWaiting = true; render(); }, 'primary'), button(T.away.claim, () => session.giveUp('@claim')), details];
  },

  result() {
    const { match, link } = session;
    const end = match.finished();
    return match.isSeries && !end ? gameResult(match, link) : finalResult(match, link, end);
  },

  pick: () => [h('h2', {}, T.result.pickGame), gameTiles(session.match.gameId, playAnother), button(T.cancel, closeDialog, 'quiet')],

  failed: ({ reason }) => [h('h2', {}, T.online.failedTitle), h('p', {}, T.online.failures[reason] || T.online[reason]),
    button(T.close, closeDialog, 'primary'), button(T.online.details, () => openDialog('details'))],

  settings() {
    const s = getSettings();
    return [h('h2', {}, T.settings.title), nameField(T.setup.yourName, 'name', 'Player'),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, T.settings.volume),
        h('input', { type: 'range', min: 0, max: 100, step: 5, value: s.muted ? 0 : s.volume, onchange: (e) => { changeSettings({ volume: Number(e.target.value), muted: e.target.value === '0' }); playSound('place'); } })),
      choices(T.settings.theme, T.settings.themes, s.theme, (theme) => { changeSettings({ theme }); applyTheme(); render(); }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.timer, onchange: (e) => {
        changeSettings({ timer: e.target.checked });
        if (session && !online) { session.timerOn = e.target.checked; session.update(); }
      } }), h('span', {}, T.settings.timer, h('small', {}, T.settings.timerHint))),
      choices(T.help.setting, T.help.settings, s.help, (help) => { changeSettings({ help }); render(); }),
      !session && getFriends().length > 0 && h('div', { class: 'field' }, h('span', { class: 'field-label' }, T.settings.friends),
        getFriends().map(({ id, name }) => h('div', { class: 'friend' }, h('span', {}, name), h('button', { class: 'btn', type: 'button', 'aria-label': T.settings.removeLabel(name), onclick: () => { forgetFriend(id); render(); } }, T.settings.remove)))),
      button(T.online.details, () => openDialog('details')),
      h('p', { class: 'note' }, T.settings.about), h('p', { class: 'note' }, T.settings.version(APP_VERSION)),
      button(T.close, closeDialog, 'primary')];
  },

  details() {
    const d = Diagnostics.current();
    const text = T.details;
    const rows = [[text.state, text.states[d.state]], [text.link, text.links[d.link]], [text.servers, d.servers ?? '–'],
      [text.time, d.connectSeconds === null ? '–' : text.seconds(d.connectSeconds)], [text.failure, d.failure || text.none]];
    const copy = button(text.copy, async () => {
      try { await navigator.clipboard.writeText(Diagnostics.asText()); copy.textContent = text.copied; } catch (err) { copy.textContent = text.copyFailed; }
    });
    return [h('h2', {}, text.title), h('dl', {}, rows.map(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])),
      h('pre', {}, d.notes.join('\n')), h('p', { class: 'note' }, text.private), copy, button(T.close, closeDialog, 'primary')];
  },
};

const currentDialog = () => dialogs.at(-1)?.kind || matchDialog();

let shownDialog = null;
function drawDialog() {
  const kind = currentDialog();
  if (kind !== 'rules' && kind !== 'card') stopDemo();
  if (!kind) { overlay.replaceChildren(); shownDialog = null; return; }
  const content = h('div', { class: `sheet sheet-${kind}`, role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, DIALOGS[kind](dialogs.at(-1) || {}));
  const isNew = shownDialog !== kind;
  if (!isNew) content.classList.add('steady');
  const scroll = isNew ? 0 : overlay.querySelector('.sheet')?.scrollTop || 0;
  overlay.replaceChildren(h('div', { class: `backdrop behind-${kind}` }, content));
  content.scrollTop = scroll;
  if (isNew) content.focus();
  shownDialog = kind;
}

// ---------------------------------------------------------------- drawing it all
let shownPage = null;
function render() {
  if (screen === 'game' && session) {
    shownPage = null;
    if (app.firstChild !== gamePage) app.replaceChildren(gamePage);
    drawGame();
  } else {
    const name = screen === 'game' ? 'menu' : screen;
    const page = SCREENS[name]();
    // The same page redrawn stays where it was scrolled to.
    const top = shownPage === name ? app.firstChild?.scrollTop || 0 : 0;
    const listed = app.querySelectorAll('.chip').length;
    app.replaceChildren(page);
    page.scrollTop = top;
    if (shownPage === name && page.querySelectorAll('.chip').length > listed) page.querySelector('.playlist').scrollLeft = 9999;
    shownPage = name;
  }
  drawDialog();
  app.inert = !!currentDialog();
  keepAwake(screen === 'game' || screen === 'waiting' || screen === 'connecting');
  navigation.refresh();
}

function applyTheme() {
  document.documentElement.dataset.theme = getSettings().theme;
}

const navigation = createNavigation({
  where: () => ({ screen, dialog: currentDialog() }),
  act(action) {
    ({
      'close-dialog': closeDialog,
      pause,
      resume: () => session.setPaused(false),
      'leave-result': leaveMatch,
      'cancel-room': cancelRoom,
      menu: () => go('menu'),
    })[action]();
  },
});

// A link from a QR code: fill in the code and let the player press Join.
function openJoinLink() {
  const code = cleanCode(new URLSearchParams(location.hash.slice(1)).get('join'));
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  if (code.length !== CODE_LENGTH || session || online) return false;
  joinCode = code;
  go('join');
  return true;
}

function boot() {
  applyTheme();
  preventAccidents();
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('click', (e) => { if (e.target.closest('.btn, .choice, .pause, .small-tiles .tile')) playSound('tap'); });
  window.addEventListener('hashchange', openJoinLink);
  if (openJoinLink()) return;
  render();
  const saved = loadSlot('online');
  if (saved && !saved.over && Date.now() - saved.savedAt < REJOIN_WITHIN_MS) rejoin();
}

boot();
