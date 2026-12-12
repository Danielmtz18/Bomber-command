// Service worker: guarda el juego para que funcione sin internet y se instale como app.
// Al publicar una versión nueva, cambia el número de VERSION para que se actualice.
const VERSION = 'bc-v40';
const FILES = [
  "./",
  "index.html",
  "manifest.json",
  "js/allies.js",
  "js/audio.js",
  "js/core.js",
  "js/defenses.js",
  "js/effects.js",
  "js/enemies.js",
  "js/game.js",
  "js/harbor.js",
  "js/hud.js",
  "js/input.js",
  "js/pickups.js",
  "js/player.js",
  "js/shapes.js",
  "js/tank.js",
  "js/weapons.js",
  "js/world.js",
  "sfx/airstrike.mp3",
  "sfx/bomb_fall.mp3",
  "sfx/engine_loop.wav",
  "sfx/explosion.mp3",
  "sfx/falling.mp3",
  "sfx/medium.mp3",
  "sfx/menu_music.mp3",
  "sfx/mg.mp3",
  "sfx/pickup.mp3",
  "sfx/radio.mp3",
  "sfx/siren.mp3",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/screenshot-1.png",
  "icons/screenshot-2.png",
  "icons/store-300.png"
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// primero la red (para recibir actualizaciones); si no hay internet, la copia guardada
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
