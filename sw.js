// sw.js
// Makes the game installable and playable offline. One build is saved as a
// whole and used as a whole, so files of two versions never mix. A new build
// is saved in the background and waits; the page says when to switch
// (js/shell/updates.js), which it only does from the menu.
//
// Publishing replaces BUILD, which is what makes the browser see an update.
// tests/offline.test.js checks that FILES is complete.

const BUILD = 'dev';
const PREFIX = 'dozen-duels-'; // Ladders & Fangs shares this address, and so the same cache storage
const CACHE = PREFIX + BUILD;

const FILES = [
  './',
  'index.html',
  'style.css',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/extras.js',
  'js/games/checkers/ai.js',
  'js/games/checkers/demo.js',
  'js/games/checkers/index.js',
  'js/games/checkers/rules.js',
  'js/games/checkers/view.js',
  'js/games/darts/ai.js',
  'js/games/darts/demo.js',
  'js/games/darts/drawing.js',
  'js/games/darts/index.js',
  'js/games/darts/rules.js',
  'js/games/darts/view.js',
  'js/games/dominoes/ai.js',
  'js/games/dominoes/demo.js',
  'js/games/dominoes/index.js',
  'js/games/dominoes/layout.js',
  'js/games/dominoes/rules.js',
  'js/games/dominoes/view.js',
  'js/games/dots-and-boxes/ai.js',
  'js/games/dots-and-boxes/demo.js',
  'js/games/dots-and-boxes/index.js',
  'js/games/dots-and-boxes/rules.js',
  'js/games/dots-and-boxes/view.js',
  'js/games/four-in-a-row/ai.js',
  'js/games/four-in-a-row/demo.js',
  'js/games/four-in-a-row/index.js',
  'js/games/four-in-a-row/rules.js',
  'js/games/four-in-a-row/view.js',
  'js/games/index.js',
  'js/games/memory-match/ai.js',
  'js/games/memory-match/demo.js',
  'js/games/memory-match/index.js',
  'js/games/memory-match/rules.js',
  'js/games/memory-match/view.js',
  'js/games/nine-mens-morris/ai.js',
  'js/games/nine-mens-morris/demo.js',
  'js/games/nine-mens-morris/index.js',
  'js/games/nine-mens-morris/rules.js',
  'js/games/nine-mens-morris/view.js',
  'js/games/pig/ai.js',
  'js/games/pig/demo.js',
  'js/games/pig/index.js',
  'js/games/pig/rules.js',
  'js/games/pig/view.js',
  'js/games/reversi/ai.js',
  'js/games/reversi/demo.js',
  'js/games/reversi/index.js',
  'js/games/reversi/rules.js',
  'js/games/reversi/view.js',
  'js/games/sea-battle/ai.js',
  'js/games/sea-battle/demo.js',
  'js/games/sea-battle/index.js',
  'js/games/sea-battle/rules.js',
  'js/games/sea-battle/ships.js',
  'js/games/sea-battle/view.js',
  'js/games/shooting-gallery/ai.js',
  'js/games/shooting-gallery/demo.js',
  'js/games/shooting-gallery/drawing.js',
  'js/games/shooting-gallery/index.js',
  'js/games/shooting-gallery/rules.js',
  'js/games/shooting-gallery/view.js',
  'js/games/tic-tac-toe/ai.js',
  'js/games/tic-tac-toe/demo.js',
  'js/games/tic-tac-toe/index.js',
  'js/games/tic-tac-toe/rules.js',
  'js/games/tic-tac-toe/view.js',
  'js/main.js',
  'js/shell/audio.js',
  'js/shell/backup.js',
  'js/shell/canvas.js',
  'js/shell/daily.js',
  'js/shell/demo.js',
  'js/shell/diagnostics.js',
  'js/shell/dom.js',
  'js/shell/finish.js',
  'js/shell/friends.js',
  'js/shell/hands.js',
  'js/shell/highlights.js',
  'js/shell/icons.js',
  'js/shell/link.js',
  'js/shell/logo.js',
  'js/shell/match.js',
  'js/shell/messages.js',
  'js/shell/music.js',
  'js/shell/navigation.js',
  'js/shell/network.js',
  'js/shell/phone.js',
  'js/shell/qr.js',
  'js/shell/reactions.js',
  'js/shell/records.js',
  'js/shell/rng.js',
  'js/shell/save.js',
  'js/shell/search.js',
  'js/shell/series.js',
  'js/shell/session.js',
  'js/shell/steps/ban/index.js',
  'js/shell/steps/ban/view.js',
  'js/shell/steps/choose/index.js',
  'js/shell/steps/choose/view.js',
  'js/shell/steps/throw/index.js',
  'js/shell/steps/throw/view.js',
  'js/shell/sync.js',
  'js/shell/throw.js',
  'js/shell/timer.js',
  'js/shell/touch.js',
  'js/shell/updates.js',
  'js/text.js',
  'js/text/en.js',
  'js/text/ro.js',
  'js/version.js',
];

self.addEventListener('install', (event) => {
  // 'reload' goes past the browser's own cache, which may hold older files.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

// Another open tab may be in the middle of a match, still using the old files.
self.addEventListener('message', (event) => {
  if (event.data !== 'switch') return;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((tabs) => {
    const alone = tabs.filter((tab) => tab.url.startsWith(self.registration.scope)).length <= 1;
    event.ports[0]?.postMessage(alone);
    return alone && self.skipWaiting();
  }));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return; // the online part is never saved
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true }))
    .then((saved) => saved || fetch(request)));
});
