/* =========================================================================
 * sw.js — Service worker do Tocadô
 * Guarda o "app shell" para abrir e usar o aplicativo offline.
 * Dados do usuário continuam no localStorage; nenhuma API externa é cacheada.
 * ========================================================================= */
'use strict';

var CACHE_NAME = 'tocado-shell-v22';
var APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/http.js',
  './js/storage.js',
  './js/csv.js',
  './js/spaced-repetition.js',
  './js/artist-photo.js',
  './js/youtube.js',
  './js/song-key.js',
  './js/song-lyrics.js',
  './js/app.js',
  './fonts/instrument-sans.woff2',
  './fonts/instrument-serif.woff2',
  './fonts/instrument-serif-italic.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // cache: 'reload' ignora o cache HTTP; sem isso a versão nova pode guardar arquivos velhos.
      .then(function (cache) {
        return cache.addAll(APP_SHELL.map(function (url) { return new Request(url, { cache: 'reload' }); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_NAME) return caches.delete(key);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  // Navegação: tenta a rede; offline, entrega o app shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put('./index.html', copy); });
        return response;
      }).catch(function () {
        return caches.match('./index.html').then(function (cached) {
          return cached || caches.match('./');
        });
      })
    );
    return;
  }

  // Arquivos estáticos: responde do cache e atualiza em segundo plano.
  event.respondWith(
    caches.match(request).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
