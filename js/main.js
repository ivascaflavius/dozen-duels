// main.js
// Startup, the menu screens, and the glue between a Session and what's shown.
// Everything on screen is drawn from the state below by render().

import { T } from './text.js';
import { APP_VERSION } from './version.js';
import { h, piece } from './shell/dom.js';
import { GAMES, loadGame, isGame } from './games/index.js';
import { Match } from './shell/match.js';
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
const JOIN_LIMIT_MS = 30000;
const RETURN_SECONDS = 45;
const RESULT_DELAY_MS = 1600;
const REJOIN_WITHIN_MS = 5 * 60 * 1000; // reopened this soon: go straight back in

let screen = 'menu'; // menu | setup | join | waiting | connecting | game
let setupMode = 'computer'; // computer | local | host
let dialogs = []; // opened by the player, on top of anything the match shows
let joinCode = '';
let session = null;
let online = null; // { role, code, game, options, transport, link, ... }
let gameView = null; // { key, view }
let resultFor = null; // the game whose result may be shown
let lostAt = null;
let keepWaiting = false;
let askedRematch = false;

// ---------------------------------------------------------------- small pieces
const button = (label, onclick, className = '') => h('button', { class: `btn ${className}`, type: 'button', onclick }, label);

function choices(label, options, current, onPick) {
  return h('div', { class: 'field' }, h('span', { class: 'field-label' }, label),
    h('div', { class: 'choices', role: 'group', 'aria-label': label }, Object.entries(options).map(([value, name]) => h('button', {
      class: `choice${value === current ? ' on' : ''}`, type: 'button', 'aria-pressed': String(value === current), onclick: () => onPick(value),
    }, name))));
}

function nameField(label, key, placeholder) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label),
    h('input', { type: 'text', maxlength: NAME_LENGTH, value: getSettings()[key], placeholder, autocomplete: 'off', enterkeyhint: 'done',
      oninput: (e) => changeSettings({ [key]: e.target.value }) }));
}

const chosenOptions = () => (getSettings().game === 'tic-tac-toe' ? { mode: getSettings().mode } : {});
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
  const { game, level } = getSettings();
  await loadGame(game);
  const names = mode === 'computer'
    ? { host: T.you, guest: T.computer }
    : { host: cleanName(getSettings().name), guest: cleanName(getSettings().rivalName, T.setup.rivalDefault) };
  if (names.host === names.guest) names.guest = T.setup.rivalDefault;
  play(Match.create({ mode, gameId: game, level: mode === 'computer' ? level : null, options: chosenOptions(), names }));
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
  session = new Session(setup, { onChange: onSessionChange, onTick: drawTimer, save: saveMatch });
  dialogs = [];
  resultFor = null;
  askedRematch = false;
  screen = 'game';
  if (document.hidden) session.setPaused(true);
  else session.update();
}

function saveMatch(match) {
  const over = !!match.log.outcome();
  if (!online) saveSlot('local', over ? null : { match: match.toSnapshot() });
  else saveOnline(match, over);
}

function onSessionChange() {
  const key = `${session.match.id}:${session.match.gameNumber}`;
  if (session.outcome && resultFor !== key) {
    const current = session;
    // Leave the finished board on screen for a moment first.
    setTimeout(() => { if (session === current) { resultFor = key; render(); } }, RESULT_DELAY_MS);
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
  const { role, code, game, options, link } = online;
  saveSlot('online', { role, code, game, options, opponentId: link?.opponentId || null, over, match: match ? match.toSnapshot() : null });
}

function hostGame() {
  connect({ role: 'host', code: newRoomCode(), game: getSettings().game, options: chosenOptions() });
}

function joinGame() {
  if (joinCode.length === CODE_LENGTH) connect({ role: 'guest', code: joinCode });
}

// Also used to get back into a match, in which case `match` and `opponentId`
// are already known.
async function connect({ role, code, game = null, options = {}, opponentId = null, match = null }) {
  const attempt = { role, code, game, options, opponentId };
  online = attempt;
  lostAt = null;
  keepWaiting = false;
  screen = role === 'host' && !match ? 'waiting' : 'connecting';
  dialogs = [];
  Diagnostics.startAttempt(role);
  render();
  try {
    if (game) await loadGame(game); // ready before anyone joins
    attempt.transport = await openRoom(code);
  } catch (err) {
    if (online === attempt) connectionFailed('offline');
    return;
  }
  if (online !== attempt) { attempt.transport.leave(); return; } // cancelled meanwhile
  Diagnostics.note('room opened');
  attempt.link = new Link({ role, transport: attempt.transport, me: myself(), opponentId, match }, {
    createMatch: (guest) => Match.create({ mode: 'online', gameId: game, options, names: { host: myself().name, guest } }),
    onChange: () => { if (online === attempt) onLinkChange(); },
    onNote: Diagnostics.note,
  });
  attempt.watch = setInterval(watchConnection, 1000);
  if (match) startSession({ match, link: attempt.link, timerOn: true });
  else {
    if (role === 'host') saveOnline(null);
    else attempt.giveUp = setTimeout(() => connectionFailed(attempt.transport.serversOpen() ? 'no-peer' : 'no-servers'), JOIN_LIMIT_MS);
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
  else if (session) {
    if (!link.match.log.outcome()) { resultFor = null; askedRematch = false; }
    session.update();
  } else render();
}

function connectionFailed(reason) {
  Diagnostics.failed(reason);
  const { role } = online;
  leaveRoom();
  screen = role === 'host' ? 'menu' : 'join';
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
  if (!saved || saved.over || !['host', 'guest'].includes(saved.role) || cleanCode(saved.code).length !== CODE_LENGTH) { saveSlot('online', null); render(); return; }
  let match = null;
  if (saved.match) {
    await loadGame(saved.match.gameId);
    match = Match.fromSnapshot(saved.match);
  }
  if (!match && (saved.role === 'guest' || !isGame(saved.game))) { saveSlot('online', null); render(); return; }
  connect({ ...saved, match });
}

// ---------------------------------------------------------------- leaving
function leaveMatch() {
  const over = !!session?.outcome;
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
  if (session && !session.outcome) session.setPaused(true);
}

async function nextGame(gameId) {
  const current = session;
  await loadGame(gameId);
  if (session !== current || !resultFor) return; // left, or pressed twice
  resultFor = null;
  session.nextGame({ gameId, options: gameId === 'tic-tac-toe' ? { mode: getSettings().mode } : {} });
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
        button(T.menu.host, () => { setupMode = 'host'; go('setup'); }, local || rejoinable ? '' : 'primary'),
        button(T.menu.join, () => go('join')),
        button(T.menu.local, () => { setupMode = 'local'; go('setup'); }),
        button(T.menu.computer, () => { setupMode = 'computer'; go('setup'); }),
        button(T.menu.settings, () => openDialog('settings'), 'quiet')));
  },

  setup() {
    const s = getSettings();
    const change = (changes) => { changeSettings(changes); render(); };
    return h('div', { class: 'page' },
      h('h2', {}, T.setup[setupMode]),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, T.setup.game),
        h('div', { class: 'tiles' }, GAMES.map(({ id, type }) => h('button', {
          class: `tile type-${type}${s.game === id ? ' on' : ''}`, type: 'button', 'aria-pressed': String(s.game === id), onclick: () => change({ game: id }),
        }, h('b', {}, T.games[id].name), h('small', {}, T.games[id].how))))),
      s.game === 'tic-tac-toe' && choices(T.setup.style, T.setup.modes, s.mode, (mode) => change({ mode })),
      s.game === 'tic-tac-toe' && h('p', { class: 'note' }, T.setup.modeHints[s.mode]),
      setupMode === 'computer' && choices(T.setup.level, T.setup.levels, s.level, (level) => change({ level })),
      setupMode !== 'computer' && nameField(T.setup.yourName, 'name', 'Player'),
      setupMode === 'local' && nameField(T.setup.rivalName, 'rivalName', T.setup.rivalDefault),
      h('div', { class: 'stack end' },
        button(setupMode === 'host' ? T.setup.hostButton : T.start, () => (setupMode === 'host' ? hostGame() : startLocal(setupMode)), 'primary'),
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
  if (session.outcome) return T.game.over;
  if (session.mode !== 'local') {
    if (active.length === 2) return T.game.bothTurn;
    if (active.includes(session.viewer)) return T.game.yourTurn;
    return session.mode === 'online' ? T.game.waitingFor(nameOf(active[0])) : T.game.turnOf(nameOf(active[0]));
  }
  return T.game.turnOf(nameOf(session.cover || (active.includes(session.viewer) ? session.viewer : active[0])));
}

const frame = { status: h('p', { class: 'status', 'aria-live': 'polite' }), head: h('header', { class: 'players' }), stage: h('div', { class: 'stage' }) };
const gamePage = h('div', { class: 'game' }, frame.head, timerBar, frame.status, frame.stage);

function drawGame() {
  const { match, outcome } = session;
  const active = match.log.activeSeats();
  const score = match.score();
  const plate = (seat) => h('div', { class: `plate ${seat}${active.includes(seat) ? ' active' : ''}` },
    piece(seat), h('span', { class: 'plate-name' }, nameOf(seat)), h('b', { 'aria-label': `${score[seat]} ${T.game.wins}` }, String(score[seat])));
  frame.head.replaceChildren(plate('host'), h('button', { class: 'pause', type: 'button', 'aria-label': T.game.pause, disabled: !!outcome, onclick: pause }, h('i'), h('i')), plate('guest'));
  frame.status.textContent = turnText();

  // Nothing of the last player's view may stay behind the cover.
  const view = session.view();
  const key = view && `${match.id}:${match.gameNumber}:${match.rules.hasSecrets ? session.viewer : ''}`;
  if (gameView && gameView.key !== key) { gameView.view.destroy(); gameView = null; }
  if (!view) return;
  gameView ||= { key, view: match.rules.mount(frame.stage, { onMove: (move) => session?.act(move), playSound() {}, settings: getSettings() }) };
  gameView.view.update(view, { canAct: session.canAct(), names: shownNames() });
}

// ---------------------------------------------------------------- dialogs
// The one the match itself calls for, if any.
function matchDialog() {
  if (screen !== 'game' || !session) return null;
  if (session.outcome) return resultFor ? 'result' : null;
  if (session.paused) return 'pause';
  if (!session.connected || session.link?.opponentPaused) return 'waiting';
  return session.cover ? 'cover' : null;
}

const DIALOGS = {
  pause: () => [h('h2', {}, T.pause.title), h('p', {}, T.games[session.match.gameId].how), online && h('p', { class: 'note' }, T.pause.online),
    button(T.pause.resume, () => session.setPaused(false), 'primary'), button(T.menu.settings, () => openDialog('settings')),
    button(T.pause.leave, askToLeave, 'quiet')],

  confirm: ({ message, yes, no, onYes }) => [h('p', { class: 'big' }, message), button(no, closeDialog, 'primary'), button(yes, onYes, 'quiet')],

  cover: () => [piece(session.cover), h('h2', {}, T.cover.title(nameOf(session.cover))), h('p', {}, T.cover.hint),
    button(T.cover.ready(nameOf(session.cover)), () => session.acceptCover(), 'primary')],

  waiting() {
    const { link } = session;
    const name = nameOf(link.seat === 'host' ? 'guest' : 'host');
    if (link.status === 'connected') return [h('h2', {}, T.away.paused(name)), h('p', {}, T.away.pausedHint), button(T.pause.leave, askToLeave, 'quiet')];
    const details = button(T.online.details, () => openDialog('details'));
    if (lostAt === null) return [h('h2', {}, T.away.rejoining), h('div', { class: 'spinner' }), h('p', {}, T.away.waitHint), details, button(T.pause.leave, askToLeave, 'quiet')];
    const left = Math.ceil(RETURN_SECONDS - (Date.now() - lostAt) / 1000);
    if (left > 0 || keepWaiting) return [h('h2', {}, T.away.lost(name)), h('div', { class: 'spinner' }), h('p', {}, left > 0 ? T.away.lostHint(left) : T.away.waitHint), details, !(left > 0) && button(T.away.claim, () => session.giveUp('@claim'))];
    return [h('h2', {}, T.away.lost(name)), h('p', {}, T.away.gone), button(T.away.keepWaiting, () => { keepWaiting = true; render(); }, 'primary'), button(T.away.claim, () => session.giveUp('@claim')), details];
  },

  result() {
    const { outcome, match, link, viewer } = session;
    const personal = session.mode !== 'local';
    const title = outcome.winner === 'draw' ? T.result.draw
      : personal ? (outcome.winner === viewer ? T.result.youWin : T.result.youLose) : T.result.wins(nameOf(outcome.winner));
    const score = match.score();
    const opponent = link && nameOf(link.seat === 'host' ? 'guest' : 'host');
    const gone = link && link.status !== 'connected';
    const canStart = !link || link.seat === 'host';
    return [
      outcome.winner !== 'draw' && piece(outcome.winner),
      h('h2', {}, title),
      outcome.forfeit ? h('p', {}, T.result.forfeit[outcome.forfeit.reason](nameOf(outcome.forfeit.seat))) : outcome.detail && h('p', {}, T.result.rounds(outcome.detail)),
      h('p', { class: 'tally' }, `${nameOf('host')} ${score.host} – ${score.guest} ${nameOf('guest')}`, score.draw > 0 && h('small', {}, T.game.draws(score.draw))),
      gone && h('p', { class: 'note' }, T.result.left(opponent)),
      !gone && link?.opponentWantsRematch && h('p', { class: 'note' }, T.result.wantsRematch(opponent)),
      !gone && canStart && button(T.result.rematch, () => { resultFor = null; session.nextGame(); }, 'primary'),
      !gone && canStart && GAMES.filter(({ id }) => id !== match.gameId).map(({ id }) => button(T.result.other(T.games[id].name), () => nextGame(id))),
      !gone && !canStart && (askedRematch ? h('p', { class: 'note' }, T.result.asked) : button(T.result.askRematch, () => { askedRematch = true; link.requestRematch(); render(); }, 'primary')),
      button(T.result.menu, leaveMatch, 'quiet'),
    ];
  },

  failed: ({ reason }) => [h('h2', {}, T.online.failedTitle), h('p', {}, T.online.failures[reason] || T.online[reason]),
    button(T.close, closeDialog, 'primary'), button(T.online.details, () => openDialog('details'))],

  settings() {
    const s = getSettings();
    return [h('h2', {}, T.settings.title), nameField(T.setup.yourName, 'name', 'Player'),
      choices(T.settings.theme, T.settings.themes, s.theme, (theme) => { changeSettings({ theme }); applyTheme(); render(); }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.timer, onchange: (e) => {
        changeSettings({ timer: e.target.checked });
        if (session && !online) { session.timerOn = e.target.checked; session.update(); }
      } }), h('span', {}, T.settings.timer, h('small', {}, T.settings.timerHint))),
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
function render() {
  if (screen === 'game' && session) {
    if (app.firstChild !== gamePage) app.replaceChildren(gamePage);
    drawGame();
  } else {
    const page = SCREENS[screen === 'game' ? 'menu' : screen]();
    app.replaceChildren(page);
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
  window.addEventListener('hashchange', openJoinLink);
  if (openJoinLink()) return;
  render();
  const saved = loadSlot('online');
  if (saved && !saved.over && Date.now() - saved.savedAt < REJOIN_WITHIN_MS) rejoin();
}

boot();
