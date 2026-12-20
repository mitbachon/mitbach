/* Offline support: every file of the game is cached on the first visit, then the game runs without internet.
   Online, game files come from the network so updates arrive; when the network is missing or too slow
   (more than 3 seconds), the cached copy is used. */
const VERSION = 'loko-v12';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'fonts/fonts.css', 'fonts/Rubik-hebrew.woff2', 'fonts/Rubik-latin.woff2',
  'fonts/SecularOne-hebrew.woff2', 'fonts/SecularOne-latin.woff2',
  'js/core.js', 'js/world.js', 'js/actors.js', 'js/story.js', 'js/extra.js', 'js/fx.js', 'js/game.js', 'js/perks.js', 'js/story2.js', 'js/story3.js', 'js/story4.js'];
// the recorded voices: voice/clips.js lists them (it sets self.LOKO_VOICE)
try { importScripts('voice/clips.js'); } catch (e) { /* no voices: the game falls back to speech synthesis */ }
if (self.LOKO_VOICE) FILES.push('voice/clips.js', ...new Set(Object.values(self.LOKO_VOICE).flat().map(id => `voice/${id}.mp3`)));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('loko-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const cached = req => caches.match(req, { ignoreSearch: true })
  .then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // the offline single-file download is large and not needed by the game itself
  if (req.url.endsWith('loko-offline.html')) return;
  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => cached(req).then(finish), 3000);
    fetch(req).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      clearTimeout(timer); finish(r);
    }).catch(() => {
      clearTimeout(timer);
      cached(req).then(r => { if (r) finish(r); else finish(Response.error()); });
    });
  }));
});
