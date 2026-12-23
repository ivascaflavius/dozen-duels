// extras.js
// The screens around the games: the daily challenge, records, backup,
// installing and About. main.js passes in what they need to move around.

import { T } from './text.js';
import { APP_VERSION } from './version.js';
import { h, piece } from './shell/dom.js';
import { gameIcon, labeled, sign } from './shell/icons.js';
import { allRecords, forgetRecords } from './shell/records.js';
import { dayOf, dailyGames, dailyResult, dailyStats, readableDay } from './shell/daily.js';
import { makeBackup, restoreBackup } from './shell/backup.js';
import { changeSettings } from './shell/save.js';
import * as Updates from './shell/updates.js';

const REPOSITORY = 'https://github.com/ivascaflavius/dozen-duels';
const MARKS = { host: '🟩', guest: '🟥', draw: '⬜' };

export function shareText(day, result, address) {
  const lines = result.games.map(({ gameId, winner }, i) => `${MARKS[winner].repeat(i === result.games.length - 1 ? 2 : 1)} ${T.games[gameId].name}`).join('\n');
  const [you, them] = result.points;
  return T.daily.text({ day: readableDay(day), won: result.winner === 'host', you, them, lines, address });
}

async function share(day, result, el) {
  const text = shareText(day, result, `${location.origin}${location.pathname}`);
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      el.replaceChildren(...labeled('check', T.daily.copied));
    }
  } catch (err) {
    if (err?.name !== 'AbortError') el.replaceChildren(...labeled('close', T.daily.shareFailed)); // they just changed their mind
  }
}

export function createExtras({ button, go, render, openDialog, closeDialog, startDaily, savedDaily }) {
  const shareButton = (day, result) => {
    const el = button('share', T.daily.share, () => share(day, result, el), 'primary');
    return el;
  };

  const gameRows = (games, last) => h('ol', { class: 'summary' }, games.map(({ gameId, winner }) => h('li', {}, gameIcon(gameId), h('span', {}, T.games[gameId].name), last(gameId, winner))));

  const recordCard = (title, { matches, best, worst }, onForget) => h('section', { class: 'record' },
    h('header', {}, h('h3', {}, title), onForget && h('button', { class: 'btn quiet', type: 'button', 'aria-label': T.records.forget(title), onclick: onForget }, sign('trash'))),
    h('dl', { class: 'counts' }, [['won', 'won'], ['lost', 'lost'], ['drawn', 'drawn']].map(([key, name]) => h('div', { class: name }, h('dt', {}, T.records[key]), h('dd', {}, String(matches[key]))))),
    [['best', best], ['worst', worst]].map(([key, game]) => game && h('p', { class: 'extreme' }, gameIcon(game.gameId), h('span', {}, h('small', {}, T.records[key]), T.records.game(T.games[game.gameId].name, game.won, game.lost)))));

  const screens = {
    daily() {
      const today = dayOf();
      const result = dailyResult(today);
      const saved = savedDaily(today);
      const { streak } = dailyStats(today);
      return h('div', { class: 'page' },
        h('h2', {}, T.daily.title), h('p', { class: 'note' }, readableDay(today)),
        result
          ? [h('div', { class: 'daily-result' }, result.winner !== 'draw' && piece(result.winner), h('p', { class: 'big' }, result.winner === 'host' ? T.daily.won : T.daily.lost), h('p', { class: 'headline' }, `${result.points[0]} – ${result.points[1]}`)),
            gameRows(result.games, (_, winner) => h('b', {}, winner === 'draw' ? T.series.drawn : winner === 'host' ? T.you : T.computer))]
          : [h('p', {}, T.daily.how), gameRows(dailyGames(today).map((gameId) => ({ gameId })), () => null)],
        streak > 0 && h('p', { class: 'streak' }, sign('bolt'), T.daily.streak(streak)),
        result && h('p', { class: 'note' }, T.daily.tomorrow),
        h('div', { class: 'stack end' },
          result && shareButton(today, result),
          button('play', saved ? T.daily.carryOn : result ? T.daily.again : T.daily.start, startDaily, result ? '' : 'primary'),
          button('back', T.back, () => go('menu'), 'quiet')));
    },

    records() {
      const { people, computer } = allRecords();
      const daily = dailyStats();
      const forget = ({ id, name }) => openDialog('confirm', { message: T.records.forgetAsk(name), yes: T.records.forgetYes, no: T.records.forgetNo, signs: ['check', 'trash'], onYes: () => { forgetRecords(id); closeDialog(); } });
      return h('div', { class: 'page' },
        h('h2', {}, T.records.title),
        !people.length && !computer.length && h('p', {}, T.records.empty),
        people.length > 0 && [h('p', { class: 'field-label' }, sign('people'), T.records.friends), people.map((p) => recordCard(p.name, p, () => forget(p)))],
        computer.length > 0 && [h('p', { class: 'field-label' }, sign('computer'), T.records.computer), computer.map((c) => recordCard(T.setup.levels[c.level], c))],
        daily.played > 0 && [h('p', { class: 'field-label' }, sign('calendar'), T.records.daily), h('section', { class: 'record' }, h('p', {}, T.records.dailyLine(daily)), daily.streak > 0 && h('p', { class: 'note' }, T.daily.streak(daily.streak)))],
        (people.length > 0 || computer.length > 0) && h('p', { class: 'note' }, T.records.note),
        h('div', { class: 'stack end' }, button('save', T.records.backup, () => openDialog('backup')), button('back', T.back, () => go('menu'), 'quiet')));
    },

    about() {
      const link = (icon, words, href) => h('a', { class: 'btn', href, target: '_blank', rel: 'noopener' }, labeled(icon, words));
      return h('div', { class: 'page about' },
        h('header', { class: 'logo' }, h('div', { class: 'logo-pieces' }, piece('host'), piece('guest')), h('h2', {}, T.title), h('p', {}, T.about.version(APP_VERSION))),
        h('p', { class: 'big' }, T.about.author), h('p', {}, T.about.games),
        h('h3', {}, T.about.privacyTitle), h('p', {}, T.about.privacy),
        h('h3', {}, T.about.creditsTitle), h('p', {}, T.about.credits), h('p', {}, T.about.license),
        h('div', { class: 'stack' }, link('code', T.about.source, REPOSITORY), link('list', T.about.readLicense, `${REPOSITORY}/blob/main/LICENSE`)),
        h('div', { class: 'stack end' }, button('back', T.back, () => go('menu'), 'quiet')));
    },
  };

  const dialogs = {
    backup() {
      const copy = button('copy', T.backup.copy, async () => {
        try { await navigator.clipboard.writeText(makeBackup()); copy.replaceChildren(...labeled('check', T.backup.copied)); } catch (err) { copy.replaceChildren(...labeled('close', T.backup.copyFailed)); }
      }, 'primary');
      const save = () => {
        const address = URL.createObjectURL(new Blob([makeBackup()], { type: 'application/json' }));
        h('a', { href: address, download: `dozen-duels-backup-${dayOf()}.json` }).click();
        setTimeout(() => URL.revokeObjectURL(address), 10000);
      };
      return [h('h2', {}, T.backup.title), h('p', {}, T.backup.why), h('p', { class: 'note' }, T.backup.private),
        copy, button('save', T.backup.save, save), button('restore', T.backup.restore, () => openDialog('restore')), button('close', T.close, closeDialog, 'quiet')];
    },

    restore() {
      const said = h('p', { role: 'status' });
      const box = h('textarea', { rows: 4, 'aria-label': T.backup.paste, placeholder: T.backup.paste, spellcheck: 'false', autocapitalize: 'off' });
      const restore = (text) => {
        const ok = restoreBackup(text);
        said.textContent = ok ? T.backup.done : T.backup.bad;
        if (ok) { box.value = ''; render({ dialogs: false }); }
      };
      const file = h('input', { type: 'file', accept: '.json,application/json,text/plain', class: 'hidden', onchange: async () => { if (file.files[0]) restore(await file.files[0].text()); file.value = ''; } });
      return [h('h2', {}, T.backup.restore), h('p', { class: 'note' }, T.backup.adds), box, said,
        button('check', T.backup.go, () => restore(box.value.trim()), 'primary'), button('list', T.backup.file, () => file.click()), file, button('close', T.close, closeDialog, 'quiet')];
    },

    install() {
      const later = button('close', T.install.later, () => { changeSettings({ installLater: true }); closeDialog(); }, 'quiet');
      if (Updates.isApple()) {
        return [h('h2', {}, T.install.title), h('p', {}, T.install.why), h('ol', { class: 'rules' }, T.install.steps.map((step) => h('li', {}, step))),
          h('p', { class: 'note' }, T.install.records), button('save', T.records.backup, () => openDialog('backup')), later];
      }
      return [h('h2', {}, T.install.title), h('p', {}, T.install.why), button('install', T.install.yes, async () => { closeDialog(); await Updates.install(); render(); }, 'primary'), later];
    },

    tabs: () => [h('h2', {}, T.update.title), h('p', {}, T.update.tabs), button('close', T.close, closeDialog, 'primary')],
  };

  return { screens, dialogs, shareButton };
}
