// main.js
// Startup, the menu screens, and the glue between a Session and what's shown.
// Everything on screen is drawn from the state below by render().

import { T, TEXTS, LANGUAGES, language, languageToOffer } from './text.js';
import { h, piece, pinned } from './shell/dom.js';
import { gameIcon, sign, labeled, emblem, styleSign } from './shell/icons.js';
import { playSound, playMusic } from './shell/audio.js';
import { getFriends, findFriend, rememberFriend, forgetFriend, pairKeyFor, pairRoom, pairRole } from './shell/friends.js';
import { GAMES, CLASSIC, loadGame, loadDemo, isGame, isListed, stylesOf, cleanStyle } from './games/index.js';
import { Match, openingStep } from './shell/match.js';
import { FORMATS, PLAYLIST_MIN } from './shell/series.js';
import { createDemo } from './shell/demo.js';
import { Session } from './shell/session.js';
import { Link } from './shell/link.js';
import { openRoom, newRoomCode, cleanCode, CODE_LENGTH } from './shell/network.js';
import { getSettings, changeSettings, myself, saveSlot, loadSlot, read, write } from './shell/save.js';
import { createNavigation } from './shell/navigation.js';
import { cleanName, NAME_LENGTH } from './shell/messages.js';
import { keepAwake, watchTouches, preventAccidents } from './shell/phone.js';
import { qrGrid, qrPath } from './shell/qr.js';
import * as Diagnostics from './shell/diagnostics.js';
import * as Updates from './shell/updates.js';
import { record } from './shell/records.js';
import { dayOf, dailyGames, dailyResult, saveDaily } from './shell/daily.js';
import { createReactions } from './shell/reactions.js';
import { styleButtons } from './shell/hands.js';
import { FACE_OFF_MS } from './shell/throw.js';
import { createLogo } from './shell/logo.js';
import { createExtras } from './extras.js';

const app = document.getElementById('app');
const overlay = document.getElementById('overlay');
const JOIN_LIMIT_MS = 45000;
// The guest does most of the retrying, so the two rarely restart together.
const RETRY_MS = { host: 60000, guest: 16000 };
const RETURN_SECONDS = 45;
const RESULT_DELAY_MS = 1600;
const LAST_MOVE_MS = 550;
const AFTER_FINISH_MS = 450;
const FINISH_SOUNDS = { 'nine-mens-morris': 'sweep', checkers: 'sweep', 'sea-battle': 'sink', dominoes: 'cascade' };
const REJOIN_WITHIN_MS = 5 * 60 * 1000; // reopened this soon: go straight back in

let screen = 'menu'; // menu | daily | records | setup | join | waiting | connecting | meeting | game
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
const button = (icon, words, onclick, className = '') => h('button', { class: `btn ${className}`, type: 'button', onclick }, labeled(icon, words));
// Every dialog that's only for looking ends with the same one. Green is kept
// for going ahead with something.
const closeButton = () => button('close', T.close, closeDialog, 'quiet');
const fieldLabel = (icon, words) => h('span', { class: 'field-label' }, icon && sign(icon), words);

const CHOICE_SIGNS = {
  single: 'one', quick5: 'bolt', ten: 'trophy', dozen: 'star', playlist: 'list', easy: 'easy', normal: 'normal', hard: 'hard',
  auto: 'auto', light: 'light', dark: 'dark', first: 'one', always: 'check', never: 'close',
};

function choices(label, options, current, onPick, signFor = (value) => CHOICE_SIGNS[value]) {
  return h('div', { class: 'field' }, fieldLabel(null, label),
    h('div', { class: 'choices', role: 'group', 'aria-label': label }, Object.entries(options).map(([value, name]) => h('button', {
      class: `choice${value === current ? ' on' : ''}`, type: 'button', 'aria-pressed': String(value === current), onclick: () => onPick(value),
    }, labeled(signFor(value), name)))));
}

// The styles of a game that has more than one. The last one used is kept.
const styleNow = (gameId) => cleanStyle(gameId, getSettings().styles?.[gameId]);
const setStyle = (gameId, mode) => { changeSettings({ styles: { ...getSettings().styles, [gameId]: mode } }); render(); };
const styleField = (gameId) => stylesOf(gameId) && [
  choices(T.setup.style, Object.fromEntries(stylesOf(gameId).map((mode) => [mode, T.styles[gameId][mode].name])), styleNow(gameId), (mode) => setStyle(gameId, mode), styleSign),
  h('p', { class: 'note' }, T.styles[gameId][styleNow(gameId)].hint),
];

// `badge(id)` can add things to a tile, which marks it as picked.
const gameTiles = (current, onPick, badge = () => null) => h('div', { class: 'tiles small-tiles' }, GAMES.map(({ id, type }) => {
  const mark = badge(id);
  const isOn = current === id || !!mark;
  return h('button', { class: `tile type-${type}${isOn ? ' on' : ''}`, type: 'button', 'aria-pressed': String(isOn), onclick: () => onPick(id) }, gameIcon(id), h('b', {}, T.games[id].name), mark);
}));

// Tap a game to add it to the end, tap it again to take it off. The numbers
// are the order they're played in.
function playlistField(onChange) {
  const list = playlistNow();
  const badge = (id) => {
    const n = list.indexOf(id) + 1;
    const isLast = n === list.length && n >= PLAYLIST_MIN;
    return n > 0 && [h('span', { class: `badge${isLast ? ' double' : ''}` }, String(n)), isLast && h('small', { class: 'double-note' }, T.setup.double)];
  };
  return h('div', { class: 'field' },
    h('div', { class: 'field-head' }, fieldLabel('list', T.setup.playlist(list.length)), h('button', { class: 'btn quiet', type: 'button', disabled: !list.length, onclick: () => onChange([]) }, labeled('trash', T.setup.clear))),
    gameTiles(null, (id) => onChange(list.includes(id) ? list.filter((other) => other !== id) : [...list, id]), badge));
}

// One line for each game in the playlist that has a choice.
function playlistStyles() {
  const styled = playlistNow().filter(stylesOf);
  return styled.length > 0 && h('div', { class: 'field' }, fieldLabel(null, T.setup.styles), h('div', { class: 'style-rows' }, styled.map((id) => {
    const now = styleNow(id);
    return h('div', { class: 'style-row' }, gameIcon(id), h('span', {}, T.games[id].name),
      h('div', { class: 'choices', role: 'group', 'aria-label': T.setup.styleOf(T.games[id].name) }, stylesOf(id).map((mode) => h('button', { class: `choice${mode === now ? ' on' : ''}`, type: 'button', 'aria-pressed': String(mode === now), onclick: () => setStyle(id, mode) }, T.styles[id][mode].name))),
      now !== CLASSIC && h('small', {}, T.styles[id][now].hint));
  })));
}

function nameField(label, key, placeholder) {
  return h('label', { class: 'field' }, fieldLabel('person', label),
    h('input', { type: 'text', maxlength: NAME_LENGTH, value: getSettings()[key], placeholder, autocomplete: 'off', enterkeyhint: 'done',
      oninput: (e) => changeSettings({ [key]: e.target.value }) }));
}

// What's picked on the setup screen: { format, game, options, playlist }.
// `game` is whatever opens the match, which isn't always a game.
function chosenMatch() {
  const { game } = getSettings();
  const format = formatNow();
  if (format !== 'single') {
    const playlist = format === 'playlist' ? playlistNow() : null;
    return { format, game: openingStep({ format, playlist }), options: playlist ? { modes: Object.fromEntries(playlist.filter(stylesOf).map((id) => [id, styleNow(id)])) } : {}, playlist };
  }
  const id = isListed(game) ? game : GAMES[0].id;
  return { format, game: id, options: optionsFor(id), playlist: null };
}
const formatNow = () => (Object.hasOwn(FORMATS, getSettings().format) ? getSettings().format : 'quick5');
const playlistNow = () => [...new Set(Array.isArray(getSettings().playlist) ? getSettings().playlist : [])].filter(isListed);
const optionsFor = (gameId, mode = styleNow(gameId)) => (stylesOf(gameId) ? { mode } : {});
// Online, your own side is always "You", as it is against the computer. Those
// words come from here, not from the match, which may be from another language.
function shownNames() {
  const { names, mode } = session.match;
  if (mode === 'computer') return { host: T.you, guest: T.computer };
  if (!online) return names;
  const rival = session.link.seat === 'host' ? 'guest' : 'host';
  return { [session.link.seat]: T.you, [rival]: names[rival] === TEXTS.en.setup.nameDefault ? T.setup.nameDefault : names[rival] };
}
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
  if (dialogs.pop()?.kind === 'language') changeSettings({ language }); // no answer is a no
  render();
}

// ---------------------------------------------------------------- local matches
async function startLocal(mode) {
  await startMatch(mode, chosenMatch());
}

async function startMatch(mode, { format, game, options, playlist }) {
  const { level } = getSettings();
  await Promise.all([loadGame(game), loadGame('throw')]);
  const names = mode === 'computer'
    ? { host: T.you, guest: T.computer }
    : { host: cleanName(getSettings().name, T.setup.nameDefault), guest: cleanName(getSettings().rivalName, T.setup.rivalDefault) };
  if (names.host === names.guest) names.guest = T.setup.rivalDefault;
  play(Match.create({ mode, format, gameId: game, playlist, level: mode === 'computer' ? level : null, options, names }));
}

// The day's three games. An unfinished one is picked up where it was left.
async function startDaily() {
  const daily = dayOf();
  if (savedDaily(daily)) { await continueLocal('today'); return; }
  const playlist = dailyGames(daily);
  await loadGame(playlist[0]);
  play(Match.create({ mode: 'computer', format: 'playlist', playlist, level: 'normal', daily, names: { host: T.you, guest: T.computer } }));
}

function savedDaily(day) {
  const saved = loadSlot('today');
  return saved?.match.daily === day ? saved : null;
}

async function continueLocal(slot = 'local') {
  const saved = loadSlot(slot);
  const match = saved && isGame(saved.match.gameId) && await loadGame(saved.match.gameId) && Match.fromSnapshot(saved.match);
  if (match) play(match);
  else { saveSlot(slot, null); render(); }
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
// Each style is explained the first time too.
const helpKey = (gameId, mode = CLASSIC) => (mode === CLASSIC ? gameId : `${gameId}-${mode}`);
function needsHelp(gameId, mode) {
  const { help, helped } = getSettings();
  return help === 'always' || (help !== 'never' && !helped.includes(helpKey(gameId, mode)));
}
function helpSeen(key) {
  const { helped } = getSettings();
  if (!helped.includes(key)) changeSettings({ helped: [...helped, key] });
}

function ready() {
  helpSeen(helpKey(session.match.gameId, session.match.state.mode));
  session.doneReading();
}

// Straight from the card to a game against the computer.
function tryGame(gameId) {
  dialogs = [];
  startMatch('computer', { format: 'single', game: gameId, options: optionsFor(gameId), playlist: null });
  helpSeen(helpKey(gameId, styleNow(gameId)));
}

// The card's animation keeps running while the rest of the screen is redrawn.
let demo = null; // { gameId, mode, el, player }
function demoFor(gameId, mode) {
  if (demo?.gameId === gameId && demo.mode === mode) return demo.el;
  stopDemo();
  const current = { gameId, mode, el: h('div', { class: 'demo-place' }), player: null };
  demo = current;
  Promise.all([loadGame(gameId), loadDemo(gameId)]).then(([rules, script]) => {
    if (demo !== current) return;
    current.player = createDemo(rules, script[mode] || script);
    current.el.replaceChildren(current.player.el);
  }).catch(() => {}); // the words are enough without it
  return current.el;
}
function stopDemo() {
  demo?.player?.destroy();
  demo = null;
}

function helpCard(gameId, mode = styleNow(gameId)) {
  const lines = T.help.lines[helpKey(gameId, mode)];
  return [h('h2', {}, T.games[gameId].name, mode !== CLASSIC && `: ${T.styles[gameId][mode].name}`), demoFor(gameId, mode), h('ol', { class: 'rules' }, lines.map((line) => h('li', {}, line)))];
}

function saveMatch(match) {
  const over = !!match.finished();
  if (!online) saveSlot(match.daily ? 'today' : 'local', over ? null : { match: match.toSnapshot() });
  else saveOnline(match, over);
  if (!match.log.outcome()) return;
  if (online?.link?.opponentId) record(match, online.link.seat, online.link.opponentId, match.names[online.link.seat === 'host' ? 'guest' : 'host']);
  else if (match.mode === 'computer') record(match, 'host', match.level);
  saveDaily(match);
  if (over && !getSettings().finished) changeSettings({ finished: true });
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
  if (online && heard && canAct && !heard.canAct && !session.paused && event?.type !== 'throw') playSound('turn');
  heard = { key, count: entries.length, canAct };
}

function resultSound() {
  const { winner } = session.match.finished() || session.outcome;
  playSound(winner === 'draw' ? 'draw' : session.mode === 'local' || winner === session.viewer ? 'win' : 'lose');
}

function onSessionChange() {
  const key = keyOf(session.match);
  makeSounds(key);
  // They wanted to pause during a round: now it's possible.
  if (dialogs[0]?.kind === 'running' && !session.runsOn) {
    dialogs = [];
    if (!session.outcome) { session.setPaused(true); return; }
  }
  if (resultFor && resultFor !== key) { resultFor = null; askedRematch = false; }
  if (session.outcome && (session.match.kind === 'game' || session.match.finished()) && resultFor !== key) {
    if (ending?.key !== key) end(key);
  }
  render();
}

// The finished board stays up for a moment, with something to celebrate a win,
// before the result. A tap goes straight to it.
let ending = null; // { key, timer, show }
function end(key) {
  const { match } = session;
  const { winner, forfeit } = session.outcome;
  const show = () => {
    clearTimeout(ending?.timer);
    ending = null;
    if (!session || keyOf(session.match) !== key || resultFor === key) return;
    resultFor = key;
    resultSound();
    render();
  };
  clearTimeout(ending?.timer);
  if (match.kind === 'decider' && !match.log.abandoned) { ending = { key, timer: setTimeout(show, FACE_OFF_MS + 600) }; return; }
  if (match.kind !== 'game' || forfeit || winner === 'draw') { ending = { key, timer: setTimeout(show, RESULT_DELAY_MS) }; return; }
  // The last move lands first.
  ending = { key, timer: setTimeout(() => {
    const ms = gameView?.view.finish?.(winner) || 0;
    if (ms) playSound(FINISH_SOUNDS[match.gameId] || 'cheer');
    ending = { key, show, timer: setTimeout(show, Math.max(ms + AFTER_FINISH_MS, RESULT_DELAY_MS - LAST_MOVE_MS)) };
  }, LAST_MOVE_MS) };
}

function endSession() {
  clearTimeout(ending?.timer);
  ending = null;
  reactions.clear();
  frame.faces.classList.add('hidden');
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

// Both phones need the same version, so look for a newer one first. If there
// is one the page reloads into it, and boot() carries on with `next`.
async function beforeOnline(next) {
  if (navigator.onLine === false) { openDialog('failed', { reason: 'offline' }); return false; }
  const from = screen;
  if (looking) return false;
  looking = true;
  document.body.classList.add('busy');
  const newer = await Updates.findUpdate();
  document.body.classList.remove('busy');
  looking = false;
  if (screen !== from || session || online) return false; // they've moved on
  if (!newer) return true;
  write('next.v1', { ...next, at: Date.now() });
  if (await Updates.switchToUpdate()) return false;
  write('next.v1', null);
  return true;
}
let looking = false;

async function hostGame() {
  if (await beforeOnline({ do: 'host' })) connect({ role: 'host', code: newRoomCode(), ...chosenMatch() });
}

async function joinGame() {
  if (joinCode.length === CODE_LENGTH && await beforeOnline({ do: 'join', code: joinCode })) connect({ role: 'guest', code: joinCode });
}

// Two people who have played before: no code, always a Quick 5.
async function meetFriend(friend) {
  if (!await beforeOnline({ do: 'meet', id: friend.id })) return;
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
    if (game) await Promise.all([loadGame(game), loadGame('throw')]); // ready before anyone joins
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
    onReaction: (face) => { if (online === attempt && session && getSettings().reactions) { reactions.show(session.link.seat === 'host' ? 'guest' : 'host', face); playSound('tap'); } },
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
  openDialog('confirm', { message: online ? T.pause.confirmOnline : session.match.daily ? T.pause.confirmDaily : T.pause.confirmLocal, yes: T.pause.go, no: T.pause.stay, onYes: leaveMatch });
}

function pause() {
  if (session?.runsOn) { if (!document.hidden) openDialog('running'); return; }
  if (session && !session.match.finished()) session.setPaused(true);
}

// Everything on screen was made in the old language, so start afresh.
function setLanguage(code) {
  changeSettings({ language: code });
  if (code !== language) location.reload();
  else closeDialog();
}

// Another single game with the same person.
function playAnother(gameId, mode = null) {
  if (stylesOf(gameId) && !mode) { openDialog('style', { gameId }); return; }
  dialogs = [];
  session.playAgain({ gameId, options: optionsFor(gameId, mode) });
}

// ---------------------------------------------------------------- menu screens
const logo = createLogo();
const SCREENS = {
  menu() {
    const local = loadSlot('local');
    const rejoinable = loadSlot('online');
    return h('div', { class: 'page menu' },
      h('header', { class: 'logo' }, logo.el, h('h1', {}, T.title), h('p', {}, T.tagline)),
      h('nav', { class: 'stack' },
        rejoinable && !rejoinable.over && button('play', T.menu.continueOnline, rejoin, 'primary'),
        Updates.updateReady() && button('again', T.menu.update, async () => { if (!await Updates.switchToUpdate()) openDialog('tabs'); }),
        local && button('play', T.menu.continue, () => continueLocal(), rejoinable ? '' : 'primary'),
        getFriends().slice(0, 2).map((friend, i) => button('person', T.menu.playWith(friend.name), () => meetFriend(friend), local || rejoinable || i ? '' : 'primary')),
        h('div', { class: 'row' }, button('host', T.menu.host, () => { setupMode = 'host'; Updates.lookForUpdate(); go('setup'); }, local || rejoinable || getFriends().length ? '' : 'primary'),
          button('join', T.menu.join, () => { Updates.lookForUpdate(); go('join'); })),
        button('phone', T.menu.local, () => { setupMode = 'local'; go('setup'); }),
        button('computer', T.menu.computer, () => { setupMode = 'computer'; go('setup'); }),
        h('div', { class: 'row' }, button('calendar', T.menu.daily, () => go('daily'), dailyResult(dayOf()) ? 'done' : ''), button('trophy', T.menu.records, () => go('records'))),
        getSettings().finished && !getSettings().installLater && Updates.canInstall() && button('install', T.menu.install, () => openDialog('install')),
        h('div', { class: 'row small' }, button('help', T.menu.help, () => openDialog('help'), 'quiet'), button('settings', T.menu.settings, () => openDialog('settings'), 'quiet'), button('info', T.menu.about, () => openDialog('about'), 'quiet'))));
  },

  setup() {
    const s = getSettings();
    const change = (changes) => { changeSettings(changes); render(); };
    const format = formatNow();
    const single = format === 'single';
    const start = button(setupMode === 'host' ? 'host' : 'play', setupMode === 'host' ? T.setup.hostButton : T.start, () => (setupMode === 'host' ? hostGame() : startLocal(setupMode)), 'primary');
    start.disabled = format === 'playlist' && playlistNow().length < PLAYLIST_MIN;
    return h('div', { class: 'page' },
      h('h2', {}, T.setup[setupMode]),
      choices(T.setup.format, T.setup.formats, format, (next) => change({ format: next })),
      !single && h('p', { class: 'note' }, T.setup.formatHints[format]),
      format === 'playlist' && playlistField((playlist) => change({ playlist })),
      single && h('div', { class: 'field' }, h('span', { class: 'field-label' }, T.setup.game), gameTiles(s.game, (game) => change({ game }))),
      single && h('p', { class: 'note' }, T.games[s.game].how),
      single ? styleField(s.game) : format === 'playlist' && playlistStyles(),
      setupMode === 'computer' && choices(T.setup.level, T.setup.levels, s.level, (level) => change({ level })),
      setupMode !== 'computer' && nameField(T.setup.yourName, 'name', T.setup.nameDefault),
      setupMode === 'local' && nameField(T.setup.rivalName, 'rivalName', T.setup.rivalDefault),
      h('div', { class: 'stack end' },
        start,
        button('back', T.back, () => go('menu'), 'quiet')));
  },

  join() {
    const submit = button('join', T.online.join, joinGame, 'primary');
    submit.disabled = joinCode.length !== CODE_LENGTH;
    return h('form', { class: 'page', onsubmit: (e) => { e.preventDefault(); joinGame(); } },
      h('h2', {}, T.menu.join),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, T.online.enterCode),
        h('input', { class: 'code-input', type: 'text', value: joinCode, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go',
          oninput: (e) => { joinCode = cleanCode(e.target.value); e.target.value = joinCode; submit.disabled = joinCode.length !== CODE_LENGTH; } })),
      nameField(T.setup.yourName, 'name', T.setup.nameDefault),
      h('div', { class: 'stack end' }, submit, button('back', T.back, () => go('menu'), 'quiet')));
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
      h('div', { class: 'stack end' }, button('signal', T.online.details, () => openDialog('details')), button('close', T.cancel, cancelRoom, 'quiet')));
  },

  meeting() {
    const { name } = findFriend(online.friendId);
    return h('div', { class: 'page center' },
      h('h2', {}, T.online.meeting(name)), h('div', { class: 'spinner' }), h('p', { class: 'note' }, T.online.meetingHint(name)), online.transport?.wasBlocked() && h('p', {}, T.online.failures.blocked),
      h('div', { class: 'stack end' }, button('host', T.online.useCode, () => { leaveRoom(); setupMode = 'host'; go('setup'); }), button('signal', T.online.details, () => openDialog('details')), button('close', T.cancel, cancelRoom, 'quiet')));
  },

  connecting() {
    return h('div', { class: 'page center' },
      h('h2', {}, T.online.connecting), h('div', { class: 'spinner' }), h('p', { class: 'note' }, T.online.connectingHint),
      h('div', { class: 'stack end' }, button('signal', T.online.details, () => openDialog('details')), button('close', T.cancel, cancelRoom, 'quiet')));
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
  if (kind === 'starter') return session.match.isFinal ? T.series.finalStarter : T.series.starter;
  if (kind === 'decider') return T.series.decider;
  if (session.outcome) return T.game.over;
  if (session.mode !== 'local') {
    if (active.length === 2) return T.game.bothTurn;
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
    h('span', {}, T.series.gameOf(Math.min(match.round, match.games), match.games)), (match.extra || match.isFinal) && h('b', {}, match.extra ? T.series.justForFun : T.series.double),
  ].filter(Boolean);
}

const undo = h('button', { class: 'undo', type: 'button', onclick: () => { playSound('tap'); session?.undo(); } }, labeled('undo', T.game.undo));
const frame = { strip: h('p', { class: 'strip' }), status: h('p', { class: 'status', 'aria-live': 'polite' }), head: h('header', { class: 'players' }), stage: h('div', { class: 'stage' }) };
const reactions = createReactions({ send: (face) => { if (!online?.link) return; online.link.react(face); reactions.show(online.link.seat, face); } });
frame.faces = reactions.row(() => frame.faces.classList.add('hidden'));
frame.faces.classList.add('hidden');
frame.react = h('button', { class: 'react', type: 'button', 'aria-label': T.reactions.title, onclick: () => frame.faces.classList.toggle('hidden') }, sign('smile'));
document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.faces, .react')) frame.faces.classList.add('hidden'); });
const canReact = () => !!online && getSettings().reactions && online.link?.status === 'connected';
frame.pause = h('button', { class: 'pause', type: 'button', 'aria-label': T.game.pause, onclick: pause }, h('i'), h('i'));
frame.head.append(h('span'), frame.pause, h('span'));
const gamePage = h('div', { class: 'game' }, frame.head, timerBar, frame.strip, h('div', { class: 'status-row' }, frame.status, undo, frame.faces, frame.react), frame.stage);

gamePage.addEventListener('pointerdown', () => ending?.show?.());

// Names, points and whose turn it is. Drawn after the game, which may still
// be showing how a throw ended: then nothing else gives it away.
function drawFrame() {
  const { match } = session;
  const revealing = !!gameView?.view.revealing;
  const active = revealing ? [] : match.log.activeSeats();
  const score = match.score();
  const plate = (seat) => h('div', { class: `plate ${seat}${active.includes(seat) ? ' active' : ''}` },
    piece(seat), h('span', { class: `plate-name${nameOf(seat).length > 7 ? ' long' : ''}` }, nameOf(seat)), h('b', { 'aria-label': `${score[seat]} ${T.game.wins}` }, String(score[seat])));
  // The button itself stays put, so a tap on it is never lost to a redraw.
  frame.pause.disabled = !!match.finished();
  frame.head.firstChild.replaceWith(plate('host'));
  frame.head.lastChild.replaceWith(plate('guest'));
  frame.status.textContent = revealing ? T.game.revealing : turnText();
  frame.strip.replaceChildren(...strip());
  undo.classList.toggle('hidden', !session.undoable);
  undo.disabled = !session.canUndo;
  frame.react.classList.toggle('hidden', !canReact());
  frame.status.classList.toggle('narrow', !!online);
  if (!canReact()) frame.faces.classList.add('hidden');
}

function drawGame() {
  drawView();
  drawFrame();
}

function drawView() {
  const { match } = session;
  // Nothing of the last player's view may stay behind the cover.
  const view = session.view();
  const key = view && `${match.id}:${match.gameNumber}:${match.rules.hasSecrets ? session.viewer : ''}:${session.undone || 0}`;
  if (gameView && gameView.key !== key) { gameView.view.destroy(); gameView = null; }
  if (!view) return;
  gameView ||= { key, view: match.rules.mount(frame.stage, { onMove: (move) => session?.act(move), playSound, settings: getSettings(), redraw: () => { if (session && screen === 'game') drawFrame(); } }) };
  gameView.view.update(view, { canAct: session.canAct(), names: shownNames(), history: match.history, bans: match.bans || [], pick: match.pick, samePhone: session.mode === 'local', online: !!online, tense: session.tense });
  frame.stage.classList.toggle('tense', session.tense);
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
// Both players side by side, the one who's ahead standing out.
const scoreboard = (score, note = null) => h('div', { class: 'scoreboard' }, ['host', 'guest'].map((seat) => h('div', { class: `score-side ${seat}${score[seat] > score[seat === 'host' ? 'guest' : 'host'] ? ' ahead' : ''}` },
  h('span', {}, piece(seat), h('span', { class: 'score-name' }, nameOf(seat))), h('b', {}, String(score[seat])))), note && h('small', {}, note));

// The trophy or medal and the words for it. On a shared phone somebody
// always wins, so nobody is told they lost.
function verdict(winner, titles) {
  const kind = winner === 'draw' ? 'draw' : session.mode === 'local' || winner === session.viewer ? 'win' : 'lose';
  const seat = kind === 'win' ? winner : kind === 'lose' ? session.viewer : 'host';
  return [
    h('div', { class: 'emblem-spot' }, emblem(kind, seat), kind === 'win' && h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 16 }, (_, i) => h('i', { style: `--i:${i}` })))),
    h('h2', { class: `verdict-${kind}` }, winner === 'draw' ? T.result.draw : titleFor(winner, titles)),
  ];
}

function highlights(match) {
  const notes = match.highlights();
  const say = ({ kind, n, m }) => { const phrase = T.highlights[kind]; return typeof phrase === 'string' ? phrase : phrase(kind === 'dart' ? T.darts.hit(Math.floor(m / 10), m % 10) : n); };
  return notes.length > 0 && h('div', { class: 'highlights' }, h('h3', {}, T.highlights.title), h('ul', { class: 'summary' }, notes.map((note) => h('li', {}, note.gameId ? gameIcon(note.gameId) : sign('trophy'), h('span', {}, say(note)), h('b', {}, nameOf(note.seat))))));
}

// Between the games of a series.
function gameResult(match) {
  const { outcome } = session;
  const won = match.pointsJustWon();
  const chooser = nameOf(match.nextChooser);
  return [
    verdict(outcome.winner, [T.result.youWin, T.result.youLose, T.result.wins]),
    forfeitLine(outcome.forfeit),
    h('p', { class: 'points' }, outcome.winner === 'draw' ? T.series.each(won.host) : `${nameOf(outcome.winner)}: ${T.series.points(won[outcome.winner])}`),
    scoreboard(match.score()),
    h('p', { class: 'note' }, match.needsDecider ? T.series.level : match.nextUp ? T.series.upNext(T.games[match.nextUp].name) : chooser === T.you ? T.series.nextYou : T.series.next(chooser)),
    canReact() && reactions.row(),
    button('next', T.series.continue, () => session.advance(), 'primary'),
    button('leave', T.pause.leave, askToLeave, 'quiet'),
  ];
}

function finalResult(match, link, end) {
  const { outcome } = session;
  const totals = match.totals();
  const opponent = link && nameOf(link.seat === 'host' ? 'guest' : 'host');
  const gone = link && link.status !== 'connected';
  const counted = match.daily && dailyResult(match.daily);
  const titles = match.isSeries ? [T.series.winYou, T.series.loseYou, T.series.win] : [T.result.youWin, T.result.youLose, T.result.wins];
  return [
    verdict(end.winner, titles),
    forfeitLine(end.forfeit),
    end.decider && h('p', {}, T.series.byDecider),
    match.canPlayOn && h('p', {}, T.series.early(match.results().length, match.games)),
    match.extra && !end.forfeit && h('p', {}, T.series.playedOn(outcome.winner !== 'draw' && nameOf(outcome.winner))),
    // This game's own score comes first; the running count stays in the background.
    !match.isSeries && !end.forfeit && outcome.detail && h('p', { class: 'headline' }, `${T.result.detail[helpKey(match.gameId, match.state.mode)] || T.result.detail[match.gameId]}: ${outcome.detail}`),
    match.isSeries ? scoreboard(match.score()) : scoreboard(totals, T.game.gamesWon(totals.draw)),
    highlights(match),
    match.isSeries && h('ol', { class: 'summary' }, match.results().map(({ gameId, winner }) => h('li', {}, gameIcon(gameId), h('span', {}, T.games[gameId].name), h('b', {}, winner === 'draw' ? T.series.drawn : nameOf(winner))))),
    match.isSeries && totals.host + totals.guest > 1 && h('p', { class: 'note' }, T.series.matches(nameOf('host'), totals.host, totals.guest, nameOf('guest'))),
    counted && (counted.id === match.id ? extras.shareButton(match.daily, counted) : h('p', { class: 'note' }, T.daily.first)),
    gone && h('p', { class: 'note' }, T.result.left(opponent)),
    !gone && link?.opponentWantsRematch && h('p', { class: 'note' }, T.result.wantsRematch(opponent)),
    canReact() && reactions.row(),
    !gone && !match.daily && session.leads && button('again', T.result.rematch, () => session.playAgain(), 'primary'),
    !gone && session.leads && match.canPlayOn && button('play', T.series.playOn(match.gamesLeft), () => session.playOn()),
    !gone && session.leads && !match.isSeries && button('games', T.result.another, () => openDialog('pick')),
    !gone && !session.leads && (askedRematch ? h('p', { class: 'note' }, T.result.asked) : button('again', T.result.askRematch, () => { askedRematch = true; link.requestRematch(); render(); }, 'primary')),
    button('home', T.result.menu, leaveMatch, 'quiet'),
  ];
}

const extras = createExtras({ button, closeButton, go, render, openDialog, closeDialog, startDaily, savedDaily });
Object.assign(SCREENS, extras.screens);

const DIALOGS = {
  ...extras.dialogs,

  pause: () => [h('h2', {}, T.pause.title), online && h('p', { class: 'note' }, T.pause.online),
    button('play', T.pause.resume, () => session.setPaused(false), 'primary'), isListed(session.match.gameId) && button('help', T.menu.help, () => openDialog('card', { gameId: session.match.gameId })), button(getSettings().muted ? 'sound' : 'mute', getSettings().muted ? T.settings.unmute : T.settings.mute, () => { changeSettings({ muted: !getSettings().muted }); render(); }), button('settings', T.menu.settings, () => openDialog('settings')),
    button('leave', T.pause.leave, askToLeave, 'quiet')],

  // Before a game, for whoever hasn't played it on this phone.
  rules: () => [...helpCard(session.match.gameId, session.match.state.mode || CLASSIC), online && h('p', { class: 'note' }, T.help.soon), button('check', T.help.ready, ready, 'primary')],

  help: () => [h('h2', {}, T.help.title), h('p', { class: 'note' }, T.help.pick), gameTiles(null, (gameId) => openDialog('card', { gameId })), closeButton()],

  card: ({ gameId }) => (session
    ? [...helpCard(gameId, session.match.state.mode || CLASSIC), closeButton()]
    : [...helpCard(gameId), styleField(gameId), button('computer', T.help.try, () => tryGame(gameId), 'primary'), button('games', T.help.another, closeDialog, 'quiet')]),

  // The clock doesn't stop for this one.
  running: () => [h('h2', {}, T.pause.running), button('play', T.pause.resume, closeDialog, 'primary'), button('leave', T.pause.leave, askToLeave, 'quiet')],

  confirm: ({ message, yes, no, onYes, signs = ['play', 'leave'] }) => [h('p', { class: 'big' }, message), button(signs[0], no, closeDialog, 'primary'), button(signs[1], yes, onYes, 'quiet')],

  cover: () => [piece(session.cover), h('h2', {}, T.cover.title(nameOf(session.cover))), h('p', {}, T.cover.hint),
    button('check', T.cover.ready(nameOf(session.cover)), () => session.acceptCover(), 'primary')],

  waiting() {
    const { link } = session;
    const name = nameOf(link.seat === 'host' ? 'guest' : 'host');
    if (link.status === 'connected' && !link.opponentPaused) return [h('h2', {}, T.help.reading(name)), h('p', {}, T.help.readingHint), button('leave', T.pause.leave, askToLeave, 'quiet')];
    if (link.status === 'connected') return [h('h2', {}, T.away.paused(name)), h('p', {}, T.away.pausedHint), button('leave', T.pause.leave, askToLeave, 'quiet')];
    const details = button('signal', T.online.details, () => openDialog('details'));
    if (lostAt === null) return [h('h2', {}, T.away.rejoining), h('div', { class: 'spinner' }), h('p', {}, T.away.waitHint), details, button('leave', T.pause.leave, askToLeave, 'quiet')];
    const left = Math.ceil(RETURN_SECONDS - (Date.now() - lostAt) / 1000);
    if (left > 0 || keepWaiting) return [h('h2', {}, T.away.lost(name)), h('div', { class: 'spinner' }), h('p', {}, left > 0 ? T.away.lostHint(left) : T.away.waitHint), details, !(left > 0) && button('trophy', T.away.claim, () => session.giveUp('@claim'))];
    return [h('h2', {}, T.away.lost(name)), h('p', {}, T.away.gone), button('wait', T.away.keepWaiting, () => { keepWaiting = true; render(); }, 'primary'), button('trophy', T.away.claim, () => session.giveUp('@claim')), details];
  },

  result() {
    const { match, link } = session;
    const end = match.finished();
    return match.isSeries && !end ? gameResult(match, link) : finalResult(match, link, end);
  },

  pick: () => [h('h2', {}, T.result.pickGame), gameTiles(session.match.gameId, playAnother), button('close', T.cancel, closeDialog, 'quiet')],

  style: ({ gameId }) => [h('h2', {}, T.result.pickStyle), styleButtons(gameId, (mode) => playAnother(gameId, mode)), button('back', T.back, closeDialog, 'quiet')],

  failed: ({ reason }) => [h('h2', {}, T.online.failedTitle), h('p', {}, T.online.failures[reason] || T.online[reason]),
    button('signal', T.online.details, () => openDialog('details')), closeButton()],

  // Asked once, in the language on offer, when the phone is set to it.
  language({ code }) {
    const { settings } = TEXTS[code];
    return [h('h2', { lang: code }, settings.offer), h('div', { class: 'stack', lang: code }, button('check', settings.offerYes, () => setLanguage(code), 'primary'), button('close', settings.offerNo, () => setLanguage(language), 'quiet'))];
  },

  settings() {
    const s = getSettings();
    return [h('h2', {}, T.settings.title), nameField(T.setup.yourName, 'name', T.setup.nameDefault),
      h('label', { class: 'field' }, fieldLabel(s.muted ? 'mute' : 'sound', T.settings.volume),
        h('input', { type: 'range', min: 0, max: 100, step: 5, value: s.muted ? 0 : s.volume, onchange: (e) => { changeSettings({ volume: Number(e.target.value), muted: e.target.value === '0' }); playSound('place'); render(); } })),
      h('label', { class: 'field' }, fieldLabel('music', T.settings.music),
        h('input', { type: 'range', min: 0, max: 100, step: 5, value: s.muted ? 0 : s.music, onchange: (e) => { const music = Number(e.target.value); changeSettings({ music, ...(music && s.muted ? { muted: false } : {}) }); render(); } })),
      !session && choices(T.settings.language, LANGUAGES, language, (code) => { if (code !== language) setLanguage(code); }, () => 'language'),
      choices(T.settings.theme, T.settings.themes, s.theme, (theme) => { changeSettings({ theme }); applyTheme(); render(); }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.timer, onchange: (e) => {
        changeSettings({ timer: e.target.checked });
        if (session && !online) { session.timerOn = e.target.checked; session.update(); }
      } }), sign('clock'), h('span', {}, T.settings.timer, h('small', {}, T.settings.timerHint))),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.reactions, onchange: (e) => { changeSettings({ reactions: e.target.checked }); render(); } }), sign('smile'), h('span', {}, T.settings.reactions, h('small', {}, T.settings.reactionsHint))),
      choices(T.help.setting, T.help.settings, s.help, (help) => { changeSettings({ help }); render(); }),
      !session && getFriends().length > 0 && h('div', { class: 'field' }, fieldLabel('people', T.settings.friends),
        getFriends().map(({ id, name }) => h('div', { class: 'friend' }, h('span', {}, name), h('button', { class: 'btn', type: 'button', 'aria-label': T.settings.removeLabel(name), onclick: () => { forgetFriend(id); render(); } }, labeled('trash', T.settings.remove))))),
      !session && Updates.canInstall() && button('install', T.menu.install, () => openDialog('install')),
      button('signal', T.online.details, () => openDialog('details')),
      closeButton()];
  },

  details() {
    const d = Diagnostics.current();
    const text = T.details;
    const rows = [[text.state, text.states[d.state]], [text.link, text.links[d.link]], [text.servers, d.servers ?? '–'],
      [text.time, d.connectSeconds === null ? '–' : text.seconds(d.connectSeconds)], [text.failure, d.failure || text.none]];
    const copy = button('copy', text.copy, async () => {
      try { await navigator.clipboard.writeText(Diagnostics.asText()); copy.replaceChildren(...labeled('check', text.copied)); } catch (err) { copy.replaceChildren(...labeled('close', text.copyFailed)); }
    });
    return [h('h2', {}, text.title), h('dl', {}, rows.map(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])),
      h('pre', {}, d.notes.join('\n')), h('p', { class: 'note' }, text.private), copy, closeButton()];
  },
};

const currentDialog = () => dialogs.at(-1)?.kind || matchDialog();

// Dialogs that can be longer than a phone, with how many buttons stay in view.
const PINNED = { settings: 1, about: 1, details: 1, help: 1, pick: 1, rules: 1, card: 2, result: 3, backup: 1, restore: 1, install: 2 };
// Dialogs that a tap outside also closes. Not a paused game, a result or a question.
const LOOSE = ['language', 'settings', 'about', 'details', 'help', 'card', 'pick', 'style', 'backup', 'restore', 'install', 'tabs', 'failed'];
const scroller = (root) => root.querySelector('.scroll') || root.querySelector('.sheet') || root.firstElementChild;

let shownDialog = null;
function drawDialog() {
  const kind = currentDialog();
  if (kind !== 'rules' && kind !== 'card') stopDemo();
  if (!kind) { overlay.replaceChildren(); shownDialog = null; return; }
  if (kind === 'running' && shownDialog === kind) return; // the same, for the same reason
  const content = h('div', { class: `sheet sheet-${kind}`, role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, DIALOGS[kind](dialogs.at(-1) || {}));
  if (kind in PINNED) pinned(content, PINNED[kind]);
  const isNew = shownDialog !== kind;
  if (!isNew) content.classList.add('steady');
  const scroll = isNew ? 0 : scroller(overlay)?.scrollTop || 0;
  const backdrop = h('div', { class: `backdrop behind-${kind}` }, content);
  if (LOOSE.includes(kind)) {
    let pressed = false; // a slider dragged off the dialog doesn't count
    backdrop.addEventListener('pointerdown', (e) => { pressed = e.target === backdrop; });
    backdrop.addEventListener('click', (e) => { if (pressed && e.target === backdrop) closeDialog(); });
  }
  overlay.replaceChildren(backdrop);
  scroller(overlay).scrollTop = scroll;
  if (isNew) content.focus();
  shownDialog = kind;
}

// ---------------------------------------------------------------- drawing it all
let shownPage = null;
function render({ dialogs: redrawDialog = true } = {}) {
  if (screen === 'game' && session) {
    shownPage = null;
    if (app.firstChild !== gamePage) app.replaceChildren(gamePage);
    drawGame();
  } else {
    const name = screen === 'game' ? 'menu' : screen;
    const page = name === 'menu' ? SCREENS.menu() : pinned(SCREENS[name]());
    // The same page redrawn stays where it was scrolled to.
    const top = shownPage === name ? scroller(app)?.scrollTop || 0 : 0;
    app.replaceChildren(page);
    if (name === 'menu') logo.begin();
    scroller(app).scrollTop = top;
    shownPage = name;
  }
  if (redrawDialog) drawDialog();
  app.inert = !!currentDialog();
  document.body.classList.toggle('playing', screen === 'game');
  playMusic(...tune());
  keepAwake(awakeFor());
  navigation.refresh();
}

// Minutes the screen stays lit without a touch. Online it's longer, even when
// paused: a phone that goes to sleep drops out of the match.
function awakeFor() {
  if (screen === 'waiting' || screen === 'connecting' || (screen === 'game' && online)) return 15;
  return screen === 'game' && !['pause', 'result'].includes(matchDialog()) ? 5 : 0;
}

// One tune for the menus and one for each type of game, livelier in the final
// and sparer when a game is nearly over.
function tune() {
  const { kind, gameId, isFinal } = (screen === 'game' && session?.match) || {};
  return kind === 'game' ? [GAMES.find((g) => g.id === gameId).type, isFinal, session.tense] : ['menu', false];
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

// After reloading into an update on the way to an online match.
function carryOn() {
  const next = read('next.v1');
  write('next.v1', null);
  if (!next || Date.now() - next.at > 60000) return false;
  const friend = next.do === 'meet' && findFriend(next.id);
  if (next.do === 'host') { setupMode = 'host'; hostGame(); } else if (next.do === 'join') { joinCode = cleanCode(next.code); joinGame(); } else if (friend) meetFriend(friend);
  return true;
}

function boot() {
  document.documentElement.lang = language;
  applyTheme();
  preventAccidents();
  watchTouches();
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('click', (e) => { if (e.target.closest('.btn, .choice, .pause, .small-tiles .tile')) playSound('tap'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !session && !online) Updates.lookForUpdate(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && LOOSE.includes(currentDialog())) closeDialog(); });
  window.addEventListener('hashchange', openJoinLink);
  Updates.startUpdates(() => { if (screen === 'menu') render({ dialogs: false }); });
  if (openJoinLink()) return;
  render();
  if (carryOn()) return;
  const saved = loadSlot('online');
  if (saved && !saved.over && Date.now() - saved.savedAt < REJOIN_WITHIN_MS) { rejoin(); return; }
  const code = languageToOffer();
  if (code) openDialog('language', { code });
}

boot();
